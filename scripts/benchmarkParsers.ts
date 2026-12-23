// Compares the delimited text parsers as a user meets them: in the live app, in the installed Chrome, reading a sample
// file from the file store emulator. Each run audits the whole file and loads it, then copies the times the app shows in
// its details. The script only clicks, so it times nothing itself. Run 'node scripts/benchmarkParsers.ts [runCount]'.
// The results go in 'benchmark-results', as JSON with every run and Markdown with the medians.

// ── External Dependencies & Registrations
import path from 'node:path';
import process from 'node:process';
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
    parserId: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const APP_URL = 'https://my.dpuse.app';
const CONNECTION_LABEL = 'DPUse File Store Emulator';
const FOLDER_NAMES = ['World Bank Data'];
const FILE_NAME = 'WDICSV.csv';
const PARSERS: Parser[] = [
    { id: 'dpuse-tool-adaltas-csv-parser', label: 'Adaltas CSV Parser' },
    { id: 'dpuse-tool-d3-dsv-parser', label: 'D3 DSV Parser' },
    { id: 'dpuse-tool-papaparse-csv-parser', label: 'Papa Parse CSV Parser' },
    { id: 'dpuse-tool-rust-csv-core-parser', label: 'Rust CSV Core Parser' },
    { id: 'dpuse-tool-supacsv-parser', label: 'Supacsv Parser' }
];
const RESULTS_DIRECTORY = path.join(import.meta.dirname, '../benchmark-results');
const RUN_COUNT = Number(process.argv[2] ?? 5);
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
    for (let runIndex = 0; runIndex < RUN_COUNT; runIndex++) {
        for (const parser of PARSERS) {
            const run = await benchmarkRun(browser, parser);
            runs.push(run);
            console.log(
                `Run ${String(runIndex + 1)} of ${String(RUN_COUNT)}, ${parser.label}: parsing ${String(run.audit.Parsing)} s in the audit, ${String(run.load.Parsing)} s in the load`
            );
        }
    }
    writeResults(browser.version(), runs);
} finally {
    await browser.close();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Takes a new data view from choosing the file to its loaded records, with the parser chosen before the audit, so the
// audit and the load both read with it.
async function benchmarkRun(currentBrowser: Browser, parser: Parser): Promise<Run> {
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

        // The parser setting is in the panel of less used read choices.
        await page.getByRole('button', { name: `More options for ${FILE_NAME}`, exact: true }).click();
        const parserSelect = page.getByRole('combobox', { name: 'Parser', exact: true });
        await parserSelect.selectOption(parser.id);
        await page.keyboard.press('Escape'); // Closes the panel, if choosing did not.
        await page.getByText(/^Showing /).waitFor({ timeout: READY_TIMEOUT }); // The preview read again with the parser.

        await page.getByRole('button', { name: 'Audit', exact: true }).click();
        await page.getByRole('menuitem').filter({ hasText: 'All' }).click();
        await page
            .getByText(/^Audited all /)
            .first()
            .waitFor({ timeout: READ_TIMEOUT });
        await page.getByRole('tab', { name: 'Details', exact: true }).click();
        const audit = await readDetails(page, 'Audit', 'Last audited', AUDIT_LABELS);

        await page.locator('[data-region="DataViewPill"]').getByRole('button', { name: 'Explore', exact: true }).click();
        await page
            .getByText(/^Loaded all /)
            .first()
            .waitFor({ timeout: READ_TIMEOUT });
        await page.getByRole('tab').last().click(); // The details, an icon alone at the end of the view tabs.
        const load = await readDetails(page, 'Load', 'Last loaded', LOAD_LABELS);

        return { audit, load, parserId: parser.id };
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

    const rows = PARSERS.map((parser) => {
        const parserRuns = allRuns.filter((run) => run.parserId === parser.id);
        const auditParsing = median(parserRuns.map((run) => Number(run.audit.Parsing)));
        const loadParsing = median(parserRuns.map((run) => Number(run.load.Parsing)));
        const size = String(parserRuns[0]?.audit['Size audited'] ?? '');
        const megabytes = Number(/^([\d.]+) MB/.exec(size)?.[1] ?? NaN);
        return [
            parser.label,
            String(parserRuns[0]?.audit['Record lines'] ?? ''),
            formatSeconds(auditParsing),
            formatRate(megabytes, auditParsing),
            formatSeconds(median(parserRuns.map((run) => Number(run.audit.Duration)))),
            formatSeconds(loadParsing),
            formatRate(megabytes, loadParsing),
            formatSeconds(median(parserRuns.map((run) => Number(run.load.Duration))))
        ];
    });
    const markdown = [
        `# Parser benchmark, ${ranAt.slice(0, 10)}`,
        '',
        `${FILE_NAME} from ${CONNECTION_LABEL}, in ${APP_URL} on Chrome ${chromeVersion}. Medians of ${String(RUN_COUNT)} runs, each a new guest.`,
        '',
        '| Parser | Records | Audit parsing | Audit MB/s | Audit total | Load parsing | Load MB/s | Load total |',
        '| --- | --- | --- | --- | --- | --- | --- | --- |',
        ...rows.map((row) => `| ${row.join(' | ')} |`),
        ''
    ].join('\n');
    writeFileSync(`${baseName}.md`, markdown);
    console.log(`\n${markdown}\nResults written to ${baseName}.json and .md`);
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
