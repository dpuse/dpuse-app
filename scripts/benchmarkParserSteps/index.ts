// Times each delimited text parser step by step, in the installed Chrome, through the code the app runs: dpuse-shared's
// audit and retrieve functions and dpuse-engine's auditing and conversion, bundled from the folders beside this one.
// The sample file is held in memory and replayed for every run, so no run waits on the network, and the page is served
// with the app's own script policy. Run 'node scripts/benchmarkParserSteps/index.ts --file=<path to a CSV file>'.
// The results go in 'benchmark-results' as JSON, with the median of each step.
//
// '--runs=3' sets the timed runs, after one warm-up. '--tool=supacsv' keeps the tools whose id holds the text.
// '--modes=audit,load:records' keeps those modes. '--piece=2097152' replays the file in pieces of that many bytes, as
// a download delivers them. Without it the pieces are the ones the local server delivered, which are far smaller.
// '--allowed' lets scripts be built from text, which the app blocks and Supacsv is faster with.
// '--download=40' fetches the file for every run at that many megabytes a second, so a run waits for its data as a
// real download does. '--shared=local' bundles dpuse-shared's own 'dist' folder, to time a change before its release.
//
// A 'store:sqlite' or 'store:duckdb' mode is a whole load into that store connector's own 'dist' build, with the time
// the store took. They run only when named in '--modes'.
//
// '--variant=timed' reads with a build of each tool that has clocks around its steps. '--variant=timedNoTidy' and
// '--variant=splitOnly' leave one step out, so its cost shows as the difference. The default, 'released', is each
// tool's own 'dist' folder. A mode ending in 'Direct' hands the tool the stream itself, without dpuse-shared's wrappers.
// '--variant=simdCsv' is the Rust tool reading with its 'simd-csv' reader, to compare with 'released', which reads with
// 'csv-core'.

// ── External Dependencies & Registrations
import { build } from 'rolldown';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import process from 'node:process';
import { type Browser, chromium } from '@playwright/test';
import { copyFileSync, createReadStream, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The page's side of the harness, defined in 'page.js'.
interface Harness {
    call: (method: string, ...parameters: unknown[]) => Promise<unknown>;
    start: () => void;
    stop: () => void;
}

interface Prepared {
    decoderLoadTime: number;
    loadTime: number;
    medianPieceByteCount: number;
    pieceCount: number;
}

// One audit or load. A time is in milliseconds.
interface RunResult {
    recordCount: number;
    steps: Record<string, number>; // Timed by the harness or reported by dpuse-shared.
    toolSteps: Record<string, number>; // Timed inside a timed build of the tool.
}

interface ModeResult {
    medians: Record<string, number>;
    peakMegabytes: number;
    recordCount: number;
}

interface ToolResult {
    decoderLoadTime: number;
    loadTime: number;
    modes: Record<string, ModeResult>;
    tool: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Folders
const HARNESS_DIRECTORY = import.meta.dirname;
const PROJECTS_DIRECTORY = path.join(HARNESS_DIRECTORY, '../../..'); // Holds dpuse-app, dpuse-engine and the tools.
const TOOLS_DIRECTORY = path.join(PROJECTS_DIRECTORY, 'tools');
const CONNECTORS_DIRECTORY = path.join(PROJECTS_DIRECTORY, 'connectors');
const BUILD_DIRECTORY = path.join(HARNESS_DIRECTORY, '../../node_modules/.cache/benchmarkParserSteps'); // Not tracked.
const RESULTS_DIRECTORY = path.join(HARNESS_DIRECTORY, '../../benchmark-results');

// ── Options
const TOOLS = ['dpuse-tool-adaltas-csv-parser', 'dpuse-tool-papaparse-csv-parser', 'dpuse-tool-rust-csv-core-parser', 'dpuse-tool-supacsv-parser'];
const DECODER_TOOL = 'dpuse-tool-iconv-lite-decoder'; // Loaded for an encoding the browser cannot read. It has one build.
const STORE_CONNECTORS = new Map([
    ['duckdb', 'dpuse-connector-duckdb-wasm'],
    ['sqlite', 'dpuse-connector-sqlite-wasm']
]);
const ALL_MODES = ['parseDirect', 'audit', 'auditDirect', 'load:records', 'loadDirect:records', 'load:arrowColumns', 'loadDirect:arrowColumns'];
const FILE_PATH = readOption('file', '');
const RUN_COUNT = Number(readOption('runs', '3'));
const IS_CODE_GENERATION_ALLOWED = process.argv.includes('--allowed');
const VARIANT = readOption('variant', 'released');
const MODES = readOption('modes', ALL_MODES.join(',')).split(',');
const PIECE_BYTE_COUNT = Number(readOption('piece', '0')); // 0 keeps the pieces the browser delivered.
const DOWNLOAD_MEGABYTES_PER_SECOND = Number(readOption('download', '0')); // 0 replays the file from memory.
const IS_SHARED_LOCAL = readOption('shared', '') === 'local';
const CHOSEN_TOOLS = TOOLS.filter((tool) => tool.includes(readOption('tool', '')));

// ── Serving
// dpuse-shared loads a tool from the engine's bucket. The harness serves the tools itself, from the same path.
const TOOL_BUCKET_URL = 'https://engine-eu.dpuse.app/tools';
// The app's own policy for scripts: nothing built from text, and Trusted Types required. '--allowed' lifts both. The
// DuckDB connector names its worker's script through a policy of its own, as it does in the app.
const SCRIPT_POLICY = IS_CODE_GENERATION_ALLOWED
    ? "default-src 'self'; connect-src 'self' data:; script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; worker-src 'self' blob:;"
    : "default-src 'self'; connect-src 'self' data:; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; trusted-types default dpuse-connector-duckdb-wasm; require-trusted-types-for 'script';";
const CONTENT_TYPES: Record<string, string> = { '.csv': 'text/csv', '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const HARNESS_FILE_NAMES = new Set(['page.html', 'page.js', 'worker.js']);

// ── Memory
const DOWNLOAD_PIECE_BYTE_COUNT = 262_144;
const MILLISECONDS_PER_SECOND = 1000;

// ── Memory
const MEMORY_SAMPLE_INTERVAL = 50; // Milliseconds between samples. A peak shorter than this can be missed.
const WORKER_REPLY_TIMEOUT = 1000; // A worker that ends while it is asked does not reply, so its memory counts as none.
const BYTES_PER_MEGABYTE = 1_048_576;

// ── Timed Builds ─ The lines of each tool's source that a timed build replaces. A build fails when a line is no longer
// in the source, so a changed tool cannot be timed in the wrong place without anyone noticing.
const STEP_TIMERS = `
function harnessAdd(name: string, duration: number): void {
    const holder = globalThis as unknown as { __harnessSteps?: Record<string, number> };
    holder.__harnessSteps ??= {};
    holder.__harnessSteps[name] = (holder.__harnessSteps[name] ?? 0) + duration;
}
function harnessTime<T>(name: string, action: () => T): T {
    const startedAt = performance.now();
    try {
        return action();
    } finally {
        harnessAdd(name, performance.now() - startedAt);
    }
}
`;
const DECODE = 'const decodedSlice = decoder.decode(result.value.subarray(sliceStart, sliceStart + MAX_SLICE_BYTE_COUNT), { stream: true });';
const DECODE_TIMED = "const decodedSlice = harnessTime('decode', () => decoder.decode(result.value.subarray(sliceStart, sliceStart + MAX_SLICE_BYTE_COUNT), { stream: true }));";
const COUNT_CHARACTERS = 'replacementCharacterCount += countReplacementCharacters(decodedSlice);';
const COUNT_CHARACTERS_TIMED = "replacementCharacterCount += harnessTime('count', () => countReplacementCharacters(decodedSlice));";
const ADALTAS_DELIMITER = '            delimiter: getValueDelimiterCharacter(options.valueDelimiterId),';
const SUPACSV_COUNT = 'pieceCounts.lineEndingCount += countLineEndingBytes(slice, pieceCounts.lastCharacterCode);';
const SUPACSV_TIDY = `                if (firstValueCount === undefined) firstValueCount = values.length;
                else if (values.length !== firstValueCount) nonUniformRecordCount++;
                for (let index = 0; index < values.length; index++) if (values[index] === '') values[index] = null;
`;
const RUST_WEB_ASSEMBLY_PATH = 'dpuse-tool-rust-csv-core-parser/rust/dpuse_tool_rust_csv_core_parser/pkg/dpuse_tool_rust_csv_core_parser_bg.wasm';
const RUST_MODULE_READY = '        await module.default();\n        return module;';
// A clock around every call into WebAssembly.
const RUST_MODULE_READY_TIMED = `        await module.default();
        for (const constructor of [module.RecordReader, module.RecordAuditor, module.RecordConverter]) {
            const prototype = constructor.prototype as unknown as Record<string, (...parameters: unknown[]) => unknown>;
            for (const name of ['pushChunk', 'finish']) {
                const original = prototype[name] as (...parameters: unknown[]) => unknown;
                prototype[name] = function (this: unknown, ...parameters: unknown[]): unknown {
                    return harnessTime('wasm', () => original.apply(this, parameters));
                };
            }
        }
        return module;`;
// The reader a tool reads with unless it is told otherwise.
const RUST_DEFAULT_READER = "readerId: ReaderId = 'csvCore'";
const RUST_DEFAULT_READER_SIMD = "readerId: ReaderId = 'simdCsv'";

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

if (FILE_PATH === '') throw new Error("Name the sample file: '--file=<path to a CSV file>'.");
await buildPipeline();
copyReleasedTools();
await buildTimedTools();

const server = await startServer();
// The installed Chrome, not Playwright's own build, so the browser is the one a user has.
const browser = await chromium.launch({ channel: 'chrome' });
try {
    const page = await browser.newPage();
    const pageErrors = new Set<string>();
    page.on('console', (message) => {
        if (message.type() === 'error') pageErrors.add(message.text().slice(0, 160));
    });
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('The harness server has no port.');
    await page.goto(`http://127.0.0.1:${String(address.port)}`);
    const measureWorkerBytes = await constructWorkerMemorySampler(browser);
    const call = async <T>(method: string, ...parameters: unknown[]): Promise<T> =>
        (await page.evaluate(async ([name, values]) => await (globalThis as unknown as { harness: Harness }).harness.call(name, ...values), [method, parameters] as const)) as T;

    console.log(
        `Chrome ${browser.version()}, code generation ${IS_CODE_GENERATION_ALLOWED ? 'allowed' : 'blocked'}, variant '${VARIANT}', median of ${String(RUN_COUNT)} runs after one warm-up`
    );
    const toolResults: ToolResult[] = [];
    for (const tool of CHOSEN_TOOLS) {
        if (!hasVariant(tool)) {
            console.log(`\n${tool}: has no '${VARIANT}' variant`);
            continue;
        }
        // A new worker for each tool, so one tool's memory and compiled code never carry over to the next.
        await page.evaluate(() => {
            (globalThis as unknown as { harness: Harness }).harness.start();
        });
        const prepared = await call<Prepared>('prepare', tool, PIECE_BYTE_COUNT, DOWNLOAD_MEGABYTES_PER_SECOND > 0);
        const pieces = `${String(prepared.pieceCount)} pieces of about ${String(prepared.medianPieceByteCount)} bytes`;
        console.log(`\n${tool}: loaded in ${formatSeconds(prepared.loadTime)} s, decoder in ${formatSeconds(prepared.decoderLoadTime)} s, ${pieces}`);
        // A load reads with the columns an audit settled, so one runs first when no audit comes before the first load.
        const firstLoadIndex = MODES.findIndex((mode) => mode.startsWith('load') || mode.startsWith('store'));
        if (firstLoadIndex !== -1 && !MODES.slice(0, firstLoadIndex).includes('audit')) await call('audit', tool);
        const toolResult: ToolResult = { decoderLoadTime: prepared.decoderLoadTime, loadTime: prepared.loadTime, modes: {}, tool };
        for (const mode of MODES) {
            const modeResult = await benchmarkMode(mode, tool, call, measureWorkerBytes);
            toolResult.modes[mode] = modeResult;
            const times = Object.entries(modeResult.medians).map(([name, median]) => `${name} ${formatSeconds(median)}`);
            console.log(`  ${mode.padEnd(24)} ${times.join('  ')}  peak +${String(modeResult.peakMegabytes)} MB  records ${String(modeResult.recordCount)}`);
        }
        toolResults.push(toolResult);
        await page.evaluate(() => {
            (globalThis as unknown as { harness: Harness }).harness.stop();
        });
    }
    if (pageErrors.size > 0) console.log('\nConsole errors:', [...pageErrors].join(' | '));
    writeResults(browser.version(), toolResults);
} finally {
    await browser.close();
    server.close();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Options

function readOption(name: string, fallback: string): string {
    const prefix = `--${name}=`;
    return process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length) ?? fallback;
}

// ── Building

// Bundles 'pipeline.js' with dpuse-engine's source, which it reaches through the engine's own '@/' alias, and points
// its one tool address at the harness server.
async function buildPipeline(): Promise<void> {
    rmSync(BUILD_DIRECTORY, { force: true, recursive: true });
    mkdirSync(BUILD_DIRECTORY, { recursive: true });
    const bundlePath = path.join(BUILD_DIRECTORY, 'pipeline.js');
    const alias: Record<string, string> = { '@': path.join(PROJECTS_DIRECTORY, 'dpuse-engine/src') };
    if (IS_SHARED_LOCAL) alias['@dpuse/dpuse-shared'] = path.join(PROJECTS_DIRECTORY, 'dpuse-shared/dist/dpuse-shared.es.js');
    await build({
        input: path.join(HARNESS_DIRECTORY, 'pipeline.js'),
        logLevel: 'warn',
        output: { codeSplitting: false, file: bundlePath, format: 'esm' },
        resolve: { alias }
    });
    const bundle = readFileSync(bundlePath, 'utf-8');
    writeFileSync(bundlePath, replaceOnce(bundle, TOOL_BUCKET_URL, '/tools'));
}

// Copies each tool's own build as its 'released' variant, and gathers the tool configs that dpuse-shared finds a tool by.
function copyReleasedTools(): void {
    const toolConfigs: unknown[] = [];
    for (const tool of [...TOOLS, DECODER_TOOL]) {
        const configText = readFileSync(path.join(TOOLS_DIRECTORY, tool, 'config.json'), 'utf-8');
        toolConfigs.push(JSON.parse(configText));
        const variantDirectory = path.join(BUILD_DIRECTORY, 'variants', tool, 'released');
        mkdirSync(variantDirectory, { recursive: true });
        const distributionDirectory = path.join(TOOLS_DIRECTORY, tool, 'dist');
        for (const fileName of readdirSync(distributionDirectory)) {
            if (fileName.endsWith('.js')) copyFileSync(path.join(distributionDirectory, fileName), path.join(variantDirectory, fileName));
        }
    }
    writeFileSync(path.join(BUILD_DIRECTORY, 'toolConfigs.json'), JSON.stringify(toolConfigs));
}

// Builds the timed variants from each tool's source. 'timed' has clocks around the calls a clock fits around, and the
// others leave one step out.
async function buildTimedTools(): Promise<void> {
    let papaParse = readToolSource('dpuse-tool-papaparse-csv-parser');
    papaParse = replaceOnce(papaParse, DECODE, DECODE_TIMED);
    papaParse = replaceOnce(papaParse, COUNT_CHARACTERS, COUNT_CHARACTERS_TIMED);
    papaParse = replaceOnce(
        papaParse,
        'const result = parser.parse(heldText, 0, !isFinal) as PapaParseResult;',
        "const result = harnessTime('split', () => (parser as Papa.Parser).parse(heldText, 0, !isFinal)) as PapaParseResult;"
    );
    papaParse = replaceOnce(
        papaParse,
        'const skippedRecordIndexes = reportIssues(result, currentLineEnding, isFinal);',
        'const skippedRecordIndexes = reportIssues(result, currentLineEnding, isFinal);\n        const tidyStartedAt = performance.now();'
    );
    papaParse = replaceOnce(
        papaParse,
        'lineEndingCount += countLineEndings(readText, currentLineEnding);',
        "harnessAdd('tidy', performance.now() - tidyStartedAt);\n        lineEndingCount += harnessTime('count', () => countLineEndings(readText, currentLineEnding));"
    );
    await buildToolVariant('dpuse-tool-papaparse-csv-parser', 'timed', papaParse);

    let adaltas = readToolSource('dpuse-tool-adaltas-csv-parser');
    adaltas = replaceOnce(adaltas, DECODE, DECODE_TIMED);
    adaltas = replaceOnce(adaltas, COUNT_CHARACTERS, COUNT_CHARACTERS_TIMED);
    adaltas = replaceOnce(
        adaltas,
        "if (!parser.write(decodedSlice) && output.error == null) await waitForParser(parser, 'drain');",
        "if (!harnessTime('split', () => parser.write(decodedSlice)) && output.error == null) {\n                        const drainStartedAt = performance.now();\n                        await waitForParser(parser, 'drain');\n                        harnessAdd('drain', performance.now() - drainStartedAt);\n                    }"
    );
    await buildToolVariant('dpuse-tool-adaltas-csv-parser', 'timed', adaltas);
    // Adaltas writes nulls through its 'cast' hook, so leaving the hook out leaves the tidying out.
    await buildToolVariant('dpuse-tool-adaltas-csv-parser', 'timedNoTidy', replaceOnce(adaltas, `            cast: castValue,\n${ADALTAS_DELIMITER}`, ADALTAS_DELIMITER));

    const supacsv = readToolSource('dpuse-tool-supacsv-parser');
    const supacsvTimed = replaceOnce(
        supacsv,
        SUPACSV_COUNT,
        `pieceCounts.lineEndingCount += harnessTime('count', () => countLineEndingBytes(slice, pieceCounts.lastCharacterCode));`
    );
    await buildToolVariant('dpuse-tool-supacsv-parser', 'timed', supacsvTimed);
    await buildToolVariant('dpuse-tool-supacsv-parser', 'timedNoTidy', replaceOnce(supacsvTimed, SUPACSV_TIDY, ''));
    const supacsvSplitOnly = replaceOnce(replaceOnce(supacsv, SUPACSV_COUNT, ''), `${SUPACSV_TIDY}                records.push(values);\n`, '');
    await buildToolVariant('dpuse-tool-supacsv-parser', 'splitOnly', supacsvSplitOnly);

    const rust = replaceOnce(readToolSource('dpuse-tool-rust-csv-core-parser'), RUST_MODULE_READY, RUST_MODULE_READY_TIMED);
    await buildToolVariant('dpuse-tool-rust-csv-core-parser', 'timed', rust);
    const rustSimd = replaceOnce(readToolSource('dpuse-tool-rust-csv-core-parser'), RUST_DEFAULT_READER, RUST_DEFAULT_READER_SIMD);
    await buildToolVariant('dpuse-tool-rust-csv-core-parser', 'simdCsv', rustSimd);
    // The built tool fetches its WebAssembly from a file beside it.
    for (const variant of ['timed', 'simdCsv']) {
        copyFileSync(
            path.join(TOOLS_DIRECTORY, RUST_WEB_ASSEMBLY_PATH),
            path.join(BUILD_DIRECTORY, 'variants/dpuse-tool-rust-csv-core-parser', variant, path.basename(RUST_WEB_ASSEMBLY_PATH))
        );
    }
}

function readToolSource(tool: string): string {
    return readFileSync(path.join(TOOLS_DIRECTORY, tool, 'src/index.ts'), 'utf-8');
}

// Bundles one changed copy of a tool's source. The copy is written beside the real source, so its relative imports and
// its packages resolve as the tool's own do, and is removed straight after.
async function buildToolVariant(tool: string, variant: string, source: string): Promise<void> {
    const sourcePath = path.join(TOOLS_DIRECTORY, tool, `src/harness-${variant}.ts`);
    writeFileSync(sourcePath, source + STEP_TIMERS);
    try {
        await build({
            input: sourcePath,
            logLevel: 'warn',
            output: { codeSplitting: false, file: path.join(BUILD_DIRECTORY, 'variants', tool, variant, `${tool}.es.js`), format: 'esm', minify: true }
        });
    } finally {
        rmSync(sourcePath);
    }
}

function replaceOnce(text: string, searchText: string, replacement: string): string {
    const count = text.split(searchText).length - 1;
    if (count !== 1) throw new Error(`Expected one match and found ${String(count)}: ${searchText.slice(0, 80)}`);
    return text.replace(searchText, () => replacement);
}

function hasVariant(tool: string): boolean {
    return statSync(path.join(BUILD_DIRECTORY, 'variants', tool, VARIANT), { throwIfNoEntry: false }) !== undefined;
}

// ── Serving

// Serves the harness's own files, the built files, the sample file and the tools. A tool is asked for by id and
// version, as from the engine's bucket, and answered with the variant being timed.
async function startServer(): Promise<Server> {
    const harnessServer = createServer((request, response) => {
        const urlPath = new URL(request.url ?? '/', 'http://localhost').pathname;
        const fileName = urlPath === '/' ? 'page.html' : urlPath.slice(1);
        const toolMatch = /^\/tools\/(?<id>[^/]+)_v[^/]+\/(?<file>[^/]+)$/u.exec(urlPath);
        const connectorMatch = /^\/connectors\/(?<id>[^/]+)\/(?<file>[^/]+)$/u.exec(urlPath);
        let filePath = path.join(BUILD_DIRECTORY, path.basename(fileName));
        if (HARNESS_FILE_NAMES.has(fileName)) filePath = path.join(HARNESS_DIRECTORY, fileName);
        if (fileName === 'sample.csv') filePath = FILE_PATH;
        if (toolMatch?.groups !== undefined) {
            const tool = `dpuse-tool-${toolMatch.groups.id}`;
            filePath = path.join(BUILD_DIRECTORY, 'variants', tool, tool === DECODER_TOOL ? 'released' : VARIANT, path.basename(toolMatch.groups.file));
        }
        if (connectorMatch?.groups !== undefined) {
            filePath = path.join(CONNECTORS_DIRECTORY, path.basename(connectorMatch.groups.id), 'dist', path.basename(connectorMatch.groups.file));
        }
        const size = statSync(filePath, { throwIfNoEntry: false })?.size;
        if (size === undefined) {
            // Chrome asks for an icon the harness does not have. Any other missing file is an error worth seeing.
            response.writeHead(urlPath === '/favicon.ico' ? 204 : 404).end();
            return;
        }
        const contentType = CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream';
        response.writeHead(200, { 'Content-Length': size, 'Content-Security-Policy': SCRIPT_POLICY, 'Content-Type': contentType });
        if (fileName === 'sample.csv' && DOWNLOAD_MEGABYTES_PER_SECOND > 0) void sendAtDownloadSpeed(filePath, response);
        else createReadStream(filePath).pipe(response);
    });
    await new Promise<void>((resolve) => {
        harnessServer.listen(0, '127.0.0.1', resolve);
    });
    return harnessServer;
}

// Sends the file a piece at a time, waiting after each as long as a download at the chosen speed would take.
async function sendAtDownloadSpeed(filePath: string, response: ServerResponse): Promise<void> {
    const bytesPerMillisecond = (DOWNLOAD_MEGABYTES_PER_SECOND * BYTES_PER_MEGABYTE) / MILLISECONDS_PER_SECOND;
    const startedAt = performance.now();
    let sentByteCount = 0;
    try {
        const pieces = createReadStream(filePath, { highWaterMark: DOWNLOAD_PIECE_BYTE_COUNT }) as AsyncIterable<Uint8Array>;
        for await (const piece of pieces) {
            if (response.destroyed) return; // The run ended before it had read the whole file.
            response.write(piece);
            sentByteCount += piece.length;
            await delay(Math.max(0, sentByteCount / bytesPerMillisecond - (performance.now() - startedAt)));
        }
    } finally {
        response.end();
    }
}

// ── Measuring

// Runs one mode once to warm up and then 'RUN_COUNT' times, and takes the median of each step and the most memory any
// run added. A mode is a worker method, with the chunk layout after a colon for a load.
async function benchmarkMode(
    mode: string,
    tool: string,
    call: <T>(method: string, ...parameters: unknown[]) => Promise<T>,
    measureWorkerBytes: () => Promise<number>
): Promise<ModeResult> {
    const [method = '', ...choices] = mode.split(':', 2);
    // A load's choice is its chunk layout. A store's is the store, which the worker loads by its connector's id.
    const modeChoices = method === 'store' ? choices.map((storeName) => readStoreConnector(storeName)) : choices;
    const parameters = [...(method.endsWith('Direct') ? [] : [tool]), ...modeChoices];
    const runs: Record<string, number>[] = [];
    let peakBytes = 0;
    let recordCount = 0;
    for (let runIndex = 0; runIndex <= RUN_COUNT; runIndex++) {
        const baselineBytes = await measureWorkerBytes();
        const sampling = { highestBytes: baselineBytes, isRunning: true };
        const sampled = (async (): Promise<void> => {
            while (sampling.isRunning) {
                sampling.highestBytes = Math.max(sampling.highestBytes, await measureWorkerBytes());
                await delay(MEMORY_SAMPLE_INTERVAL);
            }
        })();
        let result: RunResult;
        try {
            result = await call<RunResult>(method, ...parameters);
        } finally {
            sampling.isRunning = false;
            await sampled;
        }
        if (runIndex === 0) continue; // The first run warms up.
        runs.push({ ...result.steps, ...Object.fromEntries(Object.entries(result.toolSteps).map(([name, value]) => [`tool.${name}`, value])) });
        peakBytes = Math.max(peakBytes, sampling.highestBytes - baselineBytes);
        ({ recordCount } = result);
    }
    const medians = Object.fromEntries(Object.keys(runs[0] ?? {}).map((name) => [name, median(runs.map((run) => run[name] ?? 0))]));
    return { medians, peakMegabytes: Math.round(peakBytes / BYTES_PER_MEGABYTE), recordCount };
}

function readStoreConnector(storeName: string): string {
    const connector = STORE_CONNECTORS.get(storeName);
    if (connector === undefined) throw new Error(`'${storeName}' is not a store. Use ${STORE_CONNECTORS.keys().toArray().join(' or ')}.`);
    return connector;
}

// Measures the memory of every worker on the page: its JavaScript heap and the buffers it holds, WebAssembly memory
// included. Playwright has no way to send a debugging command to a worker, so each is reached through the browser's own
// session, as 'benchmarkParsers.ts' does.
async function constructWorkerMemorySampler(currentBrowser: Browser): Promise<() => Promise<number>> {
    const session = await currentBrowser.newBrowserCDPSession();
    const sessionIds = new Map<string, string>();
    const pendingReplies = new Map<number, (bytes: number) => void>();
    let lastMessageId = 0;
    session.on('Target.receivedMessageFromTarget', ({ message }) => {
        const reply = JSON.parse(message) as { id?: number; result?: { backingStorageSize?: number; usedSize?: number } };
        if (reply.id === undefined) return;
        pendingReplies.get(reply.id)?.((reply.result?.usedSize ?? 0) + (reply.result?.backingStorageSize ?? 0));
        pendingReplies.delete(reply.id);
    });
    return async () => {
        const { targetInfos } = await session.send('Target.getTargets');
        let bytes = 0;
        for (const target of targetInfos) {
            if (target.type !== 'worker') continue;
            try {
                let sessionId = sessionIds.get(target.targetId);
                if (sessionId === undefined) {
                    ({ sessionId } = await session.send('Target.attachToTarget', { flatten: false, targetId: target.targetId }));
                    sessionIds.set(target.targetId, sessionId);
                }
                lastMessageId++;
                const messageId = lastMessageId;
                const reply = new Promise<number>((resolve) => {
                    pendingReplies.set(messageId, resolve);
                });
                await session.send('Target.sendMessageToTarget', { message: JSON.stringify({ id: messageId, method: 'Runtime.getHeapUsage' }), sessionId });
                bytes += await Promise.race([reply, delay(WORKER_REPLY_TIMEOUT, 0)]);
            } catch {
                // The worker ended before it was asked.
            }
        }
        return bytes;
    };
}

// ── Reporting

function writeResults(chromeVersion: string, toolResults: ToolResult[]): void {
    mkdirSync(RESULTS_DIRECTORY, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
    const resultsPath = path.join(RESULTS_DIRECTORY, `parser-steps-${stamp}.json`);
    const settings = {
        downloadMegabytesPerSecond: DOWNLOAD_MEGABYTES_PER_SECOND,
        isSharedLocal: IS_SHARED_LOCAL,
        chromeVersion,
        fileName: path.basename(FILE_PATH),
        isCodeGenerationAllowed: IS_CODE_GENERATION_ALLOWED,
        pieceByteCount: PIECE_BYTE_COUNT,
        runCount: RUN_COUNT,
        variant: VARIANT
    };
    writeFileSync(resultsPath, `${JSON.stringify({ ...settings, tools: toolResults }, undefined, 4)}\n`);
    console.log(`\nResults: ${resultsPath}`);
}

function median(values: number[]): number {
    return values.toSorted((first, second) => first - second)[Math.floor(values.length / 2)] ?? 0;
}

function formatSeconds(milliseconds: number): string {
    return (milliseconds / 1000).toFixed(3);
}
