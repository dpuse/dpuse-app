// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

// ── DPUse Framework
import { formatNumberAsStorageSize, formatNumberAsStorageSizeParts } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { BrowserStorageSnapshot } from '@/features/session/dataPanel/_browserStorage';
import { buildMemoryRouter } from '~/tests/support/router';
import { closeStoreForRemoval } from '@/services/storeUse';
import SessionDataPanel from '@/features/session/dataPanel/SessionDataPanel.vue';
import { sessionIsAuthenticated } from '@/state/session';
import { askAssistant, assistantReturn, clearAssistantReturn, restoredSelectionId } from '@/state/assistantHandoff';
import { clearLocalStorage, removeOpfsItem, retrieveBrowserStorageSnapshot } from '@/features/session/dataPanel/_browserStorage';
import { forgetAllLoads, forgetStoreLoads } from '@/state/dataViewLoads';
import { retrieveErrorGroups, retrieveTelemetryEventCounts } from '@/features/session/dataPanel/_telemetryQuery';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/services/workspaceStore', () => ({ resetWorkspaceStoreQueries: vi.fn() }));
vi.mock('@/features/session/dataPanel/_browserStorage', () => ({ clearLocalStorage: vi.fn(), removeOpfsItem: vi.fn(), retrieveBrowserStorageSnapshot: vi.fn() }));
vi.mock('@/features/session/dataPanel/_telemetryQuery', () => ({
    retrieveErrorGroups: vi.fn(),
    retrieveTelemetryEventCounts: vi.fn(),
    retrieveTelemetryEvents: vi.fn(),
    retrieveWebVitalStatistics: vi.fn()
}));
vi.mock('@/services/storeUse', () => ({ closeStoreForRemoval: vi.fn() }));
vi.mock('@/state/dataViewLoads', () => ({ forgetAllLoads: vi.fn(), forgetStoreLoads: vi.fn() }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const MEBIBYTE = 1_048_576;

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SessionDataPanel usage bars', () => {
    it('shows the space used against the space allowed', async () => {
        const wrapper = await mountPanel({ indexedDatabaseUsage: 60 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.text()).toContain('How much space is used');
        expect(wrapper.find('[role="meter"]').attributes('aria-valuetext')).toBe(`${formatSize(100 * MEBIBYTE)} used of ${formatSize(1000 * MEBIBYTE)} (10.0%)`);
    });

    it('splits the space used into every kind of storage in the list, in its order and even when empty, with OPFS split by what keeps it', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.find('[role="img"]').attributes('aria-label')).toBe(
            `Cookies ${formatSize(0)} (0.0%), Local storage ${formatSize(0)} (0.0%), Session storage ${formatSize(0)} (0.0%), IndexedDB ${formatSize(50 * MEBIBYTE)} (50.0%), SQLite databases ${formatSize(30 * MEBIBYTE)} (30.0%), DuckDB databases ${formatSize(10 * MEBIBYTE)} (10.0%), Files added to DPUse ${formatSize(0)} (0.0%), and Other (OPFS) ${formatSize(10 * MEBIBYTE)} (10.0%)`
        );
    });

    it('lists the space sizes under the first bar and the parts under the second', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        const [spaceList, partsList] = wrapper.findAll('dl').map((list) => list.element);
        const partsBar = wrapper.find('[role="img"]').element;
        expect(
            wrapper
                .find('dl')
                .findAll('dt')
                .map((term) => term.text())
        ).toStrictEqual(['Space allowed', 'Space used', 'Free space']);
        expect(spaceList.compareDocumentPosition(partsBar)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(partsBar.compareDocumentPosition(partsList)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('lists the space allowed first, then every part of the chart in its order, with the OPFS total before its parts', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(
            wrapper
                .findAll('dt')
                .map((term) => term.text())
                .slice(0, 12)
        ).toStrictEqual([
            'Space allowed',
            'Space used',
            'Free space',
            'Cookies',
            'Local storage',
            'Session storage',
            'IndexedDB',
            'File system (OPFS)',
            'SQLite databases',
            'DuckDB databases',
            'Files added to DPUse',
            'Other (OPFS)'
        ]);
    });

    it('links only the names that have an item in the list, and opens that item from its name', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.findAll('dt button').map((button) => button.text())).toStrictEqual(['Cookies', 'Local storage', 'Session storage', 'IndexedDB', 'File system (OPFS)']);
        await wrapper
            .findAll('dt button')
            .find((button) => button.text() === 'File system (OPFS)')
            ?.trigger('click');

        expect(findItemButton(wrapper, 'File system (OPFS)')?.attributes('aria-current')).toBe('true');
    });

    it('shows each size and share in the list, which is also the legend of both bars', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(
            wrapper
                .findAll('dd')
                .map((value) => value.text())
                .slice(0, 23)
        ).toStrictEqual([
            formatSizeCell(1000 * MEBIBYTE),
            formatSizeCell(100 * MEBIBYTE),
            '10.0%',
            formatSizeCell(900 * MEBIBYTE),
            '90.0%',
            ...[0, 0, 0, 50, 50, 30, 10, 0, 10].flatMap((size) => [formatSizeCell(size * MEBIBYTE), `${String(size)}.0%`])
        ]);
        expect(wrapper.findAll('dt span.size-2\\.5').filter((swatch) => !swatch.classes('invisible'))).toHaveLength(10); // Space used, free space, and each part of the second bar.
    });

    it('pads a size in bytes with a hidden decimal, so its digits line up with the others', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.find('dd span.invisible').text()).toBe('.0');
    });

    it('shows a share too small for one decimal place as below 0.1%, not as empty', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE }, [
            { key: 'dpuse-appearance', size: 40, value: 'dark' }
        ]);

        expect(wrapper.find('[role="img"]').attributes('aria-label')).toContain(`Local storage ${formatSize(40)} (<0.1%)`);
    });

    it("says IndexedDB's size is unknown in the list where the browser does not report it", async () => {
        const wrapper = await mountPanel({ indexedDatabaseUsage: undefined, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(findItemButton(wrapper, 'IndexedDB')?.text()).toContain('Unknown');
    });

    it("says the cookies' size is unknown in the list where the browser cannot list them", async () => {
        const wrapper = await mountPanelWithout('cookies');

        expect(findItemButton(wrapper, 'Cookies')?.text()).toContain('Unknown');
    });

    it("says the file system's size is unknown in the list where the browser cannot list it", async () => {
        const wrapper = await mountPanelWithout('opfsItems');

        expect(findItemButton(wrapper, 'File system (OPFS)')?.text()).toContain('Unknown');
    });

    it('shows IndexedDB and other as one part where the browser gives only a total', async () => {
        const wrapper = await mountPanel({ indexedDatabaseUsage: undefined, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.find('[role="img"]').attributes('aria-label')).toBe(
            `Cookies ${formatSize(0)} (0.0%), Local storage ${formatSize(0)} (0.0%), Session storage ${formatSize(0)} (0.0%), IndexedDB and other ${formatSize(60 * MEBIBYTE)} (60.0%), SQLite databases ${formatSize(30 * MEBIBYTE)} (30.0%), DuckDB databases ${formatSize(10 * MEBIBYTE)} (10.0%), Files added to DPUse ${formatSize(0)} (0.0%), and Other (OPFS) ${formatSize(0)} (0.0%)`
        );
    });

    it('adds local and session storage, which the browser leaves out of the space used', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 50 * MEBIBYTE, indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE }, [
            { key: 'dpuse-appearance', size: 25 * MEBIBYTE, value: 'dark' }
        ]);

        expect(wrapper.find('[role="img"]').attributes('aria-label')).toContain(`Local storage ${formatSize(25 * MEBIBYTE)} (20.0%)`);
    });

    it('shows the totals for IndexedDB and OPFS beside their names in the list', async () => {
        const wrapper = await mountPanel({ indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(wrapper.text()).toContain(`IndexedDB${formatSize(50 * MEBIBYTE)}`);
        expect(wrapper.text()).toContain(`File system (OPFS)${formatSize(40 * MEBIBYTE)}`);
    });

    it('leaves a part too thin to see out of the bar, but keeps it in the list', async () => {
        const wrapper = await mountPanel({ fileSystemUsage: 40.1 * MEBIBYTE, indexedDatabaseUsage: 59 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 99.1 * MEBIBYTE });

        expect(wrapper.findAll('[role="img"] > div').map((part) => part.attributes('title')?.split(' ', 1)[0])).toStrictEqual(['IndexedDB', 'SQLite', 'DuckDB']);
        expect(wrapper.text()).toContain(`Other (OPFS)${formatSizeCell(0.1 * MEBIBYTE)}0.1%`);
    });

    it('lists each kind of browser storage as one item, with its total size or that it is unknown', async () => {
        const wrapper = await mountPanel(undefined, [{ key: 'dpuse-appearance', size: 40, value: 'dark' }], [], [{ name: 'dpuseWorkspaceStore', version: 3 }]);

        expect(
            wrapper
                .findAll('[data-region="ManageListItem"]')
                .map((button) => button.text())
                .slice(0, 6)
        ).toStrictEqual([
            'Overview',
            `Cookies${formatSize(0)}`,
            `Local storage${formatSize(40)}`,
            `Session storage${formatSize(0)}`,
            'IndexedDBUnknown',
            `File system (OPFS)${formatSize(40 * MEBIBYTE)}`
        ]);
    });

    it('shows no size beside the overview in the list, because the overview covers more than this browser', async () => {
        const wrapper = await mountPanel({ indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE });

        expect(findItemButton(wrapper, 'Overview')?.text()).toBe('Overview');
    });

    it('names the button that clears everything for the browser, the only place it clears', async () => {
        const wrapper = await mountPanel(undefined);

        expect(findButton(wrapper, 'Clear browser data')?.exists()).toBe(true);
    });

    it('lists the IndexedDB databases with their versions in the details', async () => {
        const wrapper = await mountPanel(
            { indexedDatabaseUsage: 50 * MEBIBYTE, quota: 1000 * MEBIBYTE, usage: 100 * MEBIBYTE },
            [],
            [],
            [
                { name: 'dpuse-local-folders', version: 1 },
                { name: 'dpuseWorkspaceStore', version: 3 }
            ]
        );

        await findItemButton(wrapper, 'IndexedDB')?.trigger('click');

        expect(wrapper.findAll('li dl').map((facts) => facts.text())).toStrictEqual(['Version1', 'Version3']);
        expect(wrapper.findAll('li button').map((button) => button.attributes('aria-label'))).toStrictEqual(['Delete dpuse-local-folders', 'Delete dpuseWorkspaceStore']);
        expect(wrapper.text()).toContain(`Size${formatSize(50 * MEBIBYTE)}`);
    });

    it('lists the OPFS items with their paths and sizes in the details', async () => {
        const wrapper = await mountPanel(undefined);

        await findItemButton(wrapper, 'File system (OPFS)')?.trigger('click');

        expect(wrapper.findAll('li > div > span').map((label) => label.text())).toStrictEqual(['SQLite databases', 'default (DuckDB)']);
        expect(wrapper.findAll('li dl')[1]?.text()).toContain(`Pathduckdb/fs/default.duckdbSize${formatSize(10 * MEBIBYTE)}`);
    });

    it('lists session storage entries with a note that they belong to this tab, and shows a value once its entry is chosen', async () => {
        const wrapper = await mountPanel(undefined, [], [{ key: 'dpuse-reloadedForVersion', size: 60, value: '1.0.287' }]);

        await findItemButton(wrapper, 'Session storage')?.trigger('click');

        expect(wrapper.text()).toContain('belongs to this tab only');
        expect(findEntryButton(wrapper, 'dpuse-reloadedForVersion')?.text()).toBe(`dpuse-reloadedForVersion${formatSize(60)}1.0.287`);
        expect(wrapper.text()).toContain('Select an entry to see its value.');

        await findEntryButton(wrapper, 'dpuse-reloadedForVersion')?.trigger('click');

        expect(wrapper.find('[data-region="TextViewer"]').text()).toContain('1.0.287');
    });

    it('lays out a value that is JSON over indented lines', async () => {
        const wrapper = await mountPanel(undefined, [{ key: 'dpuse-investigate-loads', size: 40, value: '{"store":1}' }]);

        await findItemButton(wrapper, 'Local storage')?.trigger('click');
        await findEntryButton(wrapper, 'dpuse-investigate-loads')?.trigger('click');

        expect(wrapper.findAll('[data-region="TextViewer"] [data-line-number]').map((line) => line.text())).toStrictEqual(['1{', '2  "store": 1', '3}']);
    });

    it('keeps the clear button in the footer, disabled when there is nothing to clear', async () => {
        const wrapper = await mountPanel(undefined, [{ key: 'dpuse-appearance', size: 40, value: 'dark' }]);

        await findItemButton(wrapper, 'Local storage')?.trigger('click');
        expect(findButton(wrapper, 'Clear local storage')?.attributes('disabled')).toBeUndefined();

        await findItemButton(wrapper, 'Session storage')?.trigger('click');
        expect(findButton(wrapper, 'Clear session storage')?.attributes('disabled')).toBeDefined();
    });

    it('draws neither bar where the browser cannot estimate its storage', async () => {
        const wrapper = await mountPanel(undefined);

        expect(wrapper.find('[role="meter"]').exists()).toBe(false);
        expect(wrapper.find('[role="img"]').exists()).toBe(false);
    });
});

describe('SessionDataPanel data kept elsewhere', () => {
    afterEach(() => {
        sessionIsAuthenticated.value = undefined;
    });

    it('lists the overview first, then what is stored, what was recorded and what it says', async () => {
        const wrapper = await mountPanel(undefined);

        expect(
            wrapper
                .findAll('h4, [data-region="ManageListItem"]')
                .filter((element) => element.element.closest('[data-region="ServiceList"]') == null)
                .map((element) => (element.element.tagName === 'H4' ? element.text() : element.find('span').text()))
        ).toStrictEqual([
            'Overview',
            'This browser',
            'Cookies',
            'Local storage',
            'Session storage',
            'IndexedDB',
            'File system (OPFS)',
            'Your connections',
            'Connections',
            'Your activity',
            'Session history',
            'Usage history',
            'App health',
            'Issues',
            'Interface performance'
        ]);
        expect(wrapper.findAll('[data-region="ManageListItem"]')).toHaveLength(11);
    });

    it('disables the connections and the session history of an account for a guest, and nothing else', async () => {
        sessionIsAuthenticated.value = false;
        const guestWrapper = await mountPanel(undefined);
        expect(
            ['Connections', 'Session history', 'Usage history', 'Issues', 'Interface performance'].map(
                (label) => findItemButton(guestWrapper, label)?.attributes('disabled') != null
            )
        ).toStrictEqual([true, true, false, false, false]);

        sessionIsAuthenticated.value = true;
        const wrapper = await mountPanel(undefined);
        expect(findItemButton(wrapper, 'Connections')?.attributes('disabled')).toBeUndefined();
        expect(findItemButton(wrapper, 'Session history')?.attributes('disabled')).toBeUndefined();
    });

    it('returns to the overview when the user signs out with their session history open', async () => {
        sessionIsAuthenticated.value = true;
        const wrapper = await mountPanel(undefined);
        await findItemButton(wrapper, 'Session history')?.trigger('click');
        expect(wrapper.find('[data-region="AuditLogList"]').exists()).toBe(true);

        sessionIsAuthenticated.value = false;
        await flushPromises();

        expect(wrapper.find('[data-region="AuditLogList"]').exists()).toBe(false);
        expect(findItemButton(wrapper, 'Overview')?.attributes('aria-current')).toBe('true');
    });

    it('opens the overview with a statement of what the page covers', async () => {
        const wrapper = await mountPanel(undefined);

        expect(wrapper.text()).toContain("This page shows what's kept in each place.");
    });

    it('groups the overview as the list is grouped, and ends it with the services', async () => {
        const wrapper = await mountPanel(undefined);

        expect(wrapper.findAll('h3').map((heading) => heading.text())).toStrictEqual(['This browser', 'Your connections', 'Your activity', 'App health', 'Services DPUse uses']);
    });

    it('names each part kept outside the browser in the overview with the service that keeps it', async () => {
        sessionIsAuthenticated.value = true;
        const wrapper = await mountPanel(undefined);

        expect(wrapper.findAll('[data-held] > li').map((item) => item.text())).toStrictEqual([
            'ConnectionsKept by Cloudflare',
            'Session historyKept by Hanko',
            'Usage historyKept by Axiom',
            'IssuesKept by Better Stack',
            'Interface performanceKept by Axiom'
        ]);
    });

    it('reopens on the item the Assistant’s link back restores, and keeps the item on screen for that link as it closes', async () => {
        const router = await buildMemoryRouter('?dlg=data');
        restoredSelectionId.value = 'performance';
        const wrapper = await mountPanel(undefined);

        expect(findItemButton(wrapper, 'Interface performance')?.attributes('aria-current')).toBe('true');
        expect(restoredSelectionId.value).toBeUndefined();

        askAssistant(router, 'Explain my results.', 'Interface performance');
        wrapper.unmount();

        expect(assistantReturn.value?.selectionId).toBe('performance');
        clearAssistantReturn();
    });

    it('opens a part from its name in the overview, and disables one that cannot be opened', async () => {
        sessionIsAuthenticated.value = false;
        const wrapper = await mountPanel(undefined);

        expect(wrapper.findAll('ul > li button:not([disabled])').map((button) => button.text())).toStrictEqual(['Usage history', 'Issues', 'Interface performance']);
        await wrapper.find('ul > li button:not([disabled])').trigger('click');

        expect(findItemButton(wrapper, 'Usage history')?.attributes('aria-current')).toBe('true');
    });

    it('says in the overview what each service is used for and what it receives', async () => {
        const wrapper = await mountPanel(undefined);

        const services = wrapper.findAll('[data-region="ServiceList"] > li');
        expect(services.map((service) => service.find('h4').text())).toStrictEqual(['Axiom', 'Better Stack', 'Cloudflare', 'Hanko']);
        expect(services.map((service) => service.findAll('dt').map((term) => term.text()))).toStrictEqual([
            ['Used for', 'Receives'],
            ['Used for', 'Receives'],
            ['Used for', 'Receives'],
            ['Used for', 'Receives']
        ]);
        expect(services[2]?.text()).toContain('Hosts the app');
    });

    it('lists the sessions Hanko recorded in the session history', async () => {
        sessionIsAuthenticated.value = true;
        const wrapper = await mountPanel(undefined);

        await findItemButton(wrapper, 'Session history')?.trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-region="AuditLogList"]').text()).toContain('DPUse uses Hanko to sign you in. Hanko receives your email address');
        expect(wrapper.find('[data-region="ActivityEventList"]').exists()).toBe(false);
    });

    it('lists the issues the user met, apart from their other activity', async () => {
        vi.mocked(retrieveErrorGroups).mockResolvedValue([]);
        const wrapper = await mountPanel(undefined);

        await findItemButton(wrapper, 'Issues')?.trigger('click');
        await flushPromises();

        expect(wrapper.find('[data-region="ErrorGroupList"]').text()).toContain('No issues in the last 30 days.');
        expect(wrapper.find('[data-region="ActivityEventList"]').exists()).toBe(false);
    });

    it('lists every type of event in the usage history, and none in its analysis', async () => {
        vi.mocked(retrieveTelemetryEventCounts).mockResolvedValue([]);
        const wrapper = await mountPanel(undefined);

        await findItemButton(wrapper, 'Interface performance')?.trigger('click');
        await flushPromises();
        expect(retrieveTelemetryEventCounts).not.toHaveBeenCalled();
        expect(wrapper.find('[data-region="ActivityEventList"]').exists()).toBe(false);

        await findItemButton(wrapper, 'Usage history')?.trigger('click');
        await flushPromises();
        expect(retrieveTelemetryEventCounts).toHaveBeenLastCalledWith(['error', 'interaction', 'page', 'performance'], expect.any(String));
        expect(wrapper.find('[data-region="ActivityEventList"]').text()).toContain('DPUse also keeps a copy with Cloudflare for 90 days.');
    });
});

describe('SessionDataPanel and loaded records', () => {
    it("closes this tab's SQLite store before deleting its databases, then forgets the records loaded into it", async () => {
        const wrapper = await mountPanel(undefined);

        await findItemButton(wrapper, 'File system (OPFS)')?.trigger('click');
        await wrapper.find('button[aria-label="Delete SQLite databases"]').trigger('click');
        await confirmDialog(wrapper, 'Delete Item?');

        expect(closeStoreForRemoval).toHaveBeenCalledWith('dpuse-connector-sqlite-wasm');
        expect(vi.mocked(closeStoreForRemoval).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(removeOpfsItem).mock.invocationCallOrder[0] ?? 0);
        expect(forgetStoreLoads).toHaveBeenCalledWith('dpuse-connector-sqlite-wasm');
    });

    it('marks the loaded tables to be dropped when local storage is cleared', async () => {
        const wrapper = await mountPanel(undefined, [{ key: 'dpuse-appearance', size: 40, value: 'dark' }]);

        await findItemButton(wrapper, 'Local storage')?.trigger('click');
        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Clear local storage')
            ?.trigger('click');
        await confirmDialog(wrapper, 'Clear Local Storage?');

        expect(clearLocalStorage).toHaveBeenCalledOnce();
        expect(forgetAllLoads).toHaveBeenCalledOnce();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Mounts the panel over a snapshot with 30 MiB of SQLite and 10 MiB of DuckDB files in OPFS, and the given estimate.
// Chromium's OPFS figure is left out unless given, as in browsers that have none.
async function mountPanel(
    estimate: { fileSystemUsage?: number; indexedDatabaseUsage: number | undefined; quota: number; usage: number } | undefined,
    localStorageItems: BrowserStorageSnapshot['localStorageItems'] = [],
    sessionStorageItems: BrowserStorageSnapshot['sessionStorageItems'] = [],
    indexedDatabases: BrowserStorageSnapshot['indexedDatabases'] = []
): Promise<ReturnType<typeof mount>> {
    const snapshot: BrowserStorageSnapshot = {
        cookies: [],
        estimate: estimate && { fileSystemUsage: undefined, ...estimate },
        indexedDatabases,
        localStorageItems,
        opfsItems: [
            { id: 'sqlitePool', lastModified: 1, name: '.dpuse-connector-sqlite-wasm', removalPaths: ['.dpuse-connector-sqlite-wasm'], size: 30 * MEBIBYTE, typeId: 'sqlitePool' },
            { id: 'duckdbDatabase:default', lastModified: 1, name: 'default', removalPaths: ['duckdb/fs/default.duckdb'], size: 10 * MEBIBYTE, typeId: 'duckdbDatabase' }
        ],
        sessionStorageItems
    };
    return await mountSnapshot(snapshot);
}

// A browser that cannot list one kind of storage, so the app has no size for it.
async function mountPanelWithout(storeKey: 'cookies' | 'opfsItems'): Promise<ReturnType<typeof mount>> {
    return await mountSnapshot({ cookies: [], estimate: undefined, indexedDatabases: [], localStorageItems: [], opfsItems: [], sessionStorageItems: [], [storeKey]: undefined });
}

async function mountSnapshot(snapshot: BrowserStorageSnapshot): Promise<ReturnType<typeof mount>> {
    vi.mocked(retrieveBrowserStorageSnapshot).mockResolvedValue(snapshot);
    const wrapper = mount(SessionDataPanel, { global: { stubs: { ScrollArea: { template: '<div><slot /></div>' }, teleport: true } } });
    await flushPromises();
    return wrapper;
}

function findButton(wrapper: ReturnType<typeof mount>, label: string): ReturnType<ReturnType<typeof mount>['find']> | undefined {
    return wrapper.findAll('button').find((button) => button.text() === label);
}

// An entry shows its name first, then its size and the start of its value.
function findEntryButton(wrapper: ReturnType<typeof mount>, name: string): ReturnType<ReturnType<typeof mount>['find']> | undefined {
    return wrapper.findAll('button').find((button) => button.find('span span').exists() && button.find('span span').text() === name);
}

// A browser item shows its size after its name, in a span of its own, so only the name is matched.
function findItemButton(wrapper: ReturnType<typeof mount>, label: string): ReturnType<ReturnType<typeof mount>['find']> | undefined {
    return wrapper.findAll('[data-region="ManageListItem"]').find((button) => (button.find('span').exists() ? button.find('span').text() : button.text()) === label);
}

// Answers the open question with its main button.
async function confirmDialog(wrapper: ReturnType<typeof mount>, title: string): Promise<void> {
    await flushPromises();
    const dialog = wrapper.findAllComponents({ name: 'ConfirmDialog' }).find((candidate) => candidate.props('title') === title);
    dialog?.vm.$emit('confirm');
    await flushPromises();
}

function formatSize(size: number): string {
    return formatNumberAsStorageSize(size, 1, 'en');
}

// A size as the overview list shows it: its number, padded with a hidden decimal when in bytes, then its unit.
function formatSizeCell(size: number): string {
    const sizeParts = formatNumberAsStorageSizeParts(size, 1, 'en');
    return sizeParts ? `${sizeParts.number}${sizeParts.number.includes('.') ? '' : '.0'}${sizeParts.unit}` : '';
}
