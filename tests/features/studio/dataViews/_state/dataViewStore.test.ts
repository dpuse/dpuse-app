// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import { DEFAULT_DELIMITED_TEXT_READING_CONFIG } from '@dpuse/dpuse-shared';
import type { DataViewConfig, EngineWorker } from '@dpuse/dpuse-shared';

// ── Local Framework
import { establishEngineWorker } from '@/services/engine';
import { findConnectionLocalisedConfig } from '@/state/configs';
import {
    abortDataViewRecordLoad,
    constructLoadTimingParts,
    constructStoredColumnConfigs,
    dataViewRecordsAreLoading,
    findDataViewInvalidValueCounts,
    findDataViewLoadTiming,
    findDataViewStoreLabel,
    forgetDataViewLoad,
    forgetDataViewLoads,
    forgetDraftLoad,
    INVESTIGATE_STORE_CONNECTOR_ID,
    isDataViewLoaded,
    listDataViewStoreConfigs,
    loadDataViewRecords,
    openDataViewStore,
    parseDataViewSampleRecords,
    promoteDraftLoad,
    queryDataViewColumnValueCounts,
    queryDataViewRecords,
    resolveDataViewTablePath
} from '@/features/studio/dataViews/_state/dataViewStore';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/services/engine', () => ({ establishEngineWorker: vi.fn() }));
vi.mock('@/state/configs', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/configs')>()),
    findConnectionLocalisedConfig: vi.fn()
}));

const processRequest = vi.fn<EngineWorker['processRequest']>();

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DUCKDB_STORE_CONNECTOR_ID = 'dpuse-connector-duckdb-wasm';

const DATA_VIEW = {
    connectionId: 'source1',
    connectionNodeConfig: { folderPath: '/data', id: 'sales.csv', label: 'sales.csv', name: 'sales.csv', typeId: 'object' },
    columnChoiceConfigs: {},
    contentAuditConfig: { asAt: 5, columns: [{ dataTypeId: 'string', label: { en: 'Name' } }] },
    id: 'dataView1',
    readingConfig: { dataFormatId: 'dsv', encodingId: 'utf-8', hasHeaders: true, parserId: 'parser1', valueDelimiterId: ',' },
    sampleConfig: {
        dataFormatId: 'dsv',
        decodedEncodingId: 'utf-8',
        hasHeaders: true,
        parsedRecords: [['Name']],
        parserId: 'parser1',
        valueDelimiterId: ','
    }
} as unknown as DataViewConfig;
const STORED_COLUMN_CONFIGS = [{ dataSubtypeId: undefined, dataTypeId: 'string' as const, label: { en: 'Name' } }];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

beforeEach(() => {
    vi.mocked(establishEngineWorker).mockResolvedValue({ initialise: vi.fn(), processRequest });
    vi.mocked(findConnectionLocalisedConfig).mockImplementation(
        (connectionId) =>
            (connectionId === 'source1' ? { connectorConfig: { itemTypeId: 'file' }, id: connectionId } : { id: connectionId }) as ReturnType<typeof findConnectionLocalisedConfig> // The source's kind of item decides whether it has an encoding.
    );
});

afterEach(() => {
    vi.clearAllMocks();
});

describe('dataViewStore', () => {
    it("names the store by its connection's label", () => {
        vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ label: 'SQLite' } as ReturnType<typeof findConnectionLocalisedConfig>);

        expect(findDataViewStoreLabel(INVESTIGATE_STORE_CONNECTOR_ID)).toBe('SQLite');
        expect(findConnectionLocalisedConfig).toHaveBeenCalledWith(INVESTIGATE_STORE_CONNECTOR_ID);
    });

    it('lists the stores by name, with PGlite listed as planned, and leaves out a store whose connector is missing', () => {
        vi.mocked(findConnectionLocalisedConfig).mockImplementation((connectionId) =>
            connectionId === 'dpuse-connector-dexie-js' ? undefined : ({ icon: 'icon', iconDark: null, id: connectionId, label: connectionId } as unknown as ReturnType<typeof findConnectionLocalisedConfig>)
        );

        const storeConfigs = listDataViewStoreConfigs();

        expect(storeConfigs.map(({ id, isPlanned }) => ({ id, isPlanned }))).toEqual([
            { id: 'dpuse-connector-duckdb-wasm', isPlanned: false },
            { id: 'dpuse-connector-pglite', isPlanned: true },
            { id: 'dpuse-connector-sqlite-wasm', isPlanned: false }
        ]);
        expect(storeConfigs.find(({ isPlanned }) => isPlanned)?.icon).toContain('<svg');
    });

    it('opens the investigate store and returns its state', async () => {
        processRequest.mockResolvedValueOnce({ storeStateId: 'heldElsewhere' });

        await expect(openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID)).resolves.toBe('heldElsewhere');
        expect(processRequest).toHaveBeenCalledWith('openStore', { id: INVESTIGATE_STORE_CONNECTOR_ID }, {});
    });

    it('asks the store to be taken over from another tab when the user chooses to use it here', async () => {
        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });

        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID, undefined, true);

        expect(processRequest).toHaveBeenCalledWith('openStore', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { takeOver: true });
    });

    it('gives a sample’s records as they are when it still has them, without asking the engine', async () => {
        expect(await parseDataViewSampleRecords(DATA_VIEW)).toEqual([['Name']]);
        expect(processRequest).not.toHaveBeenCalled();
    });

    it('parses a saved sample’s records from its text in the engine, and says whether the sample is the whole item', async () => {
        processRequest.mockResolvedValue([['Name'], ['Ada']]);
        const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, quoteCharacter: "'" };
        const sampleConfig = {
            dataFormatId: 'dtv',
            delimitedTextReadingConfig,
            issues: [],
            parserId: 'parser1',
            size: 9,
            structurePath: undefined,
            text: 'Name\nAda\n',
            valueDelimiterId: ','
        };
        const wholeItem = { ...DATA_VIEW, connectionNodeConfig: { ...DATA_VIEW.connectionNodeConfig, size: 9 }, sampleConfig } as unknown as DataViewConfig;
        const partOfItem = { ...DATA_VIEW, connectionNodeConfig: { ...DATA_VIEW.connectionNodeConfig, size: 500 }, sampleConfig } as unknown as DataViewConfig;

        expect(await parseDataViewSampleRecords(wholeItem)).toEqual([['Name'], ['Ada']]);
        await parseDataViewSampleRecords(partOfItem);

        const { issues: _issues, size: _size, ...parsedSampleConfig } = sampleConfig;
        expect(processRequest).toHaveBeenNthCalledWith(1, 'parseSampleRecords', expect.objectContaining({ id: 'source1' }), { isComplete: true, sampleConfig: parsedSampleConfig });
        expect(processRequest.mock.calls[1]?.[2]).toMatchObject({ isComplete: false });
    });

    it.each([
        ['LF', 'Name\nAda', 'Name\nAda\n'],
        ['CRLF', 'Name\r\nAda', 'Name\r\nAda\r\n'],
        ['CR', 'Name\rAda', 'Name\rAda\r'],
        ['already ending in a line break', 'Name\nAda\n', 'Name\nAda\n'],
        ['with no line break', 'Name,Ad', 'Name,Ad']
    ])('gives back the last line break the previewer cut from part of an item (%s), so its last line stays a record', async (_case, text, parsedText) => {
        processRequest.mockResolvedValue([]);
        const sampleConfig = { dataFormatId: 'dtv', issues: [], parserId: 'parser1', size: 9, structurePath: undefined, text, valueDelimiterId: ',' };
        const partOfItem = { ...DATA_VIEW, connectionNodeConfig: { ...DATA_VIEW.connectionNodeConfig, size: 500 }, sampleConfig } as unknown as DataViewConfig;

        await parseDataViewSampleRecords(partOfItem);

        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ isComplete: false, sampleConfig: { text: parsedText } });
    });

    it('parses the whole item’s text as it is', async () => {
        processRequest.mockResolvedValue([]);
        const sampleConfig = { dataFormatId: 'dtv', issues: [], parserId: 'parser1', size: 8, structurePath: undefined, text: 'Name\nAda', valueDelimiterId: ',' };
        const wholeItem = { ...DATA_VIEW, connectionNodeConfig: { ...DATA_VIEW.connectionNodeConfig, size: 8 }, sampleConfig } as unknown as DataViewConfig;

        await parseDataViewSampleRecords(wholeItem);

        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ isComplete: true, sampleConfig: { text: 'Name\nAda' } });
    });

    it('has no records for a data view with no sample', async () => {
        expect(await parseDataViewSampleRecords({ ...DATA_VIEW, sampleConfig: undefined })).toEqual([]);
    });

    it('takes a load’s header values from the saved sample’s text when its records were not saved', async () => {
        processRequest.mockResolvedValueOnce([['Name'], ['Ada']]).mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        const sampleConfig = { ...DATA_VIEW.sampleConfig, parsedRecords: undefined, text: 'Name\nAda\n' };

        await loadDataViewRecords({ ...DATA_VIEW, id: 'dataView21', sampleConfig } as unknown as DataViewConfig, false, vi.fn()); // The loaded record is kept for the session, so another id starts clean.

        expect(processRequest.mock.calls.slice(0, 2).map(([requestName]) => requestName)).toEqual(['parseSampleRecords', 'loadObjectRecords']);
        expect(processRequest.mock.calls[1]?.[2]).toMatchObject({ headerValues: ['Name'] });
    });

    it('loads from the source the way the data view reads it, reports progress, and remembers the columns it loaded', async () => {
        processRequest.mockImplementationOnce((_id, _config, _options, callback) => {
            callback?.({ properties: { byteCount: 2048, recordCount: 10 }, typeId: 'progress' });
            callback?.({ properties: { recordCount: 12 }, typeId: 'progress' }); // From a source not read as bytes.
            callback?.({ properties: { recordCount: 12, totalRecordCount: 40 }, typeId: 'progress' }); // From a source that is a store.
            return Promise.resolve({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 12 });
        });
        const onProgress = vi.fn();

        expect(isDataViewLoaded(DATA_VIEW, false)).toBe(false);
        await loadDataViewRecords(DATA_VIEW, false, onProgress);

        expect(processRequest.mock.calls[0]?.[0]).toBe('loadObjectRecords');
        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({
            columnConfigs: DATA_VIEW.contentAuditConfig?.columns,
            hasHeaders: true,
            headerValues: ['Name'],
            ignoredColumnIndexes: [],
            path: expect.stringMatching(/^dataView1-/u) as unknown,
            sourceConnectionConfig: { connectorConfig: { itemTypeId: 'file' }, id: 'source1' },
            sourceOptions: { dataFormatId: 'dsv', encodingId: 'utf-8', parserId: 'parser1', valueDelimiterId: ',' }
        });
        expect(onProgress).toHaveBeenNthCalledWith(1, 10, 2048, undefined);
        expect(onProgress).toHaveBeenNthCalledWith(2, 12, undefined, undefined);
        expect(onProgress).toHaveBeenNthCalledWith(3, 12, undefined, 40);
        expect(isDataViewLoaded(DATA_VIEW, false)).toBe(true);
        expect(isDataViewLoaded({ ...DATA_VIEW, contentAuditConfig: { ...DATA_VIEW.contentAuditConfig, asAt: 6 } } as DataViewConfig, false)).toBe(false);
    });

    it('names a load with its request id, and stops only the load that id names', async () => {
        const requestedDataView = { ...DATA_VIEW, id: 'requestedDataView' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(requestedDataView, false, vi.fn(), 'load-1');
        await abortDataViewRecordLoad(requestedDataView, 'load-1');

        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ requestId: 'load-1' });
        expect(processRequest).toHaveBeenLastCalledWith('abort', { connectorConfig: { itemTypeId: 'file' }, id: 'source1' }, { requestId: 'load-1' });
    });

    it('sends no encoding or value delimiter for a source that is not a file', async () => {
        vi.mocked(findConnectionLocalisedConfig).mockImplementation(
            (connectionId) => ({ connectorConfig: { itemTypeId: 'table' }, id: connectionId }) as ReturnType<typeof findConnectionLocalisedConfig>
        );
        const tableDataView = {
            ...DATA_VIEW,
            id: 'tableDataView',
            sampleConfig: { ...DATA_VIEW.sampleConfig, decodedEncodingId: undefined, valueDelimiterId: undefined }
        } as DataViewConfig;
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(tableDataView, false, vi.fn());

        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ sourceOptions: { encodingId: undefined, valueDelimiterId: undefined } });
    });

    it('loads the part of a nested file its sample was read from, with no value delimiter', async () => {
        const jsonDataView = {
            ...DATA_VIEW,
            id: 'jsonDataView',
            sampleConfig: { ...DATA_VIEW.sampleConfig, dataFormatId: 'json', structurePath: ['orders'], valueDelimiterId: undefined }
        } as DataViewConfig;
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(jsonDataView, false, vi.fn());

        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ sourceOptions: { dataFormatId: 'json', structurePath: ['orders'], valueDelimiterId: undefined } });
    });

    it('loads delimited text with the settings its sample was read with', async () => {
        const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, commentCharacter: '#', recordLimit: 100 };
        const dataViewConfig = { ...DATA_VIEW, sampleConfig: { ...DATA_VIEW.sampleConfig, delimitedTextReadingConfig } } as DataViewConfig;
        processRequest.mockResolvedValueOnce([['Name']]).mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(dataViewConfig, false, vi.fn());

        expect(processRequest.mock.calls.find(([actionName]) => actionName === 'loadObjectRecords')?.[2]).toMatchObject({ sourceOptions: { delimitedTextReadingConfig } });
    });

    it('says records are loading for as long as a load runs, so Save and Discard can wait for it', async () => {
        const loadResult = Promise.withResolvers<unknown>();
        processRequest.mockReturnValueOnce(loadResult.promise);

        const loading = loadDataViewRecords({ ...DATA_VIEW, id: 'dataView20' }, false, vi.fn());
        await vi.waitFor(() => {
            expect(processRequest).toHaveBeenCalled();
        });
        expect(dataViewRecordsAreLoading.value).toBe(true);
        loadResult.resolve({ columnsHaveChanged: false, invalidValueCounts: [], recordCount: 1 });
        await loading;

        expect(dataViewRecordsAreLoading.value).toBe(false);
    });

    it('forgets a load whose table the store no longer has, so the data view asks to be loaded again', async () => {
        const goneDataView = { ...DATA_VIEW, id: 'dataView21' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [], recordCount: 1 });
        await loadDataViewRecords(goneDataView, false, vi.fn());
        expect(isDataViewLoaded(goneDataView, false)).toBe(true);

        forgetDataViewLoad(goneDataView, false);

        expect(isDataViewLoaded(goneDataView, false)).toBe(false);
        expect(resolveDataViewTablePath(goneDataView, false)).toBeUndefined();
    });

    it('does not count a data view as loaded when a chosen type changes after its load', async () => {
        const typedDataView = { ...DATA_VIEW, id: 'dataView3' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        await loadDataViewRecords(typedDataView, false, vi.fn());

        const columnChoiceConfigs = {
            0: { dataSubtypeId: undefined, dataTypeId: 'numeric', dateOrderId: undefined, decimalSeparatorId: undefined, isIgnored: undefined, nullWordsAreEmpty: undefined }
        } as const;
        expect(isDataViewLoaded({ ...typedDataView, columnChoiceConfigs }, false)).toBe(false);
    });

    it('keeps the earlier load when the columns have moved', async () => {
        const movedDataView = { ...DATA_VIEW, id: 'dataView4' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: true, invalidValueCounts: [], recordCount: 0 });

        await expect(loadDataViewRecords(movedDataView, false, vi.fn())).resolves.toMatchObject({ columnsHaveChanged: true });
        expect(isDataViewLoaded(movedDataView, false)).toBe(false);
    });

    it('does not count a data view as loaded when its load fails, and drops the table the load went into', async () => {
        const failedDataView = { ...DATA_VIEW, id: 'dataView2' }; // The loaded record is kept for the session, so another id starts clean.
        processRequest.mockRejectedValueOnce(new Error('Source failed.'));

        await expect(loadDataViewRecords(failedDataView, false, vi.fn())).rejects.toThrow('Source failed.');
        const loadPath = (processRequest.mock.calls[0]?.[2] as { path: string }).path;
        expect(isDataViewLoaded(failedDataView, false)).toBe(false);
        expect(resolveDataViewTablePath(failedDataView, false)).toBeUndefined(); // No load, so no table to read.
        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: loadPath });
        expect(processRequest).not.toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: 'dataView2' });
    });

    it('loads each time into a new table, and drops the earlier table once the load succeeds', async () => {
        const reloadedDataView = { ...DATA_VIEW, id: 'dataView13' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        await loadDataViewRecords(reloadedDataView, false, vi.fn());
        const firstTablePath = resolveDataViewTablePath(reloadedDataView, false);
        processRequest.mockClear();
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(reloadedDataView, false, vi.fn());

        const secondTablePath = resolveDataViewTablePath(reloadedDataView, false);
        expect(firstTablePath).toMatch(/^dataView13-/u);
        expect(secondTablePath).not.toBe(firstTablePath);
        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ path: secondTablePath });
        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: firstTablePath });
        expect(processRequest).not.toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: secondTablePath });
    });

    it('sends only the columns that were not ignored, with their types and labels, for every query', () => {
        const columns = [
            { dataSubtypeId: undefined, dataTypeId: 'string', label: { en: 'Name' }, validValueCount: 3 },
            { dataSubtypeId: 'integer', dataTypeId: 'numeric', label: { en: 'Skipped' } },
            { dataSubtypeId: 'integer', dataTypeId: 'numeric', label: { en: 'Count' } }
        ];
        const columnChoiceConfigs = { 1: { isIgnored: true } };
        const ignoringDataView = { ...DATA_VIEW, columnChoiceConfigs, contentAuditConfig: { asAt: 5, columns, isComplete: true } } as unknown as DataViewConfig;

        expect(constructStoredColumnConfigs(ignoringDataView)).toStrictEqual([
            { dataSubtypeId: undefined, dataTypeId: 'string', label: { en: 'Name' } },
            { dataSubtypeId: 'integer', dataTypeId: 'numeric', label: { en: 'Count' } }
        ]);
    });

    it('loads a working copy into its own table, leaving the saved data view unloaded', async () => {
        const editedDataView = { ...DATA_VIEW, id: 'dataView5' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(editedDataView, true, vi.fn());

        const tablePath = resolveDataViewTablePath(editedDataView, true);
        expect(tablePath).toMatch(/^dataView5-/u);
        expect(processRequest.mock.calls[0]?.[2]).toMatchObject({ path: tablePath });
        expect(isDataViewLoaded(editedDataView, true)).toBe(true);
        expect(isDataViewLoaded(editedDataView, false)).toBe(false);
        expect(resolveDataViewTablePath(editedDataView, false)).toBeUndefined(); // The saved data view has no load of its own.
    });

    it('makes the draft’s table the saved one on Save, and drops the old table when the store next opens', async () => {
        const editedDataView = { ...DATA_VIEW, id: 'dataView6' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        await loadDataViewRecords(editedDataView, true, vi.fn());
        const tablePath = resolveDataViewTablePath(editedDataView, true);

        promoteDraftLoad(editedDataView);

        expect(resolveDataViewTablePath(editedDataView, false)).toBe(tablePath);
        expect(isDataViewLoaded(editedDataView, false)).toBe(true);
        expect(isDataViewLoaded(editedDataView, true)).toBe(false);

        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });
        processRequest.mockResolvedValue(undefined);
        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID);
        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: 'dataView6' });
    });

    it('keeps the timing of a data view’s last load, but not of one whose columns had moved', async () => {
        const timedDataView = { ...DATA_VIEW, id: 'dataView30' };
        const timing = {
            connectorStartDuration: 1,
            conversionDuration: 2,
            duration: 10,
            parseDuration: 3,
            retrieveDuration: 5,
            sourceStartDuration: 1,
            sourceWaitDuration: 1,
            storeDuration: 3
        };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: true, invalidValueCounts: [], recordCount: 0 });

        await loadDataViewRecords(timedDataView, true, vi.fn());
        expect(findDataViewLoadTiming(timedDataView, true)).toBeUndefined();

        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidFieldLengthCount: 2, invalidValueCounts: [0], recordCount: 9, timing });
        await loadDataViewRecords(timedDataView, true, vi.fn());
        const keptTiming = findDataViewLoadTiming(timedDataView, true);
        expect(keptTiming).toMatchObject({ ...timing, invalidFieldLengthCount: 2 });
        expect(keptTiming?.totalDuration).toBeGreaterThanOrEqual(0); // The whole load as the user waits for it, measured here.
        expect(keptTiming?.workerStartDuration).toBeGreaterThanOrEqual(0); // Starting the engine's worker, measured here too.
        expect(keptTiming?.tableDropDuration).toBeGreaterThanOrEqual(0); // Dropping the replaced table, measured here too.
        expect(keptTiming?.recordCount).toBe(9);
        expect(keptTiming?.loadedAt).toBeGreaterThan(0);
        expect(findDataViewLoadTiming(timedDataView, false)).toBeUndefined(); // The saved data view has no load of its own.

        promoteDraftLoad(timedDataView);
        expect(findDataViewLoadTiming(timedDataView, false)).toStrictEqual(keptTiming); // Save takes the timing with the load.
        expect(findDataViewLoadTiming(timedDataView, true)).toBeUndefined();
    });

    it('splits a load’s time into parts that add up to its total, starting with the engine, its connectors and the source getting ready', () => {
        const timing = {
            connectorStartDuration: 100,
            conversionDuration: 2000,
            duration: 11_500,
            invalidFieldLengthCount: 0,
            issueCount: 0,
            issues: [],
            loadedAt: 0,
            parseDuration: 2500,
            recordCount: 0,
            replacementCharacterCount: 0,
            retrieveDuration: 4000,
            sourceStartDuration: 200,
            sourceWaitDuration: 1000,
            storeDuration: 6000,
            tableDropDuration: 500,
            totalDuration: 13_000,
            workerStartDuration: 200
        };

        const parts = constructLoadTimingParts(timing);

        expect(parts).toEqual({ converting: 2000, other: 500, parsing: 2500, reading: 4000, starting: 500, storing: 6500, total: 13_000, waiting: 1000 }); // Dropping the replaced table is storing.
        expect(parts.starting + (parts.waiting ?? 0) + (parts.parsing ?? 0) + parts.converting + parts.storing + parts.other).toBe(parts.total);
        // A database has no parser, waits for no bytes and does not time getting ready, so only the engine's start is starting.
        expect(constructLoadTimingParts({ ...timing, parseDuration: undefined, sourceStartDuration: undefined, sourceWaitDuration: undefined })).toMatchObject({
            other: 4200,
            parsing: undefined,
            starting: 300,
            waiting: undefined
        });
    });

    it('keeps each load’s counts of values that did not fit, moves them with the draft on Save, and forgets them on Discard', async () => {
        const editedDataView = { ...DATA_VIEW, id: 'dataView20' };
        processRequest.mockResolvedValue({ columnsHaveChanged: false, invalidValueCounts: [3], recordCount: 9 });

        expect(findDataViewInvalidValueCounts(editedDataView, true)).toBeUndefined();
        await loadDataViewRecords(editedDataView, true, vi.fn());
        expect(findDataViewInvalidValueCounts(editedDataView, true)).toEqual([3]);

        promoteDraftLoad(editedDataView);
        expect(findDataViewInvalidValueCounts(editedDataView, false)).toEqual([3]);
        expect(findDataViewInvalidValueCounts(editedDataView, true)).toBeUndefined();

        await loadDataViewRecords(editedDataView, true, vi.fn());
        forgetDraftLoad(editedDataView.id);
        expect(findDataViewInvalidValueCounts(editedDataView, true)).toBeUndefined();
        expect(findDataViewInvalidValueCounts(editedDataView, false)).toEqual([3]);
    });

    it('drops only the draft’s table on Discard', async () => {
        const editedDataView = { ...DATA_VIEW, id: 'dataView7' };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        await loadDataViewRecords(editedDataView, true, vi.fn());
        const tablePath = resolveDataViewTablePath(editedDataView, true);

        forgetDraftLoad('dataView7');

        expect(resolveDataViewTablePath(editedDataView, false)).toBeUndefined(); // The saved data view has no load of its own.
        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });
        processRequest.mockResolvedValue(undefined);
        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID);
        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: tablePath });
        expect(processRequest).not.toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: 'dataView7' });
    });

    it('drops the table of a draft lost to a reload or crash, but keeps the open draft’s', async () => {
        const abandonedDataView = { ...DATA_VIEW, id: 'dataView10' };
        const openDataView = { ...DATA_VIEW, id: 'dataView11' };
        processRequest.mockResolvedValue({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });
        await loadDataViewRecords(abandonedDataView, true, vi.fn());
        await loadDataViewRecords(openDataView, true, vi.fn());
        const abandonedTablePath = resolveDataViewTablePath(abandonedDataView, true);
        const openTablePath = resolveDataViewTablePath(openDataView, true);

        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });
        processRequest.mockResolvedValue(undefined);
        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID, 'dataView11');

        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: abandonedTablePath });
        expect(processRequest).not.toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: openTablePath });
        expect(isDataViewLoaded(openDataView, true)).toBe(true);
    });

    it('drops a deleted data view’s table when the store next opens', async () => {
        forgetDataViewLoads('dataView8');

        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });
        processRequest.mockResolvedValue(undefined);
        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID);

        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: 'dataView8' });
    });

    it('loads into the store the data view chose, and drops its table in the default store on Save', async () => {
        const chosenStoreDataView = { ...DATA_VIEW, id: 'dataView12', storeConnectorId: DUCKDB_STORE_CONNECTOR_ID };
        processRequest.mockResolvedValueOnce({ columnsHaveChanged: false, invalidValueCounts: [0], recordCount: 1 });

        await loadDataViewRecords(chosenStoreDataView, true, vi.fn());

        expect(processRequest.mock.calls[0]?.[1]).toEqual({ id: DUCKDB_STORE_CONNECTOR_ID });
        expect(isDataViewLoaded(chosenStoreDataView, true)).toBe(true);
        expect(isDataViewLoaded({ ...chosenStoreDataView, storeConnectorId: undefined }, true)).toBe(false);

        promoteDraftLoad(chosenStoreDataView);
        processRequest.mockResolvedValueOnce({ storeStateId: 'ready' });
        processRequest.mockResolvedValue(undefined);
        await openDataViewStore(INVESTIGATE_STORE_CONNECTOR_ID);

        expect(processRequest).toHaveBeenCalledWith('dropObject', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { path: 'dataView12' });
        expect(isDataViewLoaded(chosenStoreDataView, false)).toBe(true);
    });

    it('counts a column’s valid values in full, listing the least frequent apart from the most frequent', async () => {
        const mostFrequent = Array.from({ length: 10 }, (_, index) => [`v${String(index)}`, 100 - index]);
        processRequest
            .mockResolvedValueOnce({ records: mostFrequent, totalCount: 12 })
            .mockResolvedValueOnce({
                records: [
                    [new Date('2026-01-02T00:00:00.000Z'), 1],
                    ['v9', 91]
                ],
                totalCount: 12
            })
            .mockResolvedValueOnce({ records: [[1]], totalCount: 1234 });

        const valueCounts = await queryDataViewColumnValueCounts(INVESTIGATE_STORE_CONNECTOR_ID, 'dataView1', STORED_COLUMN_CONFIGS, 2);

        expect(valueCounts.validDistinctValueCount).toBe(12);
        expect(valueCounts.validValueCount).toBe(1234);
        expect(Object.keys(valueCounts.validFrequentValues ?? {})).toHaveLength(10);
        expect(valueCounts.validLeastFrequentValues).toStrictEqual({ '2026-01-02T00:00:00.000Z': 1 }); // 'v9' is already among the most frequent.
        const notEmptyFilter = [{ columnIndex: 2, operatorId: 'isNotEmpty', value: null }];
        expect(processRequest.mock.calls.map((call) => call[2])).toStrictEqual([
            {
                aggregates: [{ columnIndex: undefined, functionId: 'count' }],
                columnConfigs: STORED_COLUMN_CONFIGS,
                filters: notEmptyFilter,
                groupColumnIndexes: [2],
                limit: 10,
                offset: 0,
                path: 'dataView1',
                sorts: [
                    { columnIndex: 1, directionId: 'descending' },
                    { columnIndex: 0, directionId: 'ascending' }
                ]
            },
            {
                aggregates: [{ columnIndex: undefined, functionId: 'count' }],
                columnConfigs: STORED_COLUMN_CONFIGS,
                filters: notEmptyFilter,
                groupColumnIndexes: [2],
                limit: 2, // Only two values are not among the most frequent.
                offset: 0,
                path: 'dataView1',
                sorts: [
                    { columnIndex: 1, directionId: 'ascending' },
                    { columnIndex: 0, directionId: 'ascending' }
                ]
            },
            { aggregates: [], columnConfigs: STORED_COLUMN_CONFIGS, filters: notEmptyFilter, groupColumnIndexes: [], limit: 1, offset: 0, path: 'dataView1', sorts: [] }
        ]);
    });

    it('queries a page of the data view by its table, with the columns it was loaded with', async () => {
        processRequest.mockResolvedValueOnce({ records: [], totalCount: 0 });
        const query = { aggregates: [], filters: [], groupColumnIndexes: [], limit: 50, offset: 100, sorts: [] };

        await queryDataViewRecords(INVESTIGATE_STORE_CONNECTOR_ID, 'dataView1', STORED_COLUMN_CONFIGS, query);

        expect(processRequest).toHaveBeenCalledWith('queryRecords', { id: INVESTIGATE_STORE_CONNECTOR_ID }, { ...query, columnConfigs: STORED_COLUMN_CONFIGS, path: 'dataView1' });
    });
});
