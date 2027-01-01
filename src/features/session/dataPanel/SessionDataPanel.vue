<script setup lang="ts">
// Lists the user's data from what is stored to what it says: what this browser keeps, the services they have connected,
// the histories of their sessions and their use of the app, and how well the app has worked for them. Beside the
// list are the details of the item chosen. The overview covers them all, with the third-party services that keep the
// data. Browser items can be removed one at a time or all together. Open whether or not the user is signed in, because
// use without an account keeps data too.

// ── External Dependencies & Registrations
import { TrashIcon } from '@lucide/vue';
import { computed, onActivated, onBeforeUnmount, ref, shallowRef } from 'vue';
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from 'reka-ui';
import { useAsyncState, useConfirmDialog } from '@vueuse/core';

// ── DPUse Framework
import { AppError, formatNumberAsStorageSize, formatNumberAsStorageSizeParts, formatNumberAsWholeNumber, type StorageSizeParts } from '@dpuse/dpuse-shared';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { closeStoreForRemoval } from '@/services/storeUse';
import { provideManageTrail } from '../_manage/manageSection';
import { resetWorkspaceStoreQueries } from '@/services/workspaceStore';
import { sessionIsAuthenticated } from '@/state/session';
import { TEXT } from './SessionDataPanel_.json';
import type { ActivityId, TelemetryEventTypeId } from './_telemetryQuery';
import { type AppFailure, raiseAppFailure, raiseFailure } from '@/state/errors';
import { clearBrowserStorage, clearCookies, clearLocalStorage, clearSessionStorage } from './_browserStorage';
import { forgetAllLoads, forgetStoreLoads } from '@/state/dataViewLoads';
import { formatLocaleId, localeId, t } from '@/state/locale';
import type { IndexedDatabaseSummary, OpfsItemSummary, OpfsItemTypeId } from './_browserStorage';
import { keepAssistantReturnSelection, takeRestoredSelectionId } from '@/state/assistantHandoff';
import { OTHER_SERVICE_CONFIGS, type OtherServiceId } from './_otherServices';
import { removeIndexedDatabase, removeOpfsItem, retrieveBrowserStorageSnapshot } from './_browserStorage';

// ── Static Components
import ActivityDetail from './_components/ActivityDetail.vue';
import ActivityEventList from './_components/ActivityEventList.vue';
import AuditLogList from './_components/AuditLogList.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import ConnectionsDetail from './_components/ConnectionsDetail.vue';
import ErrorGroupList from './_components/ErrorGroupList.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import IconButton from '@/components/ui/action/IconButton.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import ManageListLabel from '../_manage/ManageListLabel.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import ScrollEndButtons from '@/components/ui/scroll/ScrollEndButtons.vue';
import ServiceList from './_components/ServiceList.vue';
import TextViewer from '@/components/ui/text/TextViewer.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each kind of browser storage is one item. Cookies, local storage and session storage list their entries in the
// details, and IndexedDB and OPFS list their databases and files there.
interface StoredItem {
    id: EntryStoreId | 'indexedDatabase' | 'opfs';
    label: string;
    sizeText: string | undefined; // Its total, where the browser gives one.
}

type EntryStoreId = 'cookies' | 'localStorage' | 'sessionStorage';

// A database or OPFS item listed in the details, which can be deleted on its own.
type RemovableItem =
    | { database: IndexedDatabaseSummary; facts: Fact[]; id: string; label: string; typeId: 'indexedDatabase' }
    | { facts: Fact[]; id: string; label: string; opfsItem: OpfsItemSummary; typeId: 'opfs' };

// What is kept outside the browser, named for what it is: the user's connections, a history of what they did, or how
// well the app worked for them.
interface HeldItem {
    groupId: HeldItemConfig['groupId'];
    id: HeldItemId;
    isDisabled: boolean;
    label: string;
    serviceLabel: string; // The service that keeps it, which its details and the overview name.
}

type HeldItemId = ActivityId | 'connections' | 'issues' | 'sessionHistory' | 'usageHistory';

interface HeldItemConfig {
    groupId: 'activity' | 'appHealth' | 'connections';
    id: HeldItemId;
    isAccountOnly?: boolean; // Belongs to an account, so a guest has none.
    labelKey: keyof typeof TEXT;
    serviceId: OtherServiceId;
}

// A cookie or an entry of local or session storage, shown in the details.
interface StoredEntry {
    name: string;
    size: number;
    value: string;
}

interface Fact {
    colorClass?: string; // The colour of its part of the usage bar, where it has one.
    id: string;
    isIndented?: boolean; // A part of the fact before it, such as the SQLite share of OPFS.
    label: string;
    shareText?: string; // Its share of the space used, where it is a share of it.
    sizeParts?: StorageSizeParts; // Its size's number and unit apart, so they line up in columns.
    targetItemId?: StoredItem['id']; // The browser item whose details its label opens.
    value: string;
}

// The space used against the space allowed.
interface UsageMeter {
    share: number;
    text: string;
}

// The space one kind of storage uses.
interface StoragePart {
    colorClass: string;
    id: EntryStoreId | 'browserFiles' | 'duckdb' | 'indexedDatabase' | 'indexedDatabaseAndOther' | 'opfsOther' | 'sqlite';
    isOpfsPart: boolean;
    isUnavailable: boolean; // The browser has no way to read it, as opposed to failing to.
    label: string;
    size: number | undefined; // Undefined when the browser cannot measure it.
}

// A share of the space used.
interface UsagePart extends StoragePart {
    summaryText: string; // Its name, size and share, for hover and screen readers.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CLEAR_LABEL_KEYS: Record<EntryStoreId, keyof typeof TEXT> = {
    cookies: 'clearCookies.label',
    localStorage: 'clearLocalStorage.label',
    sessionStorage: 'clearSessionStorage.label'
};
// The databases the investigate stores keep their records in, by each store's connector. They match the names the
// connectors give them.
const DEXIE_STORE_DATABASE_NAME = 'dpuse-store';
const DUCKDB_STORE_DATABASE_NAME = 'default';
const ACTIVITY_IDS: ActivityId[] = ['performance'];
// Each group in alphabetical order.
const HELD_ITEM_CONFIGS: HeldItemConfig[] = [
    { groupId: 'connections', id: 'connections', isAccountOnly: true, labelKey: 'connections.label', serviceId: 'cloudflare' },
    { groupId: 'activity', id: 'sessionHistory', isAccountOnly: true, labelKey: 'sessionHistory.label', serviceId: 'hanko' },
    { groupId: 'activity', id: 'usageHistory', labelKey: 'usageHistory.label', serviceId: 'axiom' },
    { groupId: 'appHealth', id: 'issues', labelKey: 'issues.label', serviceId: 'betterStack' },
    { groupId: 'appHealth', id: 'performance', labelKey: 'performance.label', serviceId: 'axiom' }
];
// The usage history lists every type of event together, apart from the analysis pages that make sense of them.
const STORED_EVENT_TYPE_IDS: TelemetryEventTypeId[] = ['error', 'interaction', 'page', 'performance'];
const GRIP_DOT_COUNT = 3; // As on the app's pane splitter.
const MINIMUM_SHOWN_SHARE = 0.001; // The smallest share one decimal place shows: 0.1%.
const MINIMUM_VISIBLE_USAGE_SHARE = 0.005; // Half of one percent, about 2px of a full-width bar.
const OVERVIEW_ID = 'overview';
const SPACE_FACT_IDS = new Set(['spaceAllowed', 'spaceUsed', 'spaceFree']); // The sizes the first usage bar shows.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Snapshot ─ Read once on opening and again after every removal. The last snapshot stays on screen while the next is
// read, so the list does not flash empty.
const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: refreshSnapshot,
    isLoading: snapshotIsLoading,
    state: snapshot
} = useAsyncState(retrieveBrowserStorageSnapshot, undefined, {
    onError: (error) => {
        retrievalFailure.value = raiseFailure(new AppError('Failed to read what is stored in this browser.', 'dpuse-app.SessionDataPanel.refreshSnapshot', { cause: error }));
    },
    onSuccess: () => {
        retrievalFailure.value = undefined;
    },
    resetOnExecute: false
});

// A help guide that hands a question to the Assistant closes the dialog. The Assistant's link back reopens it on the
// item that was on screen.
onBeforeUnmount(() => {
    keepAssistantReturnSelection(currentItemId.value);
});

// Coming back from another section of the dialog, where the user may have changed what is stored.
onActivated(() => {
    if (snapshot.value) void refreshSnapshot();
});

const storedItems = computed<StoredItem[]>(() => {
    const { cookies, estimate, localStorageItems = [], sessionStorageItems = [] } = snapshot.value ?? {};
    const indexedDatabaseUsage = estimate?.indexedDatabaseUsage;
    return [
        { id: 'cookies', label: t(TEXT, 'cookies.label'), sizeText: formatSize(cookies && sumEntrySizes(cookies)) }, // 'Unknown' in a browser that cannot list cookies.
        { id: 'localStorage', label: t(TEXT, 'localStorage.label'), sizeText: formatSize(sumEntrySizes(localStorageItems)) },
        { id: 'sessionStorage', label: t(TEXT, 'sessionStorage.label'), sizeText: formatSize(sumEntrySizes(sessionStorageItems)) },
        { id: 'indexedDatabase', label: t(TEXT, 'indexedDatabase.label'), sizeText: formatSize(indexedDatabaseUsage) }, // 'Unknown' in a browser that does not report it, such as Safari.
        { id: 'opfs', label: t(TEXT, 'fileSystem.label'), sizeText: formatSize(opfsUsage.value) } // 'Unknown' in a browser that cannot list the file system.
    ];
});

// ── Held Elsewhere ─ A guest has no account, so what belongs to one is disabled.
const heldItems = computed<HeldItem[]>(() => {
    const isGuest = sessionIsAuthenticated.value !== true;
    return HELD_ITEM_CONFIGS.map(({ groupId, id, isAccountOnly, labelKey, serviceId }) => {
        const serviceLabel = assertDefined(OTHER_SERVICE_CONFIGS.find((serviceConfig) => serviceConfig.id === serviceId)).label;
        return {
            groupId,
            id,
            isDisabled: isAccountOnly === true && isGuest,
            label: t(TEXT, labelKey),
            serviceLabel
        };
    });
});
const heldItemSections = computed(() => [
    { id: 'connections', items: heldItems.value.filter((item) => item.groupId === 'connections'), label: t(TEXT, 'yourConnections.label') },
    { id: 'activity', items: heldItems.value.filter((item) => item.groupId === 'activity'), label: t(TEXT, 'yourActivity.label') },
    { id: 'appHealth', items: heldItems.value.filter((item) => item.groupId === 'appHealth'), label: t(TEXT, 'appHealth.label') }
]);

// ── Selection ─ The overview until the user chooses, and again when an item they chose is disabled by signing out.
const selectedItemId = ref(takeRestoredSelectionId()); // The Assistant's link back reopens the dialog on the item it closed on, and the notice that an issue is fixed opens it on the issues.
const currentItemId = computed(() => {
    const itemId = selectedItemId.value;
    const isSelectable = storedItems.value.some((item) => item.id === itemId) || heldItems.value.some((item) => item.id === itemId && !item.isDisabled);
    return isSelectable && itemId != null ? itemId : OVERVIEW_ID;
});
const currentStoredItem = computed(() => storedItems.value.find((item) => item.id === currentItemId.value));
const currentHeldItem = computed(() => heldItems.value.find((item) => item.id === currentItemId.value));
const currentActivityId = computed(() => ACTIVITY_IDS.find((activityId) => activityId === currentHeldItem.value?.id));
const currentEntries = computed<StoredEntry[]>(() => {
    switch (currentStoredItem.value?.id) {
        case 'cookies':
            return snapshot.value?.cookies ?? [];
        case 'localStorage':
            return (snapshot.value?.localStorageItems ?? []).map(({ key, size, value }) => ({ name: key, size, value }));
        case 'sessionStorage':
            return (snapshot.value?.sessionStorageItems ?? []).map(({ key, size, value }) => ({ name: key, size, value }));
        default:
            return [];
    }
});
const currentEntryStoreId = computed<EntryStoreId | undefined>(() => {
    const itemId = currentStoredItem.value?.id;
    return itemId === 'cookies' || itemId === 'localStorage' || itemId === 'sessionStorage' ? itemId : undefined;
});
const currentItemIsOverview = computed(() => currentItemId.value === OVERVIEW_ID);

// ── Detail Scrolling ─ The element an item's details scroll in, which the back to top button needs.
const detailScrollElement = shallowRef<HTMLElement>(); // Undefined until the 'ScrollArea' reports its element.

// ── Entry Selection ─ The entry whose value shows under the entries. Cleared whenever another item is chosen.
const selectedEntryName = ref<string>();
const currentEntry = computed(() => currentEntries.value.find((entry) => entry.name === selectedEntryName.value));

// A value that is a JSON object or array is laid out over indented lines, so it can be read. Anything else shows as it
// was written.
const currentEntryValueText = computed(() => {
    const value = currentEntry.value?.value;
    if (value == null) return;
    try {
        const parsedValue: unknown = JSON.parse(value);
        return typeof parsedValue === 'object' && parsedValue !== null ? JSON.stringify(parsedValue, undefined, 2) : value;
    } catch {
        return value;
    }
});
// No browser reports the size of a single database, so a database shows only its version.
const currentRemovableItems = computed<RemovableItem[]>(() => {
    switch (currentStoredItem.value?.id) {
        case 'indexedDatabase':
            return (snapshot.value?.indexedDatabases ?? []).map((database) => ({
                database,
                facts: [{ id: 'version', label: t(TEXT, 'version.label'), value: formatNumberAsWholeNumber(database.version, formatLocaleId.value) }],
                id: `indexedDatabase:${database.name}`,
                label: database.name,
                typeId: 'indexedDatabase'
            }));
        case 'opfs':
            return (snapshot.value?.opfsItems ?? []).map((opfsItem) => ({
                facts: [
                    { id: 'path', label: t(TEXT, 'path.label'), value: opfsItem.removalPaths.join(', ') },
                    { id: 'size', label: t(TEXT, 'size.label'), value: formatSize(opfsItem.size) },
                    { id: 'lastModified', label: t(TEXT, 'lastModified.label'), value: formatDate(opfsItem.lastModified) }
                ],
                id: `opfs:${opfsItem.id}`,
                label: constructOpfsItemLabel(opfsItem),
                opfsItem,
                typeId: 'opfs'
            }));
        default:
            return [];
    }
});
const currentItemLabel = computed(() => currentStoredItem.value?.label ?? currentHeldItem.value?.label ?? t(TEXT, 'overview.label'));
provideManageTrail(() => ({ id: currentItemId.value, label: currentItemLabel.value }));

const currentFacts = computed<Fact[]>(() => {
    const item = currentStoredItem.value;
    if (!item) return constructOverviewFacts();

    switch (item.id) {
        case 'cookies': {
            const cookies = snapshot.value?.cookies;
            return [
                {
                    id: 'itemCount',
                    label: t(TEXT, 'itemCount.label'),
                    value: cookies ? formatNumberAsWholeNumber(cookies.length, formatLocaleId.value) : t(TEXT, 'unavailable.text')
                }
            ];
        }
        case 'localStorage':
        case 'sessionStorage': {
            const storageItems = (item.id === 'localStorage' ? snapshot.value?.localStorageItems : snapshot.value?.sessionStorageItems) ?? [];
            return [
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: formatNumberAsWholeNumber(storageItems.length, formatLocaleId.value) },
                { id: 'size', label: t(TEXT, 'size.label'), value: formatSize(sumEntrySizes(storageItems)) }
            ];
        }
        case 'indexedDatabase':
            return [
                { id: 'size', label: t(TEXT, 'size.label'), value: formatSize(snapshot.value?.estimate?.indexedDatabaseUsage) },
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: formatNumberAsWholeNumber(snapshot.value?.indexedDatabases.length ?? 0, formatLocaleId.value) }
            ];
        case 'opfs': {
            const opfsItems = snapshot.value?.opfsItems;
            return [
                { id: 'size', label: t(TEXT, 'size.label'), value: opfsItems ? formatSize(opfsUsage.value) : t(TEXT, 'unavailable.text') },
                {
                    id: 'itemCount',
                    label: t(TEXT, 'itemCount.label'),
                    value: opfsItems ? formatNumberAsWholeNumber(opfsItems.length, formatLocaleId.value) : t(TEXT, 'unavailable.text')
                }
            ];
        }
    }
});

// The overview's sizes, split by the usage bar each list sits under: how full the space allowed is, then what uses it.
const overviewFactGroups = computed(() => [
    { facts: currentFacts.value.filter((fact) => SPACE_FACT_IDS.has(fact.id)), id: 'space' },
    { facts: currentFacts.value.filter((fact) => !SPACE_FACT_IDS.has(fact.id)), id: 'parts' }
]);

// ── Usage ─ The space used is the browser's figure, which leaves out cookies, local storage and session storage. OPFS
// takes Chromium's figure, which matches its developer tools and counts more than the files themselves. Other browsers
// give none, so there OPFS is measured from its files. Only Chromium splits the rest, so elsewhere IndexedDB and
// anything else share one part.
const opfsUsage = computed(() => {
    const opfsItems = snapshot.value?.opfsItems;
    if (!opfsItems) return;
    return snapshot.value?.estimate?.fileSystemUsage ?? sumSizes(opfsItems.map((opfsItem) => opfsItem.size));
});

// A size in bytes is a whole number, so it is padded with a hidden decimal, in the locale's own form, to line its digits
// up with the others.
const decimalSeparator = computed(() => new Intl.NumberFormat(formatLocaleId.value).formatToParts(1.1).find((part) => part.type === 'decimal')?.value ?? '.');
const sizePaddingText = computed(() => `${decimalSeparator.value}0`);

const usageMeter = computed<UsageMeter | undefined>(() => {
    const { quota, usage } = snapshot.value?.estimate ?? {};
    if (quota == null || usage == null || quota <= 0) return;

    const share = Math.min(usage / quota, 1);
    return { share, text: t(TEXT, 'usage.text', { quota: formatSize(quota), share: formatShare(share), used: formatSize(usage) }) };
});

// Each kind of storage the list shows, in its order, with OPFS split into what keeps it. The last OPFS part is the rest
// of its total: the space the browser counts beyond the files themselves, and any file DPUse does not recognise.
// The colours are far apart in hue, because a thin bar and a small swatch are too small to tell two shades of one hue
// apart. The parts that take most of the space sit side by side in the bar, so they take blue, amber, green and violet,
// and the rest is grey.
const storageParts = computed<StoragePart[]>(() => {
    const { cookies, estimate, localStorageItems = [], opfsItems, sessionStorageItems = [] } = snapshot.value ?? {};
    const usage = estimate?.usage;
    const indexedDatabaseUsage = estimate?.indexedDatabaseUsage;
    const sumOpfsSizes = (typeIds: OpfsItemTypeId[]): number | undefined =>
        opfsItems && sumSizes(opfsItems.filter((opfsItem) => typeIds.includes(opfsItem.typeId)).map((opfsItem) => opfsItem.size));
    const keyValueParts: StoragePart[] = [
        { colorClass: 'bg-series-6', id: 'cookies', isOpfsPart: false, isUnavailable: !cookies, label: t(TEXT, 'cookies.label'), size: cookies && sumEntrySizes(cookies) },
        { colorClass: 'bg-series-2', id: 'localStorage', isOpfsPart: false, isUnavailable: false, label: t(TEXT, 'localStorage.label'), size: sumEntrySizes(localStorageItems) },
        {
            colorClass: 'bg-series-5',
            id: 'sessionStorage',
            isOpfsPart: false,
            isUnavailable: false,
            label: t(TEXT, 'sessionStorage.label'),
            size: sumEntrySizes(sessionStorageItems)
        }
    ];
    const knownOpfsParts: StoragePart[] = [
        { colorClass: 'bg-series-4', id: 'sqlite', isOpfsPart: true, isUnavailable: !opfsItems, label: t(TEXT, 'sqlitePool.label'), size: sumOpfsSizes(['sqlitePool']) },
        {
            colorClass: 'bg-series-7',
            id: 'duckdb',
            isOpfsPart: true,
            isUnavailable: !opfsItems,
            label: t(TEXT, 'duckdb.label'),
            size: sumOpfsSizes(['duckdbDatabase', 'duckdbTemporaryFiles'])
        },
        { colorClass: 'bg-series-8', id: 'browserFiles', isOpfsPart: true, isUnavailable: !opfsItems, label: t(TEXT, 'browserFiles.label'), size: sumOpfsSizes(['browserFiles']) }
    ];
    const knownOpfsSize = sumSizes(knownOpfsParts.map((part) => part.size));
    const opfsParts: StoragePart[] = [
        ...knownOpfsParts,
        {
            colorClass: 'bg-zinc-400',
            id: 'opfsOther',
            isOpfsPart: true,
            isUnavailable: !opfsItems,
            label: t(TEXT, 'opfsOther.label'),
            size: knownOpfsSize == null || opfsUsage.value == null ? undefined : Math.max(opfsUsage.value - knownOpfsSize, 0)
        }
    ];
    const indexedDatabasePart: StoragePart =
        usage != null && indexedDatabaseUsage == null
            ? {
                  colorClass: 'bg-series-1',
                  id: 'indexedDatabaseAndOther',
                  isOpfsPart: false,
                  isUnavailable: false,
                  label: t(TEXT, 'indexedDatabaseAndOther.label'),
                  size: opfsUsage.value == null ? undefined : Math.max(usage - opfsUsage.value, 0)
              }
            : { colorClass: 'bg-series-1', id: 'indexedDatabase', isOpfsPart: false, isUnavailable: false, label: t(TEXT, 'indexedDatabase.label'), size: indexedDatabaseUsage };
    return [...keyValueParts, indexedDatabasePart, ...opfsParts];
});

// The total the shares are taken of. Zero where the browser cannot estimate its storage, so there are no shares.
const usageTotal = computed(() => {
    const usage = snapshot.value?.estimate?.usage;
    return usage == null || usage <= 0 ? 0 : storageParts.value.reduce((sum, part) => sum + (part.size ?? 0), 0);
});

const usageParts = computed<UsagePart[]>(() => {
    if (usageTotal.value <= 0) return [];
    return storageParts.value.map((part) => {
        const shareText = formatUsageShare(part.size);
        return {
            ...part,
            summaryText:
                shareText == null || part.size == null
                    ? t(TEXT, 'usagePart.unknown.text', { label: part.label })
                    : t(TEXT, 'usagePart.text', { label: part.label, share: shareText, size: formatSize(part.size) })
        };
    });
});

// A part too thin to see, or with no size, is left out of the bar, but stays in the list. Drawn, a thin part would take
// the bar's rounded end.
const visibleUsageParts = computed(() => usageParts.value.filter((part) => part.size != null && part.size / usageTotal.value >= MINIMUM_VISIBLE_USAGE_SHARE));

const usagePartsSummaryText = computed(() => new Intl.ListFormat(localeId.value, { type: 'conjunction' }).format(usageParts.value.map((part) => part.summaryText)));

// ── Removal ─ One at a time, so a second click cannot start a removal while the list still shows what the first is
// removing.
const removalIsInProgress = ref(false);
const deletingItem = shallowRef<RemovableItem>(); // The database or OPFS item the delete question is about.
const { cancel: cancelDelete, confirm: confirmDelete, isRevealed: deleteConfirmIsOpen, reveal: revealDeleteConfirm } = useConfirmDialog();
const {
    cancel: cancelClearLocalStorage,
    confirm: confirmClearLocalStorage,
    isRevealed: clearLocalStorageConfirmIsOpen,
    reveal: revealClearLocalStorageConfirm
} = useConfirmDialog();
const { cancel: cancelClearCookies, confirm: confirmClearCookies, isRevealed: clearCookiesConfirmIsOpen, reveal: revealClearCookiesConfirm } = useConfirmDialog();
const {
    cancel: cancelClearSessionStorage,
    confirm: confirmClearSessionStorage,
    isRevealed: clearSessionStorageConfirmIsOpen,
    reveal: revealClearSessionStorageConfirm
} = useConfirmDialog();
const { cancel: cancelClearAll, confirm: confirmClearAll, isRevealed: clearAllConfirmIsOpen, reveal: revealClearAllConfirm } = useConfirmDialog();

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetrySnapshot(): void {
    void refreshSnapshot();
}

function handleSelectItem(itemId: string): void {
    if (itemId !== currentItemId.value) selectedEntryName.value = undefined;
    selectedItemId.value = itemId;
}

function handleSelectEntry(entryName: string): void {
    selectedEntryName.value = entryName;
}

async function handleDeleteItem(item: RemovableItem): Promise<void> {
    deletingItem.value = item;
    const { isCanceled } = await revealDeleteConfirm();
    if (isCanceled) return;

    await runRemoval('dpuse-app.SessionDataPanel.handleDeleteItem', `Failed to delete '${item.label}' from this browser.`, async () => {
        const storeConnectorId = findInvestigateStoreConnectorId(item);
        if (storeConnectorId != null) await closeStoreForRemoval(storeConnectorId); // This tab's store holds the database's files open.
        switch (item.typeId) {
            case 'indexedDatabase':
                await removeIndexedDatabase(item.database.name);
                await resetWorkspaceStoreQueries(); // The database may have been the workspace store, whose work would otherwise still show.
                break;
            case 'opfs':
                await removeOpfsItem(item.opfsItem);
                break;
        }
        if (storeConnectorId != null) forgetStoreLoads(storeConnectorId); // Its records went with it, so data views ask to be loaded again.
    });
}

// Cookies, local storage and session storage each clear through their own question.
async function handleClearEntries(): Promise<void> {
    switch (currentStoredItem.value?.id) {
        case 'cookies':
            await handleClearCookies();
            break;
        case 'localStorage':
            await handleClearLocalStorage();
            break;
        case 'sessionStorage':
            await handleClearSessionStorage();
            break;
        default:
            break;
    }
}

async function handleClearCookies(): Promise<void> {
    const { isCanceled } = await revealClearCookiesConfirm();
    if (isCanceled) return;

    await runRemoval('dpuse-app.SessionDataPanel.handleClearCookies', 'Failed to clear cookies.', clearCookies);
}

async function handleClearLocalStorage(): Promise<void> {
    const { isCanceled } = await revealClearLocalStorageConfirm();
    if (isCanceled) return;

    await runRemoval('dpuse-app.SessionDataPanel.handleClearLocalStorage', 'Failed to clear local storage.', () => {
        clearLocalStorage();
        forgetAllLoads(); // The records of what each store holds went with it, so the loaded tables are dropped when next opened.
        return Promise.resolve();
    });
}

async function handleClearSessionStorage(): Promise<void> {
    const { isCanceled } = await revealClearSessionStorageConfirm();
    if (isCanceled) return;

    await runRemoval('dpuse-app.SessionDataPanel.handleClearSessionStorage', 'Failed to clear session storage.', () => {
        clearSessionStorage();
        return Promise.resolve();
    });
}

// The app reloads afterwards, because everything it has read since it started may now be gone.
async function handleClearAll(): Promise<void> {
    const { isCanceled } = await revealClearAllConfirm();
    if (isCanceled) return;

    await runRemoval('dpuse-app.SessionDataPanel.handleClearAll', 'Failed to remove all data from this browser.', async () => {
        await clearBrowserStorage();
        location.reload();
    });
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The space facts, then every part of the usage bar in its order, with its colour and share. The OPFS total comes
// before its parts, which have the colours.
function constructOverviewFacts(): Fact[] {
    const { estimate, opfsItems } = snapshot.value ?? { estimate: undefined, opfsItems: undefined };
    const freeSpace = estimate?.quota == null || estimate.usage == null ? undefined : Math.max(estimate.quota - estimate.usage, 0);
    const opfsFact: Fact = {
        id: 'fileSystem',
        label: t(TEXT, 'fileSystem.label'),
        shareText: formatUsageShare(opfsUsage.value),
        sizeParts: opfsItems && formatSizeParts(opfsUsage.value),
        targetItemId: 'opfs',
        value: opfsItems ? formatSize(opfsUsage.value) : t(TEXT, 'unavailable.text')
    };
    const partFacts = storageParts.value.flatMap((part): Fact[] => {
        const fact = {
            colorClass: part.colorClass,
            id: part.id,
            isIndented: part.isOpfsPart,
            label: part.label,
            shareText: formatUsageShare(part.size),
            sizeParts: part.isUnavailable ? undefined : formatSizeParts(part.size),
            targetItemId: findPartItemId(part),
            value: part.isUnavailable ? t(TEXT, 'unavailable.text') : formatSize(part.size)
        };
        return part.id === 'sqlite' ? [opfsFact, fact] : [fact];
    });
    return [
        { id: 'spaceAllowed', label: t(TEXT, 'spaceAllowed.label'), sizeParts: formatSizeParts(estimate?.quota), value: formatSize(estimate?.quota) },
        {
            colorClass: 'bg-meter-used',
            id: 'spaceUsed',
            label: t(TEXT, 'spaceUsed.label'),
            shareText: formatQuotaShare(estimate?.usage),
            sizeParts: formatSizeParts(estimate?.usage),
            value: formatSize(estimate?.usage)
        },
        {
            colorClass: 'bg-meter-free',
            id: 'spaceFree',
            label: t(TEXT, 'spaceFree.label'),
            shareText: formatQuotaShare(freeSpace),
            sizeParts: formatSizeParts(freeSpace),
            value: formatSize(freeSpace)
        },
        ...partFacts
    ];
}

// The browser item each part of the usage bar opens. OPFS's parts open nothing, because the OPFS total above them does.
function findPartItemId(part: StoragePart): StoredItem['id'] | undefined {
    switch (part.id) {
        case 'cookies':
        case 'indexedDatabase':
        case 'localStorage':
        case 'sessionStorage':
            return part.id;
        case 'indexedDatabaseAndOther':
            return 'indexedDatabase';
        case 'browserFiles':
        case 'duckdb':
        case 'opfsOther':
        case 'sqlite':
            return undefined;
    }
}

function sumEntrySizes(entries: { size: number }[]): number {
    return entries.reduce((total, entry) => total + entry.size, 0);
}

// An item that could not be read has no size, so a total including it would be too small.
function sumSizes(sizes: (number | undefined)[]): number | undefined {
    let total = 0;
    for (const size of sizes) {
        if (size == null) return;
        total += size;
    }
    return total;
}

function formatUsageShare(size: number | undefined): string | undefined {
    return size == null || usageTotal.value <= 0 ? undefined : formatShare(size / usageTotal.value);
}

function formatQuotaShare(size: number | undefined): string | undefined {
    const quota = snapshot.value?.estimate?.quota;
    return size == null || quota == null || quota <= 0 ? undefined : formatShare(size / quota);
}

// Always one decimal place, so the shares line up in the list's right-aligned column. A share too small to show says
// so, because '0.0%' would read as empty.
function formatShare(share: number): string {
    const formatter = new Intl.NumberFormat(formatLocaleId.value, { maximumFractionDigits: 1, minimumFractionDigits: 1, style: 'percent' });
    return share > 0 && share < MINIMUM_SHOWN_SHARE ? t(TEXT, 'share.small.text', { share: formatter.format(MINIMUM_SHOWN_SHARE) }) : formatter.format(share);
}

function formatSizeParts(size: number | undefined): StorageSizeParts | undefined {
    return formatNumberAsStorageSizeParts(size, 1, formatLocaleId.value);
}

function formatSize(size: number | undefined): string {
    return size == null ? t(TEXT, 'unknown.text') : formatNumberAsStorageSize(size, 1, formatLocaleId.value);
}

function formatDate(milliseconds: number | undefined): string {
    return milliseconds == null ? t(TEXT, 'unknown.text') : new Intl.DateTimeFormat(formatLocaleId.value, { dateStyle: 'medium', timeStyle: 'short' }).format(milliseconds);
}

function constructOpfsItemLabel(opfsItem: OpfsItemSummary): string {
    switch (opfsItem.typeId) {
        case 'sqlitePool':
            return t(TEXT, 'sqlitePool.label');
        case 'duckdbDatabase':
            return t(TEXT, 'duckdbDatabase.label', { name: opfsItem.name });
        case 'duckdbTemporaryFiles':
            return t(TEXT, 'duckdbTemporaryFiles.label');
        case 'browserFiles':
            return t(TEXT, 'browserFiles.label');
        case 'other':
            return opfsItem.name;
    }
}

// The store whose records an item holds, when it is the database of an investigate store. Undefined for anything else.
function findInvestigateStoreConnectorId(item: RemovableItem): string | undefined {
    if (item.typeId === 'indexedDatabase') return item.database.name === DEXIE_STORE_DATABASE_NAME ? 'dpuse-connector-dexie-js' : undefined;
    if (item.opfsItem.typeId === 'sqlitePool') return 'dpuse-connector-sqlite-wasm';
    return item.opfsItem.typeId === 'duckdbDatabase' && item.opfsItem.name === DUCKDB_STORE_DATABASE_NAME ? 'dpuse-connector-duckdb-wasm' : undefined;
}

// Runs a removal, then reads the snapshot again, whether or not it worked, since a failure can still have removed
// some of the data.
async function runRemoval(locator: string, message: string, remove: () => Promise<void>): Promise<void> {
    removalIsInProgress.value = true;
    try {
        await remove();
    } catch (error) {
        raiseAppFailure(new AppError(message, locator, { data: { typeId: 'handled' }, cause: error }));
    } finally {
        removalIsInProgress.value = false;
        await refreshSnapshot();
    }
}
</script>

<template>
    <!-- Items ─ The overview comes before the groups, because it covers all of them. It has no size, because only what is
         kept in this browser has one. -->
    <ManageList section-id="data">
        <ManageListItem :is-current="currentItemId === OVERVIEW_ID" :label="t(TEXT, 'overview.label')" @select="handleSelectItem(OVERVIEW_ID)" />
        <ManageListLabel :label="t(TEXT, 'browser.label')" />
        <ManageListItem
            v-for="item in storedItems"
            :key="item.id"
            :is-current="currentItemId === item.id"
            :label="item.label"
            :note="snapshot && item.sizeText"
            @select="handleSelectItem(item.id)"
        />
        <template v-for="section in heldItemSections" :key="section.id">
            <ManageListLabel :label="section.label" />
            <ManageListItem
                v-for="item in section.items"
                :key="item.id"
                :is-current="currentItemId === item.id"
                :is-disabled="item.isDisabled"
                :label="item.label"
                @select="handleSelectItem(item.id)"
            />
        </template>
    </ManageList>

    <ManageHeader />

    <!-- Loading and Failure ─ Only before the first snapshot arrives. Later reads keep the last snapshot on
         screen. -->
    <BusyBar v-if="!snapshot && snapshotIsLoading" class="mx-4 mt-4" />
    <ErrorNotice v-else-if="!snapshot && retrievalFailure" class="m-4" :failures="[retrievalFailure]" @retry="handleRetrySnapshot" />

    <template v-else-if="snapshot">
        <!-- Entries ─ Cookies, local storage and session storage, laid out as the encoding dialog lays out text over
                 records: the entries over the chosen entry's value, half the height each to start with. The bar between
                 them is dragged, or moved with the arrow keys, to give either more room, and each keeps at least a
                 fifth of the height. -->
        <template v-if="currentEntryStoreId">
            <div class="flex flex-none flex-col gap-y-3 p-4">
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                    <template v-for="fact in currentFacts" :key="fact.id">
                        <dt class="text-muted">{{ fact.label }}</dt>
                        <dd class="break-all">{{ fact.value }}</dd>
                    </template>
                </dl>
                <p v-if="currentEntryStoreId === 'cookies'" class="text-sm text-muted">{{ t(TEXT, 'cookies.text') }}</p>
                <p v-else-if="currentEntryStoreId === 'sessionStorage'" class="text-sm text-muted">{{ t(TEXT, 'sessionStorage.text') }}</p>
            </div>

            <SplitterGroup class="min-h-0 flex-1 border-t border-separator" direction="vertical">
                <SplitterPanel id="entries" class="flex min-h-0 flex-col" :default-size="50" :min-size="20" :order="1">
                    <ScrollArea class="flex-1" :scroll-area-padding-right="0">
                        <p v-if="currentEntries.length === 0" class="px-4 py-3 text-sm text-muted">{{ t(TEXT, 'entries.none.text') }}</p>
                        <!-- Each entry shows its name and size, and the start of its value, so an entry can be found
                                 without opening each one. -->
                        <div v-else class="flex flex-col py-2 contain-inline-size">
                            <button
                                v-for="entry in currentEntries"
                                :key="entry.name"
                                :aria-current="selectedEntryName === entry.name ? 'true' : undefined"
                                class="mx-2 flex flex-col gap-y-0.5 rounded-md px-2 py-1 text-left focus-visible:-outline-offset-2"
                                :class="selectedEntryName === entry.name ? 'state-selected text-emphasis hover:state-selected-hover' : 'hover:state-hover-row'"
                                type="button"
                                @click="handleSelectEntry(entry.name)"
                            >
                                <span class="flex gap-x-3">
                                    <span class="min-w-0 flex-1 truncate">{{ entry.name }}</span>
                                    <span class="flex-none text-sm text-muted">{{ formatSize(entry.size) }}</span>
                                </span>
                                <span class="truncate font-mono text-xs text-muted">{{ entry.value }}</span>
                            </button>
                        </div>
                    </ScrollArea>
                </SplitterPanel>
                <!-- Bar ─ Looks as the app's own pane splitter does, turned on its side: a thin bar that darkens on hover
                         and drag, with three grip dots. It shows keyboard focus by filling with the focus ring's colour,
                         not by a ring, because it is only a few pixels tall. 'outline-hidden' keeps an outline in
                         forced-colors mode, where the fill is not drawn. -->
                <SplitterResizeHandle
                    :aria-label="t(TEXT, 'splitter.aria')"
                    class="group relative h-(--pane-splitter-width) flex-none border-y border-boundary transition-colors hover:bg-separator focus-visible:bg-focus-ring focus-visible:outline-hidden data-[state=drag]:bg-separator"
                >
                    <div aria-hidden="true" class="pointer-events-none absolute top-1/2 left-1/2 flex -translate-1/2 gap-0.75">
                        <span
                            v-for="dot in GRIP_DOT_COUNT"
                            :key="dot"
                            class="size-0.75 rounded-full bg-boundary-hover transition-colors group-hover:bg-subtle group-focus-visible:bg-surface group-data-[state=drag]:bg-subtle"
                        />
                    </div>
                </SplitterResizeHandle>
                <SplitterPanel id="value" class="flex min-h-0 flex-col" :default-size="50" :min-size="20" :order="2">
                    <TextViewer v-if="currentEntryValueText != null" class="min-h-0 flex-1" :text="currentEntryValueText" />
                    <p v-else class="px-4 py-3 text-sm text-muted">{{ t(TEXT, 'entry.none.text') }}</p>
                </SplitterPanel>
            </SplitterGroup>
        </template>

        <!-- Histories and Errors ─ Each list scrolls by itself under what stays in view over it, such as a history's
             filter, so it is outside the scroll area the other details share. On a screen too short for both, the list
             keeps a minimum height and the whole page scrolls. The session history shows example events, until DPUse
             can read the user's own from Hanko. -->
        <div
            v-else-if="currentHeldItem?.id === 'issues' || currentHeldItem?.id === 'sessionHistory' || currentHeldItem?.id === 'usageHistory'"
            class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-none pt-4 focus-visible:-outline-offset-2"
        >
            <ErrorGroupList v-if="currentHeldItem.id === 'issues'" />
            <AuditLogList v-else-if="currentHeldItem.id === 'sessionHistory'" />
            <ActivityEventList v-else :type-ids="STORED_EVENT_TYPE_IDS" />
        </div>

        <!-- Details ─ 'contain-inline-size' keeps the details to the width of the dialog. Without it one long line cut
             with an ellipsis, such as an event's time, widens the scroll area, which grows to fit its content's width,
             and everything in it then runs off the side of a narrow screen. -->
        <div v-else class="relative flex min-h-0 flex-1 flex-col">
            <ScrollArea class="flex-1" :scroll-area-padding-right="0" @initialised="detailScrollElement = $event">
                <!-- An analysis page is long and has a floating button at its foot, so it ends with the space that
                     lets its last part scroll clear of the button. -->
                <div
                    class="flex flex-col gap-y-5 px-4 pt-4 contain-inline-size"
                    :class="currentActivityId ? 'pb-[calc(5.5rem+var(--dialog-foot-inset))]' : 'pb-[calc(1.5rem+var(--dialog-foot-inset))]'"
                >
                    <!-- Analysis ─ Kept alive and keyed by its kind, so going from one kind to another and back reads
                         nothing again. Each read counts against a limit. -->
                    <KeepAlive>
                        <ActivityDetail v-if="currentActivityId" :key="currentActivityId" :activity-id="currentActivityId" />
                    </KeepAlive>
                    <ConnectionsDetail v-if="currentHeldItem?.id === 'connections'" />

                    <!-- Browser Items and Overview -->
                    <template v-else-if="!currentHeldItem">
                        <!-- Overview Section Heading ─ The overview has a section for each place the data is kept, named as
                         the list names it. A section of a page has a section heading, not a list's small muted group
                         label, so it leads the text under it. '-mb-3' takes back most of the column's gap, so a
                         heading sits on its section. -->
                        <template v-if="currentItemIsOverview">
                            <!-- Overview Statement ─ Says what the page covers before its first section, so the heading
                             under it follows other content and takes a line, as the later sections' headings do. -->
                            <p class="text-sm text-muted">{{ t(TEXT, 'overview.text') }}</p>
                            <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'browser.label') }}</h3>
                        </template>

                        <dl v-if="currentStoredItem" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                            <template v-for="fact in currentFacts" :key="fact.id">
                                <dt class="text-muted">{{ fact.label }}</dt>
                                <dd class="break-all">{{ fact.value }}</dd>
                            </template>
                        </dl>

                        <!-- Overview Bars and Sizes ─ Each bar has its sizes, which are its legend, directly under it. One
                             grid holds both bars and both lists, so the lists share their columns and their sizes line
                             up. The last column takes the room left over, so a bar spans the full width while every
                             other column fits its content and the sizes sit just after the longest name. -->
                        <div v-else class="grid grid-cols-[repeat(4,auto)_minmax(0,1fr)] gap-x-4 gap-y-2">
                            <template v-for="group in overviewFactGroups" :key="group.id">
                                <!-- Usage Bars ─ The first shows how full the space allowed is. The second stretches the
                                     space used across the full width, so its parts can be told apart even when the
                                     space used is a small share. -->
                                <div v-if="group.id === 'space' && usageMeter" class="col-span-full flex flex-col gap-y-1">
                                    <!-- A label, as the second bar has. The bar's figures are in the list under it, so the
                                     sentence that sums them up is the meter's value for a screen reader only. -->
                                    <p class="field-label">{{ t(TEXT, 'usage.label') }}</p>
                                    <div
                                        :aria-label="t(TEXT, 'usage.label')"
                                        aria-valuemax="100"
                                        aria-valuemin="0"
                                        :aria-valuenow="Math.round(usageMeter.share * 100)"
                                        :aria-valuetext="usageMeter.text"
                                        class="h-2 overflow-hidden rounded-full bg-meter-free"
                                        role="meter"
                                    >
                                        <div class="h-full rounded-full bg-meter-used" :style="{ width: usageMeter.share > 0 ? `max(${usageMeter.share * 100}%, 0.5rem)` : '0' }" />
                                    </div>
                                </div>
                                <div v-else-if="group.id === 'parts' && usageMeter && usageParts.length > 0" class="col-span-full mt-2 flex flex-col gap-y-1">
                                    <!-- A label, as a field's is, because it names the bar directly under it. -->
                                    <p class="field-label">{{ t(TEXT, 'usageParts.label') }}</p>
                                    <!-- Each part grows in proportion to its size, so the gaps between parts take
                                         nothing from the shares. -->
                                    <div :aria-label="usagePartsSummaryText" class="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img">
                                        <div
                                            v-for="part in visibleUsageParts"
                                            :key="part.id"
                                            class="h-full basis-0"
                                            :class="part.colorClass"
                                            :style="{ flexGrow: part.size ?? 0 }"
                                            :title="part.summaryText"
                                        />
                                    </div>
                                </div>

                                <!-- Overview Sizes ─ A size's number and unit are separate columns, and a size in bytes is
                                     padded with a hidden decimal, so the decimal points line up. Numbers and shares are
                                     right-aligned, with digits of one width. The swatches stay in one column, so a row
                                     with no colour keeps the swatch's space, and only the names of OPFS's parts are
                                     indented. A name whose storage has an item in the list opens that item's details.
                                     OPFS's parts open nothing, because its total does. -->
                                <dl class="col-span-full grid grid-cols-subgrid gap-y-1 text-sm">
                                    <template v-for="fact in group.facts" :key="fact.id">
                                        <dt class="col-start-1 flex items-start gap-x-2 text-muted">
                                            <span aria-hidden="true" class="mt-[calc((1lh-0.625rem)/2)] size-2.5 flex-none rounded-full" :class="fact.colorClass ?? 'invisible'" />
                                            <button
                                                v-if="fact.targetItemId"
                                                class="text-left text-accent hover:text-accent-hover hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2"
                                                :class="{ 'ml-4': fact.isIndented }"
                                                type="button"
                                                @click="handleSelectItem(fact.targetItemId)"
                                            >
                                                {{ fact.label }}
                                            </button>
                                            <span v-else :class="{ 'pl-4': fact.isIndented }">{{ fact.label }}</span>
                                        </dt>
                                        <dd class="col-span-2 grid grid-cols-subgrid gap-x-1">
                                            <template v-if="fact.sizeParts">
                                                <span class="text-right tabular-nums"
                                                    >{{ fact.sizeParts.number
                                                    }}<span v-if="!fact.sizeParts.number.includes(decimalSeparator)" aria-hidden="true" class="invisible">{{
                                                        sizePaddingText
                                                    }}</span></span
                                                >
                                                <span>{{ fact.sizeParts.unit }}</span>
                                            </template>
                                            <span v-else class="col-span-2 text-right">{{ fact.value }}</span>
                                        </dd>
                                        <dd v-if="fact.shareText" class="col-start-4 text-right text-muted tabular-nums">{{ fact.shareText }}</dd>
                                    </template>
                                </dl>
                            </template>
                        </div>

                        <!-- Overview -->
                        <p v-if="!currentStoredItem" class="text-sm text-muted">{{ t(TEXT, 'estimate.text') }}</p>

                        <!-- IndexedDB and File System ─ Each database or OPFS item is deleted on its own. -->
                        <ul v-else-if="currentRemovableItems.length > 0" class="flex flex-col gap-y-3">
                            <li v-for="item in currentRemovableItems" :key="item.id" class="flex items-start gap-x-3">
                                <div class="flex min-w-0 flex-1 flex-col gap-y-1">
                                    <span class="text-sm font-medium break-all">{{ item.label }}</span>
                                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm">
                                        <template v-for="fact in item.facts" :key="fact.id">
                                            <dt class="text-muted">{{ fact.label }}</dt>
                                            <dd class="break-all">{{ fact.value }}</dd>
                                        </template>
                                    </dl>
                                </div>
                                <IconButton
                                    :accessible-label="t(TEXT, 'delete.aria', { label: item.label })"
                                    :disabled="removalIsInProgress"
                                    size="sm"
                                    @click="handleDeleteItem(item)"
                                >
                                    <TrashIcon :stroke-width="1.5" />
                                </IconButton>
                            </li>
                        </ul>

                        <template v-if="currentItemIsOverview">
                            <!-- Clear Browser Data ─ Ends the browser's group, because the browser's data is all it
                             removes. -->
                            <RectangleButton class="self-start" :disabled="removalIsInProgress" variant="destructive" @click="handleClearAll">
                                {{ t(TEXT, 'clearAll.label') }}
                            </RectangleButton>

                            <!-- Overview Connections, Activity and App Health ─ What is kept outside the browser has no
                                 size the app can read, so each part is named with the service that keeps it. A name
                                 opens its details. A part that cannot be opened stays in its place as a disabled
                                 button. -->
                            <template v-for="section in heldItemSections" :key="section.id">
                                <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ section.label }}</h3>
                                <ul class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1 text-sm" data-held>
                                    <li v-for="item in section.items" :key="item.id" class="col-span-full grid grid-cols-subgrid">
                                        <button
                                            class="text-left text-accent not-disabled:hover:text-accent-hover not-disabled:hover:underline not-disabled:hover:decoration-accent-hover/40 not-disabled:hover:underline-offset-2 disabled:opacity-50"
                                            :disabled="item.isDisabled"
                                            type="button"
                                            @click="handleSelectItem(item.id)"
                                        >
                                            {{ item.label }}
                                        </button>
                                        <span class="text-muted">{{ t(TEXT, 'keptBy.text', { service: item.serviceLabel }) }}</span>
                                    </li>
                                </ul>
                            </template>

                            <!-- Overview Services ─ Who holds the user's data, so they can see what each service
                                 receives. -->
                            <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'services.label') }}</h3>
                            <ServiceList />
                        </template>
                    </template>
                </div>
            </ScrollArea>
            <ScrollEndButtons v-if="currentActivityId" class="absolute right-5 bottom-[calc(1.5rem+var(--dialog-foot-inset))]" is-top-only :scroll-element="detailScrollElement" />
        </div>

        <!-- Footer ─ A store's clear button, fixed at the bottom so it stays in view however long the store's entries
                 are. A store with nothing in it keeps its button, disabled. -->
        <div v-if="currentEntryStoreId" class="flex flex-none justify-end border-t border-separator p-4">
            <RectangleButton
                class="focus-visible:-outline-offset-2"
                :disabled="removalIsInProgress || currentEntries.length === 0"
                variant="destructive"
                @click="handleClearEntries"
            >
                {{ t(TEXT, CLEAR_LABEL_KEYS[currentEntryStoreId]) }}
            </RectangleButton>
        </div>
    </template>

    <ConfirmDialog
        :confirm-label="t(TEXT, 'delete.label')"
        :is-open="deleteConfirmIsOpen"
        :message="t(TEXT, 'delete.confirm.text', { label: deletingItem?.label ?? '' })"
        :title="t(TEXT, 'delete.confirm.title')"
        @cancel="cancelDelete"
        @confirm="confirmDelete"
    />
    <ConfirmDialog
        :confirm-label="t(TEXT, 'clearLocalStorage.confirm.label')"
        :is-open="clearLocalStorageConfirmIsOpen"
        :message="t(TEXT, 'clearLocalStorage.confirm.text')"
        :title="t(TEXT, 'clearLocalStorage.confirm.title')"
        @cancel="cancelClearLocalStorage"
        @confirm="confirmClearLocalStorage"
    />
    <ConfirmDialog
        :confirm-label="t(TEXT, 'clearCookies.confirm.label')"
        :is-open="clearCookiesConfirmIsOpen"
        :message="t(TEXT, 'clearCookies.confirm.text')"
        :title="t(TEXT, 'clearCookies.confirm.title')"
        @cancel="cancelClearCookies"
        @confirm="confirmClearCookies"
    />
    <ConfirmDialog
        :confirm-label="t(TEXT, 'clearSessionStorage.confirm.label')"
        :is-open="clearSessionStorageConfirmIsOpen"
        :message="t(TEXT, 'clearSessionStorage.confirm.text')"
        :title="t(TEXT, 'clearSessionStorage.confirm.title')"
        @cancel="cancelClearSessionStorage"
        @confirm="confirmClearSessionStorage"
    />
    <ConfirmDialog
        :confirm-label="t(TEXT, 'clearAll.confirm.label')"
        :is-open="clearAllConfirmIsOpen"
        :message="t(TEXT, 'clearAll.confirm.text')"
        :title="t(TEXT, 'clearAll.confirm.title')"
        @cancel="cancelClearAll"
        @confirm="confirmClearAll"
    />
</template>
