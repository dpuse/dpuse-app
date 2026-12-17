<script setup lang="ts">
// Lists the user's data by where it is kept: in this browser, on DPUse's servers, and with the other services DPUse
// uses. Beside the list are the details of the item chosen. Browser items can be removed one at a time or all together.
// Open whether or not the user is signed in, because use without an account keeps data too.

// ── External Dependencies & Registrations
import { ArrowBigLeftIcon, HardDriveIcon, TrashIcon } from '@lucide/vue';
import { computed, ref, shallowRef } from 'vue';
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from 'reka-ui';
import { useAsyncState, useConfirmDialog } from '@vueuse/core';

// ── DPUse Framework
import { AppError, formatNumberAsStorageSize, formatNumberAsStorageSizeParts, formatNumberAsWholeNumber, type StorageSizeParts } from '@dpuse/dpuse-shared';

// ── Local Framework
import { closeStoreForRemoval } from '@/services/storeUse';
import { resetWorkspaceStoreQueries } from '@/services/workspaceStore';
import { sessionIsAuthenticated } from '@/state/session';
import { TEXT } from './SessionDataPanel_.json';
import { viewportIsWide } from '@/state/device';
import { type AppFailure, raiseAppFailure, raiseFailure } from '@/state/errors';
import { clearBrowserStorage, clearCookies, clearLocalStorage, clearSessionStorage } from './_browserStorage';
import { dateLocaleId, localeId, t } from '@/state/locale';
import { forgetAllLoads, forgetStoreLoads } from '@/state/dataViewLoads';
import type { IndexedDatabaseSummary, OpfsItemSummary, OpfsItemTypeId } from './_browserStorage';
import { OTHER_SERVICE_CONFIGS, type OtherServiceId } from './_otherServices';
import { removeIndexedDatabase, removeOpfsItem, retrieveBrowserStorageSnapshot } from './_browserStorage';

// ── Static Components
import AccountDetail from './_components/AccountDetail.vue';
import ActivityDetail from './_components/ActivityDetail.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import ConnectionsDetail from './_components/ConnectionsDetail.vue';
import DialogHeader from '@/components/ui/dialog/DialogHeader.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import IconButton from '@/components/ui/action/IconButton.vue';
import ItemButton from '@/components/ui/action/ItemButton.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import ServiceDetail from './_components/ServiceDetail.vue';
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

// What DPUse keeps on its servers, and each other service that handles the user's data.
type HeldItem =
    | { id: 'account' | 'activity' | 'connections'; isDisabled: boolean; label: string; typeId: 'account' | 'activity' | 'connections' }
    | { id: string; isDisabled: boolean; label: string; serviceId: OtherServiceId; typeId: 'service' };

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
const GRIP_DOT_COUNT = 3; // As on the app's pane splitter.
const MINIMUM_SHOWN_SHARE = 0.001; // The smallest share one decimal place shows: 0.1%.
const MINIMUM_VISIBLE_USAGE_SHARE = 0.005; // Half of one percent, about 2px of a full-width bar.
const OVERVIEW_ID = 'overview';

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

const storedItems = computed<StoredItem[]>(() => {
    const { cookies, estimate, localStorageItems = [], sessionStorageItems = [] } = snapshot.value ?? {};
    const indexedDatabaseUsage = estimate?.indexedDatabaseUsage;
    return [
        { id: 'cookies', label: t(TEXT, 'cookies.label'), sizeText: cookies && formatSize(sumEntrySizes(cookies)) },
        { id: 'localStorage', label: t(TEXT, 'localStorage.label'), sizeText: formatSize(sumEntrySizes(localStorageItems)) },
        { id: 'sessionStorage', label: t(TEXT, 'sessionStorage.label'), sizeText: formatSize(sumEntrySizes(sessionStorageItems)) },
        { id: 'indexedDatabase', label: t(TEXT, 'indexedDatabase.label'), sizeText: indexedDatabaseUsage == null ? undefined : formatSize(indexedDatabaseUsage) },
        { id: 'opfs', label: t(TEXT, 'fileSystem.label'), sizeText: opfsUsage.value == null ? undefined : formatSize(opfsUsage.value) }
    ];
});

// ── Held Elsewhere ─ The account and its connections exist only while signed in, so a guest sees them disabled.
const dpuseItems = computed<HeldItem[]>(() => {
    const isGuest = sessionIsAuthenticated.value !== true;
    return [
        { id: 'account', isDisabled: isGuest, label: t(TEXT, 'account.label'), typeId: 'account' },
        { id: 'activity', isDisabled: false, label: t(TEXT, 'activity.label'), typeId: 'activity' },
        { id: 'connections', isDisabled: isGuest, label: t(TEXT, 'connections.label'), typeId: 'connections' }
    ];
});
const serviceItems = computed<HeldItem[]>(() =>
    OTHER_SERVICE_CONFIGS.map(({ id, label }) => ({ id: `service:${id}`, isDisabled: false, label, serviceId: id, typeId: 'service' }))
);
const heldItems = computed(() => [...dpuseItems.value, ...serviceItems.value]);
const heldItemSections = computed(() => [
    { id: 'dpuse', items: dpuseItems.value, label: t(TEXT, 'dpuse.label') },
    { id: 'otherServices', items: serviceItems.value, label: t(TEXT, 'otherServices.label') }
]);

// ── Selection ─ Until the user chooses, the overview shows where the screen has room for it beside the list. An item
// that has since been removed, or disabled by signing out, falls back the same way.
const selectedItemId = ref<string>();
const currentItemId = computed(() => {
    const itemId = selectedItemId.value;
    const isSelectable = itemId === OVERVIEW_ID || storedItems.value.some((item) => item.id === itemId) || heldItems.value.some((item) => item.id === itemId && !item.isDisabled);
    if (isSelectable) return itemId;
    return viewportIsWide.value ? OVERVIEW_ID : undefined;
});
const currentStoredItem = computed(() => storedItems.value.find((item) => item.id === currentItemId.value));
const currentHeldItem = computed(() => heldItems.value.find((item) => item.id === currentItemId.value));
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
                facts: [{ id: 'version', label: t(TEXT, 'version.label'), value: formatNumberAsWholeNumber(database.version, localeId.value) }],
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

const currentFacts = computed<Fact[]>(() => {
    const item = currentStoredItem.value;
    if (!item) return constructOverviewFacts();

    switch (item.id) {
        case 'cookies': {
            const cookies = snapshot.value?.cookies;
            return [
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: cookies ? formatNumberAsWholeNumber(cookies.length, localeId.value) : t(TEXT, 'unavailable.text') }
            ];
        }
        case 'localStorage':
        case 'sessionStorage': {
            const storageItems = (item.id === 'localStorage' ? snapshot.value?.localStorageItems : snapshot.value?.sessionStorageItems) ?? [];
            return [
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: formatNumberAsWholeNumber(storageItems.length, localeId.value) },
                { id: 'size', label: t(TEXT, 'size.label'), value: formatSize(sumEntrySizes(storageItems)) }
            ];
        }
        case 'indexedDatabase':
            return [
                { id: 'size', label: t(TEXT, 'size.label'), value: formatSize(snapshot.value?.estimate?.indexedDatabaseUsage) },
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: formatNumberAsWholeNumber(snapshot.value?.indexedDatabases.length ?? 0, localeId.value) }
            ];
        case 'opfs': {
            const opfsItems = snapshot.value?.opfsItems;
            return [
                { id: 'size', label: t(TEXT, 'size.label'), value: opfsItems ? formatSize(opfsUsage.value) : t(TEXT, 'unavailable.text') },
                { id: 'itemCount', label: t(TEXT, 'itemCount.label'), value: opfsItems ? formatNumberAsWholeNumber(opfsItems.length, localeId.value) : t(TEXT, 'unavailable.text') }
            ];
        }
    }
});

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
const decimalSeparator = computed(() => new Intl.NumberFormat(localeId.value).formatToParts(1.1).find((part) => part.type === 'decimal')?.value ?? '.');
const sizePaddingText = computed(() => `${decimalSeparator.value}0`);

const usageMeter = computed<UsageMeter | undefined>(() => {
    const { quota, usage } = snapshot.value?.estimate ?? {};
    if (quota == null || usage == null || quota <= 0) return;

    const share = Math.min(usage / quota, 1);
    return { share, text: t(TEXT, 'usage.text', { quota: formatSize(quota), share: formatShare(share), used: formatSize(usage) }) };
});

// Each kind of storage the list shows, in its order, with OPFS split into what keeps it. The last OPFS part is the rest
// of its total: the space the browser counts beyond the files themselves, and any file DPUse does not recognise.
const storageParts = computed<StoragePart[]>(() => {
    const { cookies, estimate, localStorageItems = [], opfsItems, sessionStorageItems = [] } = snapshot.value ?? {};
    const usage = estimate?.usage;
    const indexedDatabaseUsage = estimate?.indexedDatabaseUsage;
    const sumOpfsSizes = (typeIds: OpfsItemTypeId[]): number | undefined =>
        opfsItems && sumSizes(opfsItems.filter((opfsItem) => typeIds.includes(opfsItem.typeId)).map((opfsItem) => opfsItem.size));
    const keyValueParts: StoragePart[] = [
        { colorClass: 'bg-series-1', id: 'cookies', isOpfsPart: false, isUnavailable: !cookies, label: t(TEXT, 'cookies.label'), size: cookies && sumEntrySizes(cookies) },
        { colorClass: 'bg-series-2', id: 'localStorage', isOpfsPart: false, isUnavailable: false, label: t(TEXT, 'localStorage.label'), size: sumEntrySizes(localStorageItems) },
        {
            colorClass: 'bg-series-3',
            id: 'sessionStorage',
            isOpfsPart: false,
            isUnavailable: false,
            label: t(TEXT, 'sessionStorage.label'),
            size: sumEntrySizes(sessionStorageItems)
        }
    ];
    const knownOpfsParts: StoragePart[] = [
        { colorClass: 'bg-series-5', id: 'sqlite', isOpfsPart: true, isUnavailable: !opfsItems, label: t(TEXT, 'sqlitePool.label'), size: sumOpfsSizes(['sqlitePool']) },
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
            colorClass: 'bg-series-6',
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
                  colorClass: 'bg-series-4',
                  id: 'indexedDatabaseAndOther',
                  isOpfsPart: false,
                  isUnavailable: false,
                  label: t(TEXT, 'indexedDatabaseAndOther.label'),
                  size: opfsUsage.value == null ? undefined : Math.max(usage - opfsUsage.value, 0)
              }
            : { colorClass: 'bg-series-4', id: 'indexedDatabase', isOpfsPart: false, isUnavailable: false, label: t(TEXT, 'indexedDatabase.label'), size: indexedDatabaseUsage };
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
    selectedItemId.value = itemId;
    selectedEntryName.value = undefined;
}

function handleSelectEntry(entryName: string): void {
    selectedEntryName.value = entryName;
}

function handleBack(): void {
    selectedItemId.value = undefined;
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
                await resetWorkspaceStoreQueries(); // The database may have been a workspace store, whose work would otherwise still show.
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
    const formatter = new Intl.NumberFormat(localeId.value, { maximumFractionDigits: 1, minimumFractionDigits: 1, style: 'percent' });
    return share > 0 && share < MINIMUM_SHOWN_SHARE ? t(TEXT, 'share.small.text', { share: formatter.format(MINIMUM_SHOWN_SHARE) }) : formatter.format(share);
}

function formatSizeParts(size: number | undefined): StorageSizeParts | undefined {
    return formatNumberAsStorageSizeParts(size, 1, localeId.value);
}

function formatSize(size: number | undefined): string {
    return size == null ? t(TEXT, 'unknown.text') : formatNumberAsStorageSize(size, 1, localeId.value);
}

function formatDate(milliseconds: number | undefined): string {
    return milliseconds == null ? t(TEXT, 'unknown.text') : new Intl.DateTimeFormat(dateLocaleId.value, { dateStyle: 'medium', timeStyle: 'short' }).format(milliseconds);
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
    <DialogHeader class="flex-none" :icon="HardDriveIcon" :title="t(TEXT, 'manageData.title')" />

    <!-- Loading and Failure ─ Only before the first snapshot arrives. Later reads keep the last snapshot on
         screen. -->
    <BusyBar v-if="!snapshot && snapshotIsLoading" class="mx-4 mt-4" />
    <ErrorNotice v-else-if="!snapshot && retrievalFailure" class="m-4" :failures="[retrievalFailure]" @retry="handleRetrySnapshot" />

    <div v-else-if="snapshot" class="flex min-h-0 flex-1">
        <!-- List ─ Beside the details on a wide screen. On a narrow one it shows until an item is chosen. -->
        <div v-if="viewportIsWide || !currentItemId" class="flex min-w-0 flex-1 flex-col pl-4">
            <ScrollArea>
                <!-- 'contain-inline-size' stops the full length of a truncated label widening the scroll area, which grows
                     to fit its content's width and would then scroll the list sideways. -->
                <div class="flex flex-col gap-y-1 pt-3 pb-6 contain-inline-size">
                    <!-- In This Browser -->
                    <h3 class="text-sm font-semibold text-muted">{{ t(TEXT, 'browser.label') }}</h3>
                    <!-- Overview ─ Its size is the space used. -->
                    <ItemButton
                        :aria-current="currentItemId === OVERVIEW_ID ? 'true' : undefined"
                        class="flex items-center gap-x-3"
                        :is-active="currentItemId === OVERVIEW_ID && viewportIsWide"
                        @click="handleSelectItem(OVERVIEW_ID)"
                    >
                        <span class="min-w-0 flex-1 truncate">{{ t(TEXT, 'overview.label') }}</span>
                        <span v-if="snapshot.estimate?.usage != null" class="flex-none text-sm text-muted">{{ formatSize(snapshot.estimate.usage) }}</span>
                    </ItemButton>

                    <ItemButton
                        v-for="item in storedItems"
                        :key="item.id"
                        :aria-current="currentItemId === item.id ? 'true' : undefined"
                        class="flex items-center gap-x-3"
                        :is-active="currentItemId === item.id && viewportIsWide"
                        @click="handleSelectItem(item.id)"
                    >
                        <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
                        <span v-if="item.sizeText" class="flex-none text-sm text-muted">{{ item.sizeText }}</span>
                    </ItemButton>

                    <!-- Sent to DPUse and Shared With Other Services -->
                    <template v-for="section in heldItemSections" :key="section.id">
                        <h3 class="mt-6 text-sm font-semibold text-muted">{{ section.label }}</h3>
                        <ItemButton
                            v-for="item in section.items"
                            :key="item.id"
                            :aria-current="currentItemId === item.id ? 'true' : undefined"
                            :disabled="item.isDisabled"
                            :is-active="currentItemId === item.id && viewportIsWide"
                            @click="handleSelectItem(item.id)"
                        >
                            {{ item.label }}
                        </ItemButton>
                    </template>
                </div>
            </ScrollArea>
        </div>

        <!-- Details -->
        <div v-if="currentItemId" class="flex min-w-0 flex-1 flex-col px-4">
            <div class="flex h-12 flex-none items-center gap-x-1 border-b border-separator">
                <IconButton v-if="!viewportIsWide" :accessible-label="t(TEXT, 'back.aria')" size="sm" @click="handleBack">
                    <ArrowBigLeftIcon stroke-width="1.25" />
                </IconButton>
                <span class="min-w-0 truncate">{{ currentItemLabel }}</span>
            </div>

            <!-- Entries ─ Cookies, local storage and session storage, laid out as the encoding dialog lays out text over
                 records: the entries over the chosen entry's value, half the height each to start with. The bar between
                 them is dragged, or moved with the arrow keys, to give either more room, and each keeps at least a
                 fifth of the height. -->
            <template v-if="currentEntryStoreId">
                <div class="flex flex-none flex-col gap-y-3 py-4">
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
                        <ScrollArea>
                            <p v-if="currentEntries.length === 0" class="py-3 text-sm text-muted">{{ t(TEXT, 'entries.none.text') }}</p>
                            <!-- Each entry shows its name and size, and the start of its value, so an entry can be found
                                 without opening each one. -->
                            <div v-else class="flex flex-col gap-y-1 py-2 contain-inline-size">
                                <ItemButton
                                    v-for="entry in currentEntries"
                                    :key="entry.name"
                                    :aria-current="selectedEntryName === entry.name ? 'true' : undefined"
                                    class="flex flex-col gap-y-0.5"
                                    :is-active="selectedEntryName === entry.name"
                                    @click="handleSelectEntry(entry.name)"
                                >
                                    <span class="flex gap-x-3">
                                        <span class="min-w-0 flex-1 truncate">{{ entry.name }}</span>
                                        <span class="flex-none text-sm text-muted">{{ formatSize(entry.size) }}</span>
                                    </span>
                                    <span class="truncate font-mono text-xs text-muted">{{ entry.value }}</span>
                                </ItemButton>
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
                        <p v-else class="py-3 text-sm text-muted">{{ t(TEXT, 'entry.none.text') }}</p>
                    </SplitterPanel>
                </SplitterGroup>
            </template>

            <ScrollArea v-else>
                <div class="flex flex-col gap-y-5 pt-4 pb-6">
                    <ActivityDetail v-if="currentHeldItem?.typeId === 'activity'" />
                    <AccountDetail v-else-if="currentHeldItem?.typeId === 'account'" />
                    <ConnectionsDetail v-else-if="currentHeldItem?.typeId === 'connections'" />
                    <ServiceDetail v-else-if="currentHeldItem?.typeId === 'service'" :service-id="currentHeldItem.serviceId" />

                    <!-- Browser Items -->
                    <template v-else>
                        <dl v-if="currentStoredItem" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                            <template v-for="fact in currentFacts" :key="fact.id">
                                <dt class="text-muted">{{ fact.label }}</dt>
                                <dd class="break-all">{{ fact.value }}</dd>
                            </template>
                        </dl>

                        <!-- Overview Bars and Sizes ─ Grouped, so the sizes, which are the bars' legend, sit as close to
                             the bars as their rows sit to each other. -->
                        <div v-else class="flex flex-col gap-y-2">
                            <!-- Usage Bars ─ The first shows how full the space allowed is. The second stretches the
                                 space used across the full width, so its parts can be told apart even when the space
                                 used is a small share. The list under them names each part's colour. -->
                            <div v-if="usageMeter" class="flex flex-col gap-y-4">
                                <div class="flex flex-col gap-y-1.5">
                                    <p class="text-sm">{{ usageMeter.text }}</p>
                                    <div aria-hidden="true" class="h-2 overflow-hidden rounded-full bg-meter-free">
                                        <div class="h-full rounded-full bg-meter-used" :style="{ width: usageMeter.share > 0 ? `max(${usageMeter.share * 100}%, 0.5rem)` : '0' }" />
                                    </div>
                                </div>

                                <div v-if="usageParts.length > 0" class="flex flex-col gap-y-1.5">
                                    <p class="text-sm">{{ t(TEXT, 'usageParts.label') }}</p>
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
                            </div>

                            <!-- Overview Sizes ─ Also the legend of both bars. A size's number and unit are separate
                                 columns, and a size in bytes is padded with a hidden decimal, so the decimal points
                                 line up. Numbers and shares are right-aligned, with digits of one width. The swatches
                                 stay in one column, so a row with no colour keeps the swatch's space, and only the
                                 names of OPFS's parts are indented. Every column fits its content, so the sizes sit
                                 just after the longest name. A name whose storage has an item in the list opens that
                                 item's details. OPFS's parts open nothing, because its total does. -->
                            <dl class="grid grid-cols-[repeat(4,auto)] justify-start gap-x-4 gap-y-2 text-sm">
                                <template v-for="fact in currentFacts" :key="fact.id">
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
                    </template>
                </div>
            </ScrollArea>

            <!-- Footer ─ The panel's clear button, fixed at the bottom so it stays in view however far the panel scrolls.
                 A store with nothing in it keeps its button, disabled. -->
            <div v-if="currentEntryStoreId || currentItemIsOverview" class="flex flex-none justify-end border-t border-separator py-4">
                <RectangleButton
                    v-if="currentEntryStoreId"
                    class="focus-visible:-outline-offset-2"
                    :disabled="removalIsInProgress || currentEntries.length === 0"
                    variant="destructive"
                    @click="handleClearEntries"
                >
                    {{ t(TEXT, CLEAR_LABEL_KEYS[currentEntryStoreId]) }}
                </RectangleButton>
                <RectangleButton v-else class="focus-visible:-outline-offset-2" :disabled="removalIsInProgress" variant="destructive" @click="handleClearAll">
                    {{ t(TEXT, 'clearAll.label') }}
                </RectangleButton>
            </div>
        </div>
    </div>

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
