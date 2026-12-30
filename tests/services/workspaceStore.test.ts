// ── External Dependencies & Registrations
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import type * as WorkspaceStoreModule from '@/services/workspaceStore';
import { constructWorkspaceStoreListKey, constructWorkspaceStoreRecordKey } from '@/services/workspaceStore';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A list and its records sit on separate branches under one table, so refreshing a list leaves open records alone, and
// everything shares the 'workspaceStore' root, so deleting the store's database can drop it all at once.
describe('workspace store query keys', () => {
    it('puts a list and its records on separate branches of the same table', () => {
        expect(constructWorkspaceStoreListKey('dataViews')).toStrictEqual(['workspaceStore', 'dataViews', 'list']);
        expect(constructWorkspaceStoreRecordKey('dataViews', 'a')).toStrictEqual(['workspaceStore', 'dataViews', 'record', 'a']);
    });
});

describe('workspace store', () => {
    beforeEach(() => {
        vi.stubGlobal('indexedDB', new IDBFactory()); // Every test starts with a browser that has no databases.
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('saves, lists, opens and removes a config, keeping the whole object in one cell', async () => {
        const workspaceStore = await importWorkspaceStore();
        const config = { id: 'a', label: { en: 'Sales' }, sampleConfig: { size: 4 } };

        await workspaceStore.upsertWorkspaceStoreRecord('dataViews', config);

        expect(await workspaceStore.getWorkspaceStoreRecord('dataViews', 'a')).toStrictEqual(config);
        expect(await listIds(workspaceStore)).toStrictEqual(['a']);

        await workspaceStore.removeWorkspaceStoreRecord('dataViews', 'a');

        expect(await listIds(workspaceStore)).toStrictEqual([]);
        await expect(workspaceStore.getWorkspaceStoreRecord('dataViews', 'a')).rejects.toThrow("No record 'a' in 'dataViews'.");
    });

    it('keeps its work in one database', async () => {
        const workspaceStore = await importWorkspaceStore();

        await workspaceStore.upsertWorkspaceStoreRecord('dataViews', { id: 'a' });
        await workspaceStore.upsertWorkspaceStoreRecord('eventQueries', { id: 'b' });

        const databaseInfos = await indexedDB.databases();
        expect(databaseInfos.map((info) => info.name)).toStrictEqual(['dpuseWorkspaceStore']);
    });

    it('reads work another tab has saved before making a change, rather than overwriting it', async () => {
        const firstTab = await importWorkspaceStore();
        await firstTab.upsertWorkspaceStoreRecord('dataViews', { id: 'a' });
        const secondTab = await importWorkspaceStore();
        await secondTab.upsertWorkspaceStoreRecord('dataViews', { id: 'b' });

        await firstTab.upsertWorkspaceStoreRecord('dataViews', { id: 'c' });

        expect(await listIds(secondTab)).toStrictEqual(['a', 'b', 'c']);
    });

    it('keeps every change when several are made at once', async () => {
        const workspaceStore = await importWorkspaceStore();

        await Promise.all(['a', 'b', 'c'].map(async (id) => workspaceStore.upsertWorkspaceStoreRecord('dataViews', { id })));

        const reloadedWorkspaceStore = await importWorkspaceStore();

        expect(await listIds(reloadedWorkspaceStore)).toStrictEqual(['a', 'b', 'c']);
    });

    it('stops waiting for a list when the read is aborted', async () => {
        const workspaceStore = await importWorkspaceStore();
        const controller = new AbortController();
        const reading = workspaceStore.retrieveWorkspaceStoreRecords('dataViews', controller.signal);

        controller.abort(new Error('Cancelled.'));

        await expect(reading).rejects.toThrow('Cancelled.');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A fresh copy of the module, as a reload or another tab has. IndexedDB is shared between copies, as it is between tabs.
async function importWorkspaceStore(): Promise<typeof WorkspaceStoreModule> {
    vi.resetModules();
    return import('@/services/workspaceStore');
}

async function listIds(workspaceStore: typeof WorkspaceStoreModule): Promise<string[]> {
    const records = await workspaceStore.retrieveWorkspaceStoreRecords<{ id: string }>('dataViews');
    return records.map((record) => record.id).toSorted((leftId, rightId) => leftId.localeCompare(rightId));
}
