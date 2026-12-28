// ── External Dependencies & Registrations
import { VueQueryPlugin } from '@tanstack/vue-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── DPUse Framework
import type { DataViewConfig } from '@dpuse/dpuse-shared';
import { DEFAULT_DELIMITED_TEXT_READING_CONFIG } from '@dpuse/dpuse-shared';

// ── Local Framework
import { establishEngineWorker } from '@/services/engine';
import { findConnectionLocalisedConfig } from '@/state/configs';
import { queryClient } from '@/services/queryClient';
import { sessionIsAuthenticated } from '@/state/session';
import { settle } from '~/tests/support/settle';
import {
    abortDataViewContentAudit,
    auditDataViewContent,
    cancelDataViewRetrieval,
    constructDataViewsViewRoute,
    constructNewDataViewConfig,
    isDataViewUntitled,
    listItemStructureEntries,
    NEW_DATA_VIEW_ID,
    resolveDataViewIdParameter,
    useCurrentDataView,
    useDataView,
    useDataViews,
    useDeleteDataView,
    useUpdateDataView
} from '@/features/studio/dataViews/_state/dataViews';
import { changeDataView, draftDataViewConfig } from '@/features/studio/dataViews/_state/dataViewDraft';
import {
    constructWorkspaceStoreListKey,
    constructWorkspaceStoreRecordKey,
    getWorkspaceStoreRecord,
    removeWorkspaceStoreRecord,
    retrieveWorkspaceStoreRecords,
    upsertWorkspaceStoreRecord
} from '@/services/workspaceStore';

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// The workspace store has its own tests, so its reads and writes are replaced here. Its query keys stay real, so the
// cache entries asserted on are the ones the app uses.
vi.mock('@/services/workspaceStore', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/services/workspaceStore')>()),
    getWorkspaceStoreRecord: vi.fn(),
    removeWorkspaceStoreRecord: vi.fn(() => Promise.resolve(GUEST_WORKSPACE_STORE_ID)),
    retrieveWorkspaceStoreRecords: vi.fn(),
    upsertWorkspaceStoreRecord: vi.fn(() => Promise.resolve(GUEST_WORKSPACE_STORE_ID))
}));

// The audit goes through the engine worker too. The connection is looked up by id, so only that lookup is replaced.
vi.mock('@/services/engine', () => ({ establishEngineWorker: vi.fn() }));
vi.mock('@/state/configs', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/configs')>()),
    findConnectionLocalisedConfig: vi.fn()
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DELIMITED_TEXT_READING_CONFIG = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, commentCharacter: '#', skippedLineCount: 2 }; // Settings the user chose, which an audit reads with.
const GUEST_WORKSPACE_STORE_ID = 'dpuseWorkspaceStore'; // The store in use while signed out, which every test is.
const LIST_KEY = constructWorkspaceStoreListKey('dataViews');
const PREVIOUS_WORKSPACE_STORE_ID = 'dpuseWorkspaceStore-previous'; // Stands for the store of a user who signed out while a change was under way.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const wrappers: VueWrapper[] = []; // Unmounted after each test, so no query from one test keeps filling the cache.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('data views', () => {
    beforeEach(() => {
        sessionIsAuthenticated.value = false;
        vi.mocked(retrieveWorkspaceStoreRecords).mockResolvedValue([buildDataView('a', 'Sales'), buildDataView('b', 'Stock')]);
    });

    afterEach(() => {
        for (const wrapper of wrappers.splice(0)) wrapper.unmount();
        queryClient.clear();
        sessionIsAuthenticated.value = undefined;
        vi.clearAllMocks();
    });

    describe('isDataViewUntitled', () => {
        it('tells a data view that still has the name it was added with, in any language, from one the user has named', () => {
            const { label } = constructNewDataViewConfig('connection');

            expect(isDataViewUntitled(label.en ?? '')).toBe(true);
            expect(isDataViewUntitled(label.es ?? '')).toBe(true);
            expect(isDataViewUntitled('Sales')).toBe(false);
        });
    });

    describe('useDataViews', () => {
        it('reads the list, adding the icon to each', async () => {
            const { data } = await runInComponent(() => useDataViews());

            expect(data.value?.map((config) => config.id)).toStrictEqual(['a', 'b']);
            expect(data.value?.every((config) => config.icon != null)).toBe(true);
        });

        it('names the failure in the user’s terms when the store cannot be read', async () => {
            vi.mocked(retrieveWorkspaceStoreRecords).mockRejectedValueOnce(new Error('Worker gone.'));
            const { error } = await runInComponent(() => useDataViews());

            expect(error.value?.message).toBe('Failed to retrieve data views.');
        });

        it('aborts a read that is cancelled, leaving the list not loaded rather than failed', async () => {
            const signals: (AbortSignal | undefined)[] = [];
            // A read that settles only when aborted, standing for a slow store.
            vi.mocked(retrieveWorkspaceStoreRecords).mockImplementationOnce(async (_nodeId, signal) => {
                signals.push(signal);
                return new Promise<never>((_resolve, reject) => {
                    signal?.addEventListener('abort', () => {
                        reject(signal.reason as Error);
                    });
                });
            });
            const { data, error } = await runInComponent(() => useDataViews());

            await cancelDataViewRetrieval();

            expect(signals[0]?.aborted).toBe(true);
            expect(data.value).toBeUndefined();
            expect(error.value).toBeNull();
        });
    });

    describe('useDataView', () => {
        it('starts from the list’s copy rather than reading the store again', async () => {
            await runInComponent(() => useDataViews());
            const { data } = await runInComponent(() => useDataView('b'));

            expect(data.value?.id).toBe('b');
            expect(getWorkspaceStoreRecord).not.toHaveBeenCalled();
        });
    });

    describe('mutations', () => {
        it('saves a new data view with its connection and adds it to a loaded list', async () => {
            await runInComponent(() => useDataViews());
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());

            const created = await mutateAsync(constructNewDataViewConfig('connection-1'));

            expect(upsertWorkspaceStoreRecord).toHaveBeenCalledOnce();
            expect(created.connectionId).toBe('connection-1');
            expect(created.label).toStrictEqual({ en: 'Untitled Data View', es: 'Vista de datos sin título' });
            expect(cachedList()?.map((config) => config.id)).toStrictEqual(['a', 'b', created.id]);
        });

        it('stores a sample without the records its text can give again, and keeps the records of a sample with no text', async () => {
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());
            const textSample = { issues: [], parsedRecords: [['a']], size: 2, text: 'a\n' };
            const tableSample = { issues: [], parsedRecords: [['a']], size: undefined, text: undefined };

            const savedDataViewConfig = await mutateAsync({ ...buildDataView('a', 'Sales'), sampleConfig: textSample });
            await mutateAsync({ ...buildDataView('b', 'Stock'), sampleConfig: tableSample });

            expect(vi.mocked(upsertWorkspaceStoreRecord).mock.calls[0]?.[1]).toMatchObject({ sampleConfig: { issues: [], size: 2, text: 'a\n' } });
            expect(vi.mocked(upsertWorkspaceStoreRecord).mock.calls[0]?.[1].sampleConfig).not.toHaveProperty('parsedRecords');
            expect(savedDataViewConfig.sampleConfig).not.toHaveProperty('parsedRecords'); // The app holds what was stored.
            expect(vi.mocked(upsertWorkspaceStoreRecord).mock.calls[1]?.[1]).toMatchObject({ sampleConfig: { parsedRecords: [['a']] } });
        });

        it('stores the data view without its icon, which is added on reading', async () => {
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());

            await mutateAsync({ ...buildDataView('a', 'Sales'), icon: '<svg />' });

            expect(vi.mocked(upsertWorkspaceStoreRecord).mock.calls[0]?.[1]).toMatchObject({ icon: null, iconDark: null });
        });

        it('leaves a list that has not loaded alone, so loading it later picks the change up', async () => {
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());

            const created = await mutateAsync(constructNewDataViewConfig('connection-1'));

            expect(cachedList()).toBeUndefined();
            expect(queryClient.getQueryData(constructWorkspaceStoreRecordKey('dataViews', created.id))).toStrictEqual(created);
        });

        it('replaces an updated data view in place in the list', async () => {
            await runInComponent(() => useDataViews());
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());

            await mutateAsync(buildDataView('a', 'Sales by region'));

            expect(cachedList()?.map((config) => config.label)).toStrictEqual([{ en: 'Sales by region' }, { en: 'Stock' }]);
        });

        it('removes a deleted data view from the list and drops its own entry', async () => {
            await runInComponent(() => useDataViews());
            await runInComponent(() => useDataView('a'));
            const { mutateAsync } = await runInComponent(() => useDeleteDataView());

            await mutateAsync('a');

            expect(removeWorkspaceStoreRecord).toHaveBeenCalledWith('dataViews', 'a');
            expect(cachedList()?.map((config) => config.id)).toStrictEqual(['b']);
            expect(queryClient.getQueryData(constructWorkspaceStoreRecordKey('dataViews', 'a'))).toBeUndefined();
        });

        it('keeps a save that finishes after signing in or out out of the next user’s list', async () => {
            await runInComponent(() => useDataViews());
            const { mutateAsync } = await runInComponent(() => useUpdateDataView());
            vi.mocked(upsertWorkspaceStoreRecord).mockResolvedValueOnce(PREVIOUS_WORKSPACE_STORE_ID);

            await mutateAsync(buildDataView('a', 'Sales by region'));

            expect(cachedList()?.map((config) => config.label)).toStrictEqual([{ en: 'Sales' }, { en: 'Stock' }]);
        });

        it('keeps a delete that finishes after signing in or out out of the next user’s list', async () => {
            await runInComponent(() => useDataViews());
            const { mutateAsync } = await runInComponent(() => useDeleteDataView());
            vi.mocked(removeWorkspaceStoreRecord).mockResolvedValueOnce(PREVIOUS_WORKSPACE_STORE_ID);

            await mutateAsync('a');

            expect(cachedList()?.map((config) => config.id)).toStrictEqual(['a', 'b']);
        });
    });

    describe('useCurrentDataView', () => {
        afterEach(() => {
            draftDataViewConfig.value = undefined;
        });

        it('shows the saved data view while there is no draft', async () => {
            await runInComponent(() => useDataViews());
            const { data, draftIsCurrent } = await runInComponent(() => useCurrentDataView('a'));

            expect(data.value?.label).toStrictEqual({ en: 'Sales' });
            expect(draftIsCurrent.value).toBe(false);
        });

        it('shows the draft over the saved data view, and stores nothing', async () => {
            await runInComponent(() => useDataViews());
            const { data, draftIsCurrent, savedData } = await runInComponent(() => useCurrentDataView('a'));

            changeDataView({ ...buildDataView('a', 'Sales'), connectionId: 'two' });

            expect(data.value?.connectionId).toBe('two');
            expect(draftIsCurrent.value).toBe(true);
            expect(savedData.value?.connectionId).not.toBe('two');
            expect(upsertWorkspaceStoreRecord).not.toHaveBeenCalled();
        });

        it('leaves another data view alone', async () => {
            await runInComponent(() => useDataViews());
            const { data } = await runInComponent(() => useCurrentDataView('b'));

            changeDataView({ ...buildDataView('a', 'Sales'), connectionId: 'two' });

            expect(data.value?.id).toBe('b');
        });

        it('gives a data view being added its draft, and stores nothing', async () => {
            const { data } = await runInComponent(() => useCurrentDataView(NEW_DATA_VIEW_ID));
            const draft = constructNewDataViewConfig('connection-1');

            changeDataView(draft);

            expect(data.value).toBe(draft);
            expect(upsertWorkspaceStoreRecord).not.toHaveBeenCalled();
        });
    });

    describe('auditDataViewContent', () => {
        it('audits the item the way its sample was read, not as detected, passing on progress', async () => {
            const connectionConfig = { connectorConfig: { itemTypeId: 'file' }, id: 'connection-a' };
            const auditResult = { contentAuditConfig: { recordCount: 2 }, hasHeaders: false };
            const processRequest = vi.fn((_id: string, _config: unknown, _options: unknown, callback: (callbackData: unknown) => void) => {
                callback({ typeId: 'progress', properties: { byteCount: 90, recordCount: 2 } });
                return Promise.resolve(auditResult);
            });
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(connectionConfig as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const dataViewConfig = {
                ...buildDataView('a', 'Sales'),
                connectionId: 'connection-a',
                connectionNodeConfig: { extension: 'csv', folderPath: '/reports', name: 'sales' },
                readingConfig: { dataFormatId: 'dtv', encodingId: 'windows-1252', hasHeaders: false, parserId: 'dpuse-tool-rust-core-csv-reader', valueDelimiterId: ',' },
                sampleConfig: {
                    dataFormatId: 'dtv',
                    decodedEncodingId: 'utf-8',
                    delimitedTextReadingConfig: DELIMITED_TEXT_READING_CONFIG,
                    hasHeaders: true,
                    parserId: 'dpuse-tool-adaltas-csv-reader',
                    valueDelimiterId: ';'
                }
            } as DataViewConfig; // The sample was read with the user's choices, so it differs from what was detected.
            const onProgress = vi.fn();

            expect(await auditDataViewContent(dataViewConfig, 2048, onProgress)).toBe(auditResult);
            expect(processRequest).toHaveBeenCalledWith(
                'auditObjectContent',
                connectionConfig,
                {
                    byteLimit: 2048,
                    chunkSize: undefined,
                    dataFormatId: 'dtv',
                    delimitedTextReadingConfig: DELIMITED_TEXT_READING_CONFIG,
                    encodingId: 'utf-8',
                    hasHeaders: true,
                    parserId: 'dpuse-tool-adaltas-csv-reader',
                    path: '/reports/sales.csv',
                    valueDelimiterId: ';'
                },
                expect.any(Function)
            );
            expect(onProgress).toHaveBeenCalledWith(2, 90, undefined);
        });

        it("passes on the item's total record count when a store gives one", async () => {
            const processRequest = vi.fn((_id: string, _config: unknown, _options: unknown, callback: (callbackData: unknown) => void) => {
                callback({ typeId: 'progress', properties: { byteCount: 0, recordCount: 2, totalRecordCount: 8 } });
                return Promise.resolve({ contentAuditConfig: { recordCount: 2 } });
            });
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ connectorConfig: { itemTypeId: 'table' }, id: 'connection-a' } as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const dataViewConfig = {
                ...buildDataView('a', 'Sales'),
                connectionId: 'connection-a',
                connectionNodeConfig: { folderPath: '/default', name: 'sales' },
                sampleConfig: { dataFormatId: 'unknown', hasHeaders: false }
            } as DataViewConfig;
            const onProgress = vi.fn();

            await auditDataViewContent(dataViewConfig, undefined, onProgress);

            expect(onProgress).toHaveBeenCalledWith(2, 0, 8);
        });

        it('asks the audit to check again for a header only when none was found and none was chosen', async () => {
            const processRequest = vi.fn(() => Promise.resolve({ contentAuditConfig: { recordCount: 2 } }));
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ connectorConfig: { itemTypeId: 'file' }, id: 'connection-a' } as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const constructDataView = (hasHeaders: boolean): DataViewConfig =>
                ({
                    ...buildDataView('a', 'Sales'),
                    connectionId: 'connection-a',
                    connectionNodeConfig: { extension: 'csv', folderPath: '/reports', name: 'sales' },
                    readingConfig: { dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders, parserId: undefined, valueDelimiterId: ',' },
                    sampleConfig: { dataFormatId: 'dtv', decodedEncodingId: 'utf-8', hasHeaders, parserId: undefined, valueDelimiterId: ',' }
                }) as DataViewConfig;
            const findSentHasHeaders = (): unknown => (processRequest.mock.lastCall as unknown as [string, unknown, { hasHeaders: unknown }])[2].hasHeaders;

            await auditDataViewContent(constructDataView(false), undefined, vi.fn(), false);
            expect(findSentHasHeaders()).toBeUndefined();
            await auditDataViewContent(constructDataView(false), undefined, vi.fn(), true);
            expect(findSentHasHeaders()).toBe(false);
            await auditDataViewContent(constructDataView(true), undefined, vi.fn(), false);
            expect(findSentHasHeaders()).toBe(true);
        });
    });

    // A JSON file is read from the part chosen as its table, and is not delimited text, so it has no value delimiter.
    describe('auditDataViewContent for a nested file', () => {
        it('audits the part its sample was read from, with no value delimiter', async () => {
            const processRequest = vi.fn(() => Promise.resolve({ contentAuditConfig: { recordCount: 2 } }));
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ connectorConfig: { itemTypeId: 'file' }, id: 'connection-a' } as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const dataViewConfig = {
                ...buildDataView('a', 'Orders'),
                connectionId: 'connection-a',
                connectionNodeConfig: { extension: 'json', folderPath: '/reports', name: 'orders' },
                sampleConfig: { dataFormatId: 'json', decodedEncodingId: 'utf-8', hasHeaders: true, structurePath: ['orders'], valueDelimiterId: undefined }
            } as DataViewConfig;

            await auditDataViewContent(dataViewConfig, undefined, vi.fn());

            expect((processRequest.mock.lastCall as unknown as [string, unknown, object])[2]).toMatchObject({
                dataFormatId: 'json',
                structurePath: ['orders'],
                valueDelimiterId: undefined
            });
        });
    });

    describe('listItemStructureEntries', () => {
        it('asks the engine for one page of a part of the item', async () => {
            const connectionConfig = { id: 'connection-a' };
            const listResult = { entries: [], issues: [], nextLocator: undefined };
            const processRequest = vi.fn(() => Promise.resolve(listResult));
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(connectionConfig as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const options = {
                dataFormatId: 'json' as const,
                entryCount: 100,
                locator: { endOffset: 90, startOffset: 10, state: undefined },
                maxValueLength: 200,
                parserId: undefined,
                path: '/reports/orders.json',
                structurePath: ['orders']
            };

            expect(await listItemStructureEntries('connection-a', options)).toBe(listResult);
            expect(processRequest).toHaveBeenCalledWith('listObjectStructureEntries', connectionConfig, options);
        });

        it('fails for a connection that no longer exists', async () => {
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(undefined);

            await expect(
                listItemStructureEntries('connection-gone', {
                    dataFormatId: 'json',
                    entryCount: 100,
                    locator: { endOffset: undefined, startOffset: 0, state: undefined },
                    maxValueLength: undefined,
                    parserId: undefined,
                    path: '/orders.json',
                    structurePath: []
                })
            ).rejects.toThrow('No connection for this data view.');
        });
    });

    describe('auditDataViewContent for a table', () => {
        it('sends no encoding or value delimiter, because only a file has them', async () => {
            const processRequest = vi.fn(() => Promise.resolve({ contentAuditConfig: { recordCount: 2 } }));
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ connectorConfig: { itemTypeId: 'table' }, id: 'connection-a' } as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);
            const dataViewConfig = {
                ...buildDataView('a', 'People'),
                connectionId: 'connection-a',
                connectionNodeConfig: { extension: undefined, folderPath: '/database', name: 'people' },
                sampleConfig: { dataFormatId: 'unknown', hasHeaders: false }
            } as DataViewConfig;

            await auditDataViewContent(dataViewConfig, undefined, vi.fn());

            expect((processRequest.mock.lastCall as unknown as [string, unknown, object])[2]).toMatchObject({ encodingId: undefined, valueDelimiterId: undefined });
        });
    });

    describe('abortDataViewContentAudit', () => {
        it('asks the engine to stop the audit its request id names', async () => {
            const connectionConfig = { id: 'connection-a' };
            const processRequest = vi.fn(() => Promise.resolve());
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(connectionConfig as never);
            vi.mocked(establishEngineWorker).mockResolvedValue({ processRequest } as never);

            await abortDataViewContentAudit('connection-a', 'request-1');

            expect(processRequest).toHaveBeenCalledWith('abort', connectionConfig, { requestId: 'request-1' });
        });

        it('does nothing for a connection that no longer exists', async () => {
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(undefined);

            await abortDataViewContentAudit('connection-gone', 'request-1');

            expect(establishEngineWorker).not.toHaveBeenCalled();
        });
    });

    describe('resolveDataViewIdParameter', () => {
        it('reads a data view id from the URL', () => {
            expect(resolveDataViewIdParameter('a')).toBe('a');
        });

        it('has no id for a data view being added, or for a missing parameter', () => {
            expect(resolveDataViewIdParameter(NEW_DATA_VIEW_ID)).toBeUndefined();
            expect(resolveDataViewIdParameter(undefined)).toBeUndefined();
        });
    });

    describe('constructDataViewsViewRoute', () => {
        const QUERY = { studio: '1' };
        const SALES = { id: 'a', connectionId: 'work' };

        it('selects a data view in the list by its id alone', () => {
            expect(constructDataViewsViewRoute('list', QUERY, { dataView: SALES })).toStrictEqual({ name: 'dataViewList', params: { dataViewId: 'a' }, query: QUERY });
        });

        it('selects a data view in the diagram under its connector and connection', () => {
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue({ connectorConfig: { id: 'dropbox' } } as ReturnType<typeof findConnectionLocalisedConfig>);

            expect(constructDataViewsViewRoute('diagram', QUERY, { dataView: SALES })).toStrictEqual({
                name: 'dataViewDiagram',
                params: { connectorId: 'dropbox', connectionId: 'work', dataViewId: 'a' },
                query: QUERY
            });
        });

        it('selects a data view whose connection has gone in the list, because the diagram cannot show it', () => {
            vi.mocked(findConnectionLocalisedConfig).mockReturnValue(undefined);

            expect(constructDataViewsViewRoute('diagram', QUERY, { dataView: SALES })).toStrictEqual({ name: 'dataViewList', params: { dataViewId: 'a' }, query: QUERY });
        });

        // The router warns when an optional part of the path is removed with undefined, so a part with no value is null.
        it('opens the list with no data view selected, as null', () => {
            expect(constructDataViewsViewRoute('list', QUERY)).toStrictEqual({ name: 'dataViewList', params: { dataViewId: null }, query: QUERY });
        });

        it('opens the diagram at the level given, and leaves out, as null, a connection given without its connector', () => {
            expect(constructDataViewsViewRoute('diagram', QUERY, { focus: { connectorId: 'dropbox', connectionId: 'work' } })).toStrictEqual({
                name: 'dataViewDiagram',
                params: { connectorId: 'dropbox', connectionId: 'work' },
                query: QUERY
            });
            expect(constructDataViewsViewRoute('diagram', QUERY, { focus: { connectionId: 'work' } })).toStrictEqual({
                name: 'dataViewDiagram',
                params: { connectorId: null, connectionId: null },
                query: QUERY
            });
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildDataView(id: string, label: string): DataViewConfig {
    return { id, label: { en: label }, icon: null, iconDark: null, typeId: 'dataView' } as DataViewConfig;
}

function renderNothing(): ReturnType<typeof h> {
    return h('div');
}

function cachedList(): DataViewConfig[] | undefined {
    return queryClient.getQueryData<DataViewConfig[]>(LIST_KEY);
}

// The hooks need a component to live in, with the app's query client installed as 'main.ts' installs it.
async function runInComponent<T>(useHooks: () => T): Promise<T> {
    let hooks: T | undefined;
    const wrapper = mount(
        defineComponent({
            setup() {
                hooks = useHooks();
                return renderNothing;
            }
        }),
        { global: { plugins: [[VueQueryPlugin, { queryClient }]] } }
    );
    wrappers.push(wrapper);
    await settle();
    return hooks as T;
}
