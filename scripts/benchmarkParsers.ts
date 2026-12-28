// Compares the delimited text parsers as a user meets them: in the live app, in the installed Chrome, reading a sample
// file from the file store emulator. Each run audits the whole file and loads it, then copies the times the app shows in
// its details. The script only clicks, so it times nothing itself. Run 'node scripts/benchmarkParsers.ts [runCount]'.
// The results go in 'benchmark-results', as JSON with every run and Markdown with the medians.
//
// With '--store=sqlite' or '--store=duckdb', each load goes into that store, and with both, every parser is run with
// each store in turn. Without it, a load goes into the app's default store.
//
// With '--parser=rust', only the parsers whose id holds that text are run. Without it, every parser is.
//
// With '--memory', the script also samples memory while each audit and load runs, which adds a little work of its own:
// the engine workers' memory, from Chrome's debugging protocol, and the tab's processes' memory, from the operating
// system. The workers' memory is their JavaScript heap and the buffers it holds, WebAssembly memory included. The
// tab's memory is every renderer process of the benchmark's Chrome, so it includes the rest of the app, which is the
// same for every parser.

// ── External Dependencies & Registrations
import { setTimeout as delay } from 'node:timers/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { promisify } from 'node:util';
import { type Browser, chromium, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Parser {
    id: string;
    label: string;
}

interface Run {
    audit: Record<string, number | string>;
    load: Record<string, number | string>;
    memory: { audit: StepMemory; load: StepMemory } | undefined;
    parserId: string;
    storeId: string | undefined; // Undefined for the app's default store.
}

interface Store {
    id: string;
    label: string;
}

// Memory in megabytes when a step starts and at its highest while it runs.
interface StepMemory {
    tabBaseline: number;
    tabPeak: number;
    workerBaseline: number;
    workerPeak: number;
}

interface MemorySample {
    tabBytes: number;
    workerBytes: number;
}

interface MemorySampler {
    measure: () => Promise<MemorySample>;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const APP_URL = 'https://my.dpuse.app';
const CONNECTION_LABEL = 'DPUse File Store Emulator';
const FOLDER_NAMES = ['World Bank Data'];
const FILE_NAME = 'WDICSV.csv';
const ALL_PARSERS: Parser[] = [
    { id: 'dpuse-tool-adaltas-csv-reader', label: 'Adaltas CSV Reader' },
    { id: 'dpuse-tool-papaparse-csv-reader', label: 'Papa Parse CSV Reader' },
    { id: 'dpuse-tool-rust-core-csv-reader', label: 'Rust Core CSV Reader' },
    { id: 'dpuse-tool-rust-simd-csv-reader', label: 'Rust SIMD CSV Reader' },
    { id: 'dpuse-tool-supacsv-csv-reader', label: 'Supacsv CSV Reader' }
];
const PARSERS: Parser[] = listChosenParsers();
const STORES_BY_NAME = new Map<string, Store>([
    ['duckdb', { id: 'dpuse-connector-duckdb-wasm', label: 'DuckDB' }],
    ['sqlite', { id: 'dpuse-connector-sqlite-wasm', label: 'SQLite' }]
]);
const STORES: (Store | undefined)[] = listChosenStores(); // Undefined stands for the app's default store.
const RESULTS_DIRECTORY = path.join(import.meta.dirname, '../benchmark-results');
const RUN_COUNT = Number(process.argv.slice(2).find((argument) => /^\d+$/.test(argument)) ?? 5);
const IS_MEMORY_SAMPLED = process.argv.includes('--memory');
const MEMORY_SAMPLE_INTERVAL = 250; // Milliseconds between samples. A peak shorter than this can be missed.
const WORKER_REPLY_TIMEOUT = 1000; // A worker that ends while it is asked does not reply, so its memory counts as none.
const BYTES_PER_MEGABYTE = 1_000_000;
const READY_TIMEOUT = 60_000; // The first screen waits for the engine and the connector list to load.
const READ_TIMEOUT = 120_000; // A whole audit or load of the file takes under 15 seconds, so a run that takes this long has stalled.
const VIEWPORT = { width: 1600, height: 1000 }; // Wide enough for the toolbars to show every control.

// The facts copied from each section of the details, by their labels on screen. A time is in seconds.
const AUDIT_LABELS = ['Size audited', 'Record lines', 'Issues', 'Duration', 'Starting', 'Waiting for data', 'Parsing', 'Auditing values', 'Other'];
const LOAD_LABELS = ['Records', 'Errors', 'Duration', 'Starting', 'Waiting for data', 'Parsing', 'Converting values', 'Storing', 'Other'];

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

// The installed Chrome, not Playwright's own build, so the browser is the one a user has. Each run is a new guest in a
// new profile, so nothing is cached from the run before, as for a user opening the app for the first time. The parsers
// take turns, so a change in the network or the machine during the benchmark affects both alike.
const browser = await chromium.launch({ channel: 'chrome' });
const runs: Run[] = [];
try {
    const memorySampler = IS_MEMORY_SAMPLED ? await constructMemorySampler(browser) : undefined;
    for (let runIndex = 0; runIndex < RUN_COUNT; runIndex++) {
        for (const parser of PARSERS) {
            for (const store of STORES) {
                const run = await benchmarkRun(browser, parser, store, memorySampler);
                runs.push(run);
                console.log(
                    `Run ${String(runIndex + 1)} of ${String(RUN_COUNT)}, ${parser.label}, ${store?.label ?? 'default store'}: parsing ${String(run.audit.Parsing)} s in the audit, ${String(run.load.Parsing)} s and storing ${String(run.load.Storing)} s in the load`
                );
            }
        }
    }
    writeResults(browser.version(), runs);
} finally {
    await browser.close();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The parsers whose id holds a text named by '--parser'. With none named, every parser.
function listChosenParsers(): Parser[] {
    const parserTexts = process.argv.filter((argument) => argument.startsWith('--parser=')).map((argument) => argument.slice('--parser='.length));
    if (parserTexts.length === 0) return ALL_PARSERS;
    const parsers = ALL_PARSERS.filter((parser) => parserTexts.some((parserText) => parser.id.includes(parserText)));
    if (parsers.length === 0) throw new Error(`No parser's id holds ${parserTexts.map((parserText) => `'${parserText}'`).join(' or ')}.`);
    return parsers;
}

// The stores named by '--store', in the order given. With none named, the app's default store alone.
function listChosenStores(): (Store | undefined)[] {
    const storeNames = process.argv.filter((argument) => argument.startsWith('--store=')).map((argument) => argument.slice('--store='.length));
    if (storeNames.length === 0) return [undefined];
    return storeNames.map((storeName) => {
        const store = STORES_BY_NAME.get(storeName);
        if (store === undefined) throw new Error(`'${storeName}' is not a store. Use ${STORES_BY_NAME.keys().toArray().join(' or ')}.`);
        return store;
    });
}

// Takes a new data view from choosing the file to its loaded records, with the parser chosen before the audit, so the
// audit and the load both read with it, and the store chosen before the load.
async function benchmarkRun(currentBrowser: Browser, parser: Parser, store: Store | undefined, memorySampler: MemorySampler | undefined): Promise<Run> {
    const context = await currentBrowser.newContext({ locale: 'en-GB', viewport: VIEWPORT });
    const page = await context.newPage();
    try {
        await page.goto(`${APP_URL}/dataViews/list`);
        await page.locator('[data-region="PillButton"]').getByText('Data View', { exact: true }).click({ timeout: READY_TIMEOUT }); // The empty list's own 'Data View' button shares the name.
        await selectConnection(page);
        await page.getByRole('button', { name: 'Select', exact: true }).click();
        for (const folderName of FOLDER_NAMES) await page.getByRole('button', { name: `Folder: ${folderName}`, exact: true }).click({ timeout: READY_TIMEOUT });
        await page.getByRole('button', { name: `File: ${FILE_NAME}`, exact: true }).click({ timeout: READY_TIMEOUT });
        await page.getByText(/^Showing /).waitFor({ timeout: READY_TIMEOUT });

        // The store and parser settings are in the panel of less used read choices. The panel is opened for each,
        // because choosing may close it.
        if (store !== undefined) {
            await page.getByRole('button', { name: `More options for ${FILE_NAME}`, exact: true }).click();
            await page.getByRole('combobox', { name: 'Store', exact: true }).selectOption(store.id);
            await page.keyboard.press('Escape'); // Closes the panel, if choosing did not.
        }
        await page.getByRole('button', { name: `More options for ${FILE_NAME}`, exact: true }).click();
        const parserSelect = page.getByRole('combobox', { name: 'Parser', exact: true });
        await parserSelect.selectOption(parser.id);
        await page.keyboard.press('Escape'); // Closes the panel, if choosing did not.
        await page.getByText(/^Showing /).waitFor({ timeout: READY_TIMEOUT }); // The preview read again with the parser.

        await page.getByRole('button', { name: 'Audit', exact: true }).click();
        const auditMemory = await measureStepMemory(memorySampler, async () => {
            await page.getByRole('menuitem').filter({ hasText: 'All' }).click();
            await page
                .getByText(/^Audited all /)
                .first()
                .waitFor({ timeout: READ_TIMEOUT });
        });
        await page.getByRole('tab', { name: 'Details', exact: true }).click();
        const audit = await readDetails(page, 'Audit', 'Last audited', AUDIT_LABELS);

        const loadMemory = await measureStepMemory(memorySampler, async () => {
            await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Explore', exact: true }).click();
            await page
                .getByText(/^Loaded all /)
                .first()
                .waitFor({ timeout: READ_TIMEOUT });
        });
        await page.getByRole('tab').last().click(); // The details, an icon alone at the end of the view tabs.
        const load = await readDetails(page, 'Load', 'Last loaded', LOAD_LABELS);

        const memory = auditMemory === undefined || loadMemory === undefined ? undefined : { audit: auditMemory, load: loadMemory };
        return { audit, load, memory, parserId: parser.id, storeId: store?.id };
    } catch (error) {
        mkdirSync(RESULTS_DIRECTORY, { recursive: true });
        await page.screenshot({ path: path.join(RESULTS_DIRECTORY, 'failed.png') }); // Shows where the run stopped. Not committed.
        throw error;
    } finally {
        await context.close();
    }
}

// Selects the connection, so 'Select' opens it. A click while the list of connections is still loading can be lost, and
// the app then selects another connection, so the connection is clicked again until its detail shows.
async function selectConnection(page: Page): Promise<void> {
    const connectionButton = page.getByRole('button', { name: CONNECTION_LABEL, exact: true });
    const connectionHeading = page.getByRole('heading', { name: CONNECTION_LABEL, exact: true });
    await connectionButton.waitFor({ timeout: READY_TIMEOUT });
    for (let attempt = 1; ; attempt++) {
        await connectionButton.click();
        try {
            await connectionHeading.waitFor({ timeout: 5000 });
            return;
        } catch (error) {
            if (attempt === 5) throw error;
        }
    }
}

// Measures memory before a step and then over and over while it runs, keeping the highest. Undefined when memory is not
// sampled.
async function measureStepMemory(memorySampler: MemorySampler | undefined, runStep: () => Promise<void>): Promise<StepMemory | undefined> {
    if (memorySampler === undefined) {
        await runStep();
        return undefined;
    }
    const baseline = await memorySampler.measure();
    const peak = { ...baseline };
    const step = { isDone: false }; // An object, so the check in the loop reads the value the step's end sets.
    const sampling = (async (): Promise<void> => {
        while (!step.isDone) {
            const sample = await memorySampler.measure();
            peak.tabBytes = Math.max(peak.tabBytes, sample.tabBytes);
            peak.workerBytes = Math.max(peak.workerBytes, sample.workerBytes);
            await delay(MEMORY_SAMPLE_INTERVAL);
        }
    })();
    try {
        await runStep();
    } finally {
        step.isDone = true;
        await sampling;
    }
    return {
        tabBaseline: toMegabytes(baseline.tabBytes),
        tabPeak: toMegabytes(peak.tabBytes),
        workerBaseline: toMegabytes(baseline.workerBytes),
        workerPeak: toMegabytes(peak.workerBytes)
    };
}

// Measures the memory of every worker on the browser's pages, and of the browser's renderer processes. Playwright has no
// way to send a debugging command to a worker, so each worker is reached through the browser's own session. The engine
// may start more than one worker, and each new one is attached to as it appears.
async function constructMemorySampler(currentBrowser: Browser): Promise<MemorySampler> {
    const session = await currentBrowser.newBrowserCDPSession();
    const workerSessionIds = new Map<string, string>(); // By target id.
    const pendingReplies = new Map<number, (heapBytes: number) => void>();
    let lastMessageId = 0;
    session.on('Target.receivedMessageFromTarget', ({ message }) => {
        const reply = JSON.parse(message) as { id?: number; result?: { backingStorageSize?: number; usedSize?: number } };
        if (reply.id === undefined) return;
        pendingReplies.get(reply.id)?.((reply.result?.usedSize ?? 0) + (reply.result?.backingStorageSize ?? 0));
        pendingReplies.delete(reply.id);
    });
    const measureWorker = async (sessionId: string): Promise<number> => {
        lastMessageId++;
        const messageId = lastMessageId;
        const reply = new Promise<number>((resolve) => {
            pendingReplies.set(messageId, resolve);
        });
        try {
            await session.send('Target.sendMessageToTarget', { message: JSON.stringify({ id: messageId, method: 'Runtime.getHeapUsage' }), sessionId });
            return await Promise.race([reply, delay(WORKER_REPLY_TIMEOUT, 0)]);
        } catch {
            return 0; // The worker ended before it was asked.
        } finally {
            pendingReplies.delete(messageId);
        }
    };
    return {
        measure: async (): Promise<MemorySample> => {
            const { targetInfos } = await session.send('Target.getTargets');
            let workerBytes = 0;
            for (const target of targetInfos) {
                if (target.type !== 'worker') continue;
                let sessionId = workerSessionIds.get(target.targetId);
                if (sessionId === undefined) {
                    const attachment = await session.send('Target.attachToTarget', { flatten: false, targetId: target.targetId });
                    sessionId = attachment.sessionId;
                    workerSessionIds.set(target.targetId, sessionId);
                }
                workerBytes += await measureWorker(sessionId);
            }
            return { tabBytes: await measureRendererBytes(), workerBytes };
        }
    };
}

// The resident memory of the renderer processes of every Chrome that Playwright started. 'ps' gives it in kilobytes.
async function measureRendererBytes(): Promise<number> {
    const { stdout } = await promisify(execFile)('ps', ['-A', '-o', 'rss=,command=']);
    let kilobytes = 0;
    for (const line of stdout.split('\n')) {
        if (!line.includes('--type=renderer') || !line.includes('playwright')) continue;
        kilobytes += Number(/^\d+/.exec(line.trim())?.[0] ?? 0);
    }
    return kilobytes * 1024;
}

function toMegabytes(bytes: number): number {
    return Math.round(bytes / BYTES_PER_MEGABYTE);
}

// Copies the facts from one section of the details, from its title to its last label. The details after a load show
// the audit too, with the same labels, so only that section's lines are searched. Each label is followed by its value on
// the next line. A time becomes a number of seconds, and a time under the app's 0.01 second step becomes 0.
async function readDetails(page: Page, title: string, lastLabel: string, labels: string[]): Promise<Record<string, number | string>> {
    const document = page.locator('section').filter({ hasText: lastLabel }).last();
    await document.waitFor();
    const documentText = await document.innerText();
    const documentLines = documentText.split('\n').map((line) => line.trim());
    const endIndex = documentLines.indexOf(lastLabel);
    const lines = documentLines.slice(documentLines.lastIndexOf(title, endIndex), endIndex);
    const details: Record<string, number | string> = {};
    for (const label of labels) {
        const labelIndex = lines.indexOf(label);
        const value = labelIndex === -1 ? undefined : lines.at(labelIndex + 1);
        if (value === undefined) throw new Error(`'${label}' is not in the '${title}' section.`);
        const seconds = /^(<?)([\d.]+) sec$/.exec(value);
        details[label] = seconds == null ? value : seconds[1] === '<' ? 0 : Number(seconds[2]);
    }
    return details;
}

// Writes every run as JSON and the medians as Markdown, both named for when the benchmark ran.
function writeResults(chromeVersion: string, allRuns: Run[]): void {
    const ranAt = new Date().toISOString();
    const baseName = path.join(RESULTS_DIRECTORY, `parsers-${ranAt.slice(0, 19).replaceAll(':', '-')}`);
    mkdirSync(RESULTS_DIRECTORY, { recursive: true });
    writeFileSync(`${baseName}.json`, `${JSON.stringify({ appURL: APP_URL, chromeVersion, file: FILE_NAME, ranAt, runs: allRuns }, null, 4)}\n`);

    const rows = PARSERS.flatMap((parser) => STORES.map((store) => ({ parser, store }))).map(({ parser, store }) => {
        const parserRuns = allRuns.filter((run) => run.parserId === parser.id && run.storeId === store?.id);
        const auditParsing = median(parserRuns.map((run) => Number(run.audit.Parsing)));
        const loadParsing = median(parserRuns.map((run) => Number(run.load.Parsing)));
        const size = String(parserRuns[0]?.audit['Size audited'] ?? '');
        const megabytes = Number(/^([\d.]+) MB/.exec(size)?.[1] ?? NaN);
        return [
            parser.label,
            store?.label ?? 'Default',
            String(parserRuns[0]?.audit['Record lines'] ?? ''),
            formatSeconds(auditParsing),
            formatRate(megabytes, auditParsing),
            formatSeconds(median(parserRuns.map((run) => Number(run.audit.Duration)))),
            formatSeconds(loadParsing),
            formatRate(megabytes, loadParsing),
            formatSeconds(median(parserRuns.map((run) => Number(run.load.Storing)))),
            formatSeconds(median(parserRuns.map((run) => Number(run.load.Duration))))
        ];
    });
    const markdown = [
        `# Parser benchmark, ${ranAt.slice(0, 10)}`,
        '',
        `${FILE_NAME} from ${CONNECTION_LABEL}, in ${APP_URL} on Chrome ${chromeVersion}. Medians of ${String(RUN_COUNT)} runs, each a new guest.`,
        '',
        '| Parser | Store | Records | Audit parsing | Audit MB/s | Audit total | Load parsing | Load MB/s | Load storing | Load total |',
        '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
        ...rows.map((row) => `| ${row.join(' | ')} |`),
        '',
        ...(IS_MEMORY_SAMPLED ? constructMemoryTable(allRuns) : [])
    ].join('\n');
    writeFileSync(`${baseName}.md`, markdown);
    console.log(`\n${markdown}\nResults written to ${baseName}.json and .md`);
}

// The highest memory while each step ran, with how much the step added to what was in use when it started, in brackets.
function constructMemoryTable(allRuns: Run[]): string[] {
    const formatMemory = (parserRuns: Run[], step: 'audit' | 'load', kind: 'tab' | 'worker'): string => {
        const peaks = parserRuns.map((run) => run.memory?.[step][`${kind}Peak`] ?? 0);
        const increases = parserRuns.map((run) => (run.memory?.[step][`${kind}Peak`] ?? 0) - (run.memory?.[step][`${kind}Baseline`] ?? 0));
        return `${String(median(peaks))} MB (+${String(median(increases))})`;
    };
    const rows = PARSERS.flatMap((parser) => STORES.map((store) => ({ parser, store }))).map(({ parser, store }) => {
        const parserRuns = allRuns.filter((run) => run.parserId === parser.id && run.storeId === store?.id);
        return [
            parser.label,
            store?.label ?? 'Default',
            formatMemory(parserRuns, 'audit', 'worker'),
            formatMemory(parserRuns, 'audit', 'tab'),
            formatMemory(parserRuns, 'load', 'worker'),
            formatMemory(parserRuns, 'load', 'tab')
        ];
    });
    return [
        '## Memory',
        '',
        `Highest while each step ran, sampled every ${String(MEMORY_SAMPLE_INTERVAL)} ms, with how much the step added in brackets. Medians in megabytes.`,
        "Workers is the engine workers' JavaScript heap and buffers, WebAssembly memory included. Tab is the tab's processes, as the operating system counts them.",
        '',
        '| Parser | Store | Audit workers | Audit tab | Load workers | Load tab |',
        '| --- | --- | --- | --- | --- | --- |',
        ...rows.map((row) => `| ${row.join(' | ')} |`),
        ''
    ];
}

function median(values: number[]): number {
    const sorted = values.toSorted((first, second) => first - second);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2 : (sorted[middle] ?? 0);
}

function formatSeconds(seconds: number): string {
    return `${seconds.toFixed(2)} s`;
}

function formatRate(megabytes: number, seconds: number): string {
    return seconds > 0 ? String(Math.round(megabytes / seconds)) : '–';
}
