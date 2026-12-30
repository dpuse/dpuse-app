// The workspace store holds the user's own work, one table for each kind of config (data views and event queries so
// far). TanStack Query's cache holds the app's only copy: these functions read and write the store, and the keys place
// each result in the cache.
//
// There is one store in the browser, shared by everyone who uses this browser, signed in or not.
//
// The store is a TinyBase 'MergeableStore' saved to its own IndexedDB database. TinyBase saves a store whole, and
// loading replaces what is in memory. So every operation loads the store first and saves its change at once, one
// operation at a time, and work another tab has saved is read rather than overwritten. Two tabs saving at the same
// moment can still lose one of the changes.

// ── External Dependencies & Registrations
import { createIndexedDbPersister, type IndexedDbPersister } from 'tinybase/persisters/persister-indexed-db';
import { createMergeableStore, type MergeableStore } from 'tinybase';

// ── Local Framework
import { queryClient } from '@/services/queryClient';
import { assertDefined, shareLoad } from '@/utilities/index.ts';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type WorkspaceStoreTableId = 'dataViews' | 'eventQueries';

type WorkspaceStoreListKey = readonly ['workspaceStore', WorkspaceStoreTableId, 'list'];
type WorkspaceStoreRecordKey = readonly ['workspaceStore', WorkspaceStoreTableId, 'record', string | undefined];

interface WorkspaceStore {
    persistenceErrors: unknown[]; // TinyBase passes load and save failures to a callback rather than rejecting, so they are gathered here and thrown.
    persister: IndexedDbPersister;
    store: MergeableStore;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONFIG_CELL_ID = 'config'; // Each config is one cell holding the whole object, so the later save of a config wins.
const WORKSPACE_STORE_ID = 'dpuseWorkspaceStore'; // The name of the store's IndexedDB database.
const WORKSPACE_STORE_QUERY_KEY = ['workspaceStore'] as const;

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const establishWorkspaceStore = shareLoad(constructWorkspaceStore); // Opened the first time it is used, so a new store needs no setup step.
const state: { lastOperation: Promise<unknown> | undefined } = { lastOperation: undefined }; // The next operation waits for this one.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Query Keys ─ A list and its records sit on separate branches under their table, so refreshing a list leaves open
// records alone.
export function constructWorkspaceStoreListKey(tableId: WorkspaceStoreTableId): WorkspaceStoreListKey {
    return [...WORKSPACE_STORE_QUERY_KEY, tableId, 'list'];
}

export function constructWorkspaceStoreRecordKey(tableId: WorkspaceStoreTableId, id: string | undefined): WorkspaceStoreRecordKey {
    return [...WORKSPACE_STORE_QUERY_KEY, tableId, 'record', id];
}

// ── Records

// Stops waiting when 'signal' aborts.
export async function retrieveWorkspaceStoreRecords<T>(tableId: WorkspaceStoreTableId, signal?: AbortSignal): Promise<T[]> {
    return stopWaitingOnAbort(retrieveStoreRecords<T>(tableId), signal);
}

export async function getWorkspaceStoreRecord<T>(tableId: WorkspaceStoreTableId, id: string): Promise<T> {
    const record = await readStore((store) => store.getCell(tableId, id, CONFIG_CELL_ID));
    return assertDefined(record as T | undefined, `No record '${id}' in '${tableId}'.`);
}

export async function upsertWorkspaceStoreRecord(tableId: WorkspaceStoreTableId, record: { [key: string]: unknown; id: string }): Promise<void> {
    await changeStore((store) => {
        store.setCell(tableId, record.id, CONFIG_CELL_ID, record);
    });
}

export async function removeWorkspaceStoreRecord(tableId: WorkspaceStoreTableId, id: string): Promise<void> {
    await changeStore((store) => {
        store.delRow(tableId, id);
    });
}

// For when the store's database is deleted from outside these functions, so nothing still shows the work it held.
export async function resetWorkspaceStoreQueries(): Promise<void> {
    await queryClient.resetQueries({ queryKey: WORKSPACE_STORE_QUERY_KEY });
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function retrieveStoreRecords<T>(tableId: WorkspaceStoreTableId): Promise<T[]> {
    return readStore((store) => store.getRowIds(tableId).map((rowId) => store.getCell(tableId, rowId, CONFIG_CELL_ID) as T));
}

// Rejects with the abort reason as soon as 'signal' aborts. A TinyBase read cannot be stopped, so it may still finish,
// and its result is then ignored. Without a signal, the operation is simply awaited.
async function stopWaitingOnAbort<T>(operation: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
    if (!signal) return operation;
    signal.throwIfAborted();

    const aborted = new Promise<never>((_resolve, reject) => {
        signal.addEventListener(
            'abort',
            () => {
                reject(signal.reason as Error);
            },
            { once: true }
        );
    });
    return Promise.race([operation, aborted]);
}

// ── Operations ─ The store runs one operation at a time, so one operation's load cannot replace another's change before
// it is saved.
async function readStore<T>(read: (store: MergeableStore) => T): Promise<T> {
    return queueStoreOperation(async (workspaceStore) => {
        await loadWorkspaceStore(workspaceStore);
        return read(workspaceStore.store);
    });
}

async function changeStore(change: (store: MergeableStore) => void): Promise<void> {
    await queueStoreOperation(async (workspaceStore) => {
        await loadWorkspaceStore(workspaceStore);
        change(workspaceStore.store);
        await saveWorkspaceStore(workspaceStore);
    });
}

async function queueStoreOperation<T>(operation: (workspaceStore: WorkspaceStore) => Promise<T>): Promise<T> {
    const previousOperation = state.lastOperation;
    const queuedOperation = (async (): Promise<T> => {
        await previousOperation;
        return operation(await establishWorkspaceStore());
    })();
    state.lastOperation = ignoreFailure(queuedOperation); // A failed operation is the caller's to handle, and does not stop the next one.
    return queuedOperation;
}

async function ignoreFailure(operation: Promise<unknown>): Promise<void> {
    try {
        await operation;
    } catch {
        // The caller of the operation handles its failure.
    }
}

// ── Opening
async function constructWorkspaceStore(): Promise<WorkspaceStore> {
    const store = createMergeableStore();
    const persistenceErrors: unknown[] = [];
    const persister = createIndexedDbPersister(store, WORKSPACE_STORE_ID, undefined, (error: unknown) => {
        persistenceErrors.push(error);
    });
    const workspaceStore = { persistenceErrors, persister, store };
    await loadWorkspaceStore(workspaceStore);
    return workspaceStore;
}

// A store that has never been saved has no TinyBase tables in its database, which IndexedDB reports as 'NotFoundError'.
// It is read as empty.
async function loadWorkspaceStore({ persistenceErrors, persister, store }: WorkspaceStore): Promise<void> {
    persistenceErrors.length = 0;
    await persister.load();
    const [persistenceError] = persistenceErrors;
    if (persistenceError == null) return;
    if (!(persistenceError instanceof DOMException && persistenceError.name === 'NotFoundError'))
        throw new Error('Failed to load the workspace store.', { cause: persistenceError });
    store.delTables().delValues();
}

async function saveWorkspaceStore({ persistenceErrors, persister }: WorkspaceStore): Promise<void> {
    persistenceErrors.length = 0;
    await persister.save();
    const [persistenceError] = persistenceErrors;
    if (persistenceError != null) throw new Error('Failed to save the workspace store.', { cause: persistenceError });
}
