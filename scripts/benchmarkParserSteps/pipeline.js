// Runs an audit and a load as the engine and a connector run them, with dpuse-shared's and the engine's own functions,
// and reports how long each step took. 'Direct' runs hand the tool the stream itself, without dpuse-shared's wrappers
// around it, so the wrappers' cost shows as the difference.
//
// Plain JavaScript, bundled by 'index.ts' for the browser: '@/' is dpuse-engine's source folder here, not the app's, so
// the app's type check cannot read this file.

// ── DPUse Framework
import { auditObjectContentWithParser, constructTextDecoder, loadTool, retrieveRecordsWithParser } from '@dpuse/dpuse-shared';
// eslint-disable-next-line import-x/no-unresolved -- '@/' is dpuse-engine's source folder, set by 'index.ts'.
import { completeStreamAudit, constructColumnAuditor, inferDataTypes } from '@/dataTypes';
// eslint-disable-next-line import-x/no-unresolved -- '@/' is dpuse-engine's source folder, set by 'index.ts'.
import { constructStoreRecordChunks, selectStoredColumnConfigs } from '@/storeRecords';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const READING = { chunkSize: undefined, dataFormatId: 'dtv', encodingId: 'utf-8', valueDelimiterId: ',' };
const PATH = 'sample.csv';
const DECODER_ENCODING_ID = 'armscii-8'; // An encoding the browser cannot read, so dpuse-shared loads the decoder tool for it.
const STORE_PATH = '/harness/sample'; // The database and the table a store mode loads into.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export async function loadParserTool(toolConfigs, parserId) {
    const startedAt = performance.now();
    const tool = await loadTool(toolConfigs, parserId.slice('dpuse-tool-'.length));
    return { loadTime: performance.now() - startedAt, tool };
}

// How long the decoder tool takes to load, which a read in an encoding the browser cannot read waits for once.
export async function loadDecoderTool(toolConfigs) {
    const startedAt = performance.now();
    await constructTextDecoder(DECODER_ENCODING_ID, toolConfigs);
    return performance.now() - startedAt;
}

// Loads a store connector from its own build and opens its store, as the engine does before a load.
export async function openStoreConnector(toolConfigs, connectorId) {
    const connectorModule = await import(/* @vite-ignore */ `/connectors/${connectorId}/${connectorId}.es.js`);
    const connectorUtilities = { completeStreamAudit, constructColumnAuditor, hasReadableStreamTransferSupport: () => false, inferDataTypes, isLogged: false };
    const storeConnector = new connectorModule.Connector(connectorUtilities, toolConfigs);
    const { storeStateId } = await storeConnector.openStore({});
    if (storeStateId !== 'ready') throw new Error(`Store '${connectorId}' is '${storeStateId}'.`);
    return storeConnector;
}

export async function audit(stream, toolConfigs, parserId) {
    takeToolSteps();
    const startedAt = performance.now();
    const { contentAuditConfig, hasHeaders } = await auditObjectContentWithParser({
        completeStreamAudit,
        constructColumnAuditor,
        declaredColumnConfigs: undefined,
        onProgress: ignoreProgress,
        options: { ...READING, byteLimit: undefined, hasHeaders: undefined, parserId, path: PATH, stopSignal: undefined, supportsTransferableStreams: false },
        requestWaitDuration: 0,
        signal: new AbortController().signal,
        stream,
        toolConfigs
    });
    const total = performance.now() - startedAt;
    const steps = {
        total,
        start: contentAuditConfig.startDuration ?? 0,
        wait: contentAuditConfig.sourceWaitDuration ?? 0,
        read: contentAuditConfig.parseDuration ?? 0,
        auditValues: contentAuditConfig.columnAuditDuration ?? 0
    };
    return {
        columns: contentAuditConfig.columns,
        hasHeaders,
        lineCount: contentAuditConfig.lineCount,
        recordCount: contentAuditConfig.recordCount,
        steps,
        toolSteps: takeToolSteps()
    };
}

// The tool's records alone, handed to a receiver that only counts them.
export async function parseDirect(stream, tool) {
    takeToolSteps();
    const startedAt = performance.now();
    const parsing = tool.parseStream(stream, { ...READING, abortSignal: new AbortController().signal });
    let recordCount = 0;
    let parsed = await parsing.next();
    while (parsed.done !== true) {
        recordCount += parsed.value.records.length;
        parsed = await parsing.next();
    }
    const read = performance.now() - startedAt;
    return { recordCount, steps: { total: read, read }, toolSteps: takeToolSteps() };
}

export async function auditDirect(stream, tool) {
    takeToolSteps();
    const startedAt = performance.now();
    const options = { ...READING, abortSignal: new AbortController().signal };
    const steps = { total: 0, read: 0, classify: 0, complete: 0 };
    let recordCount;
    let completeAudit;
    if (tool.auditStream == null) {
        const columnAuditor = constructColumnAuditor();
        const parsing = tool.parseStream(stream, options);
        let readStartedAt = performance.now();
        let parsed = await parsing.next();
        steps.read += performance.now() - readStartedAt;
        while (parsed.done !== true) {
            const classifyStartedAt = performance.now();
            columnAuditor.auditRecords(parsed.value.records);
            steps.classify += performance.now() - classifyStartedAt;
            readStartedAt = performance.now();
            parsed = await parsing.next();
            steps.read += performance.now() - readStartedAt;
        }
        ({ recordCount } = parsed.value);
        completeAudit = () => columnAuditor.completeAudit(true);
    } else {
        const auditing = tool.auditStream(stream, { ...options, hasHeaders: undefined });
        let readStartedAt = performance.now();
        let audited = await auditing.next();
        steps.read += performance.now() - readStartedAt;
        while (audited.done !== true) {
            readStartedAt = performance.now();
            audited = await auditing.next();
            steps.read += performance.now() - readStartedAt;
        }
        ({ recordCount } = audited.value.summary);
        completeAudit = () => completeStreamAudit(audited.value, undefined, true);
    }
    const completeStartedAt = performance.now();
    completeAudit();
    steps.complete = performance.now() - completeStartedAt;
    steps.total = performance.now() - startedAt;
    return { recordCount, steps, toolSteps: takeToolSteps() };
}

export async function load(stream, toolConfigs, parserId, columnConfigs, hasHeaders, chunkLayoutId) {
    takeToolSteps();
    const startedAt = performance.now();
    const { input, readTiming } = buildStoreInput(columnConfigs, hasHeaders, chunkLayoutId);
    const typedColumns = { columnConfigs, hasHeaders, requiresArrowColumns: chunkLayoutId === 'arrowColumns' };
    const retrieval = retrieveRecordsWithParser({
        options: { ...READING, parserId, path: PATH, typedColumns },
        requestWaitDuration: 0,
        signal: new AbortController().signal,
        stream,
        toolConfigs
    });
    const recordCount = await drain(constructStoreRecordChunks(retrieval, input));
    const total = performance.now() - startedAt;
    const steps = {
        total,
        start: readTiming.retrieveSummary?.startDuration ?? 0,
        wait: readTiming.retrieveSummary?.sourceWaitDuration ?? 0,
        read: readTiming.retrieveSummary?.parseDuration ?? 0,
        retrieve: readTiming.retrieveDuration,
        convertAndShape: readTiming.conversionDuration + (readTiming.retrieveSummary?.conversionDuration ?? 0) // As the engine reports it: a parser that converts the values itself says how long that took.
    };
    return { recordCount, steps, toolSteps: takeToolSteps() };
}

// A whole load as the engine runs it: the store connector asks for the chunks, in the layout it keeps its data in. The
// store's time is what is left of the load once the reading is taken out, as the engine works it out.
export async function store(stream, toolConfigs, parserId, columnConfigs, hasHeaders, storeConnector) {
    takeToolSteps();
    const chunkLayoutId = storeConnector.storeChunkLayoutId ?? 'records';
    const { input, readTiming } = buildStoreInput(columnConfigs, hasHeaders, chunkLayoutId);
    const typedColumns = { columnConfigs, hasHeaders, requiresArrowColumns: chunkLayoutId === 'arrowColumns' };
    const signal = new AbortController().signal;
    const retrieval = retrieveRecordsWithParser({ options: { ...READING, parserId, path: PATH, typedColumns }, requestWaitDuration: 0, signal, stream, toolConfigs });
    const storeRecordChunks = constructStoreRecordChunks(retrieval, input);
    const storedColumnConfigs = selectStoredColumnConfigs(columnConfigs, input.ignoredColumnIndexes);
    const startedAt = performance.now();
    const { recordCount } = await storeConnector.loadObjectRecords({ columnConfigs: storedColumnConfigs, path: STORE_PATH, signal }, storeRecordChunks);
    const total = performance.now() - startedAt;
    // The table is dropped once the load is timed, so every load is into a new table, as a first load in the app is.
    // Loading into a table that is already there drops it first, which takes the SQLite store far longer than the load.
    await storeConnector.dropObject({ path: STORE_PATH, signal });
    const steps = {
        total,
        wait: readTiming.retrieveSummary?.sourceWaitDuration ?? 0,
        read: readTiming.retrieveSummary?.parseDuration ?? 0,
        convertAndShape: readTiming.conversionDuration + (readTiming.retrieveSummary?.conversionDuration ?? 0), // As the engine reports it: a parser that converts the values itself says how long that took.
        store: Math.max(0, total - readTiming.readDuration)
    };
    return { recordCount, steps, toolSteps: takeToolSteps() };
}

export async function loadDirect(stream, tool, columnConfigs, hasHeaders, chunkLayoutId) {
    takeToolSteps();
    const startedAt = performance.now();
    const { input, readTiming } = buildStoreInput(columnConfigs, hasHeaders, chunkLayoutId);
    const options = { ...READING, abortSignal: new AbortController().signal };
    const reading =
        tool.convertStream == null
            ? tool.parseStream(stream, options)
            : tool.convertStream(stream, { ...options, columnConfigs, hasHeaders, requiresArrowColumns: chunkLayoutId === 'arrowColumns' });
    // The chunks as dpuse-shared hands them on, so the engine's own conversion reads them.
    async function* retrieve() {
        let read = await reading.next();
        while (read.done !== true) {
            yield 'records' in read.value ? read.value : { ...read.value, typeId: 'convertedColumnArray' };
            read = await reading.next();
        }
    }
    const recordCount = await drain(constructStoreRecordChunks(retrieve(), input));
    const total = performance.now() - startedAt;
    const steps = { total, read: readTiming.retrieveDuration, convertAndShape: readTiming.conversionDuration };
    return { recordCount, steps, toolSteps: takeToolSteps() };
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Hands back the times a timed build of the tool added up while it read, and clears them for the next run. The tool
// keeps them on the worker's global object, because the tool and this file are built apart.
function takeToolSteps() {
    const steps = globalThis.__harnessSteps ?? {};
    // eslint-disable-next-line unicorn/no-global-object-property-assignment -- The name the timed builds write to.
    globalThis.__harnessSteps = {};
    return steps;
}

function ignoreProgress() {
    // Nothing shows progress here.
}

function buildStoreInput(columnConfigs, hasHeaders, chunkLayoutId) {
    const readTiming = { conversionDuration: 0, readDuration: 0, retrieveDuration: 0, retrieveSummary: undefined };
    const input = {
        chunkLayoutId,
        columnConfigs,
        hasHeaders,
        headerValues: undefined,
        ignoredColumnIndexes: new Set(),
        invalidValueCounts: columnConfigs.map(() => 0),
        onProgress: ignoreProgress,
        readState: { columnsHaveChanged: false },
        readTiming,
        sourceConnectorId: 'harness'
    };
    return { input, readTiming };
}

async function drain(storeChunks) {
    let recordCount = 0;
    for await (const storeChunk of storeChunks) recordCount += Array.isArray(storeChunk) ? storeChunk.length : storeChunk.recordCount;
    return recordCount;
}
