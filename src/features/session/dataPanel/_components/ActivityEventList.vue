<script setup lang="ts">
// Shows the events of the given types that DPUse has recorded about the user's use of the app, newest first. The list
// counts the events of each type first, so it knows its length, then reads only the ranges scrolled into view, so a
// long history is never read whole. The types can be shown or left out, and each has its own colour. Each event opens
// to show every field kept for it, so nothing recorded is hidden from the user.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { type ComponentPublicInstance, computed, ref, shallowRef, watch } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { sessionIsAuthenticated } from '@/state/session';
import { TEXT } from './ActivityEventList_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { type DataSource, useDataWindow } from '@/composables/useDataWindow';
import { dateLocaleId, localeId, t } from '@/state/locale';
import { retrieveTelemetryEventCounts, retrieveTelemetryEvents, type TelemetryEvent, type TelemetryEventTypeId } from '../_telemetryQuery';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import Checkbox from '@/components/ui/action/Checkbox.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A row of the list. The event is missing while its range is being read.
interface ActivityRow {
    event: ActivityEvent | undefined;
    index: number; // The event's place in the whole list, which names its row to the list as it is measured.
    start: number; // How far down the list the row is drawn, in pixels.
}

interface ActivityEvent {
    fields: { name: string; value: string }[];
    summaryText: string;
    timeText: string;
    toneClasses: string;
    typeLabel: string;
}

interface TypeFilter {
    countText: string;
    id: TelemetryEventTypeId;
    isSelected: boolean;
    label: string;
    swatchClasses: string;
}

type ToneId = 'activity' | 'error' | 'performance';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TYPE_LABEL_KEYS: Record<TelemetryEventTypeId, keyof typeof TEXT> = {
    error: 'error.label',
    interaction: 'interaction.label',
    page: 'page.label',
    performance: 'performance.label'
};
// What the user did is green, what went wrong is red and what was measured is grey. Each row also names its type, so
// the colour is never the only way to tell them apart.
const TYPE_TONE_IDS: Record<TelemetryEventTypeId, ToneId> = { error: 'error', interaction: 'activity', page: 'activity', performance: 'performance' };
const TONE_ROW_CLASSES: Record<ToneId, string> = { activity: 'bg-success', error: 'bg-danger', performance: 'bg-zinc-50 dark:bg-zinc-300/10' };
// A swatch takes its tone's border colour, because a row's pale fill is too faint to see at a swatch's size.
const TONE_SWATCH_CLASSES: Record<ToneId, string> = { activity: 'bg-success-border', error: 'bg-danger-border', performance: 'bg-zinc-300 dark:bg-zinc-500' };
const ROW_HEIGHT_PX = 52; // A closed row and the gap under it. An open row is measured.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { typeIds } = defineProps<{ typeIds: TelemetryEventTypeId[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Counts ─ Read once as the list opens, with the time they were read. Every range is read as of that time. Using
// the list records events of its own, and without the time they would push the events already counted down the list.
const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadCounts,
    isLoading: countsAreLoading,
    state: eventCount
} = useAsyncState(
    async () => {
        const before = new Date().toISOString();
        const counts = await retrieveTelemetryEventCounts({ before, typeIds });
        retrievalFailure.value = undefined;
        return { before, counts };
    },
    undefined,
    {
        onError: (error) => {
            retrievalFailure.value = raiseFailure(new AppError('Failed to count your activity.', 'dpuse-app.ActivityEventList.loadCounts', { cause: error }));
        }
    }
);

// ── Filter ─ Every type to start with.
const selectedTypeIds = ref<TelemetryEventTypeId[]>([...typeIds]);
const typeFilters = computed<TypeFilter[]>(() =>
    typeIds.map((typeId) => ({
        countText: new Intl.NumberFormat(localeId.value).format(establishCount([typeId])),
        id: typeId,
        isSelected: selectedTypeIds.value.includes(typeId),
        label: t(TEXT, TYPE_LABEL_KEYS[typeId]),
        swatchClasses: TONE_SWATCH_CLASSES[TYPE_TONE_IDS[typeId]]
    }))
);
const totalCount = computed(() => establishCount(typeIds));
const shownCount = computed(() => establishCount(selectedTypeIds.value));
const countText = computed(() => {
    const formatter = new Intl.NumberFormat(localeId.value);
    return t(TEXT, totalCount.value === 1 ? 'showing.one.text' : 'showing.other.text', { shown: formatter.format(shownCount.value), total: formatter.format(totalCount.value) });
});

// ── Rows ─ A new source for each choice of types and each count, which empties the ranges read for the one before. A
// range that fails is shown in place of the list and resolves empty, because the data window only logs a rejection.
const scrollElement = shallowRef<HTMLElement | null>(null);
const dataSource = computed<DataSource<TelemetryEvent>>(() => {
    const before = eventCount.value?.before;
    const filter = { before: before ?? '', typeIds: selectedTypeIds.value };
    return {
        getRows: async (startRow, endRow): Promise<{ rows: TelemetryEvent[] }> => {
            if (before == null || endRow <= startRow) return { rows: [] };
            try {
                return { rows: await retrieveTelemetryEvents(filter, startRow, endRow - startRow) };
            } catch (error) {
                retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your activity.', 'dpuse-app.ActivityEventList.getRows', { cause: error }));
                return { rows: [] };
            }
        },
        rowCount: shownCount.value
    };
});
const { getRow, measureElement, totalSize, virtualRows } = useDataWindow<TelemetryEvent>({
    dataSource: () => dataSource.value,
    estimateSize: () => ROW_HEIGHT_PX,
    scrollElement
});
const activityRows = computed<ActivityRow[]>(() =>
    virtualRows.value.map((virtualRow) => {
        const event = getRow(virtualRow.index);
        return { event: event && constructActivityEvent(event), index: virtualRow.index, start: virtualRow.start };
    })
);

// ── Open Events ─ Held by each event's place in the list, because a row scrolled out of view is no longer drawn and
// would come back closed.
const openEventIndexes = ref(new Set<number>());

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A place in the list belongs to another event once the types or the counts change, so every event closes.
watch(dataSource, () => {
    openEventIndexes.value = new Set();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleInitialiseScrollArea(element: HTMLElement): void {
    scrollElement.value = element;
}

function handleRetry(): void {
    void loadCounts();
}

function handleToggleType(typeId: TelemetryEventTypeId): void {
    const isSelected = selectedTypeIds.value.includes(typeId);
    selectedTypeIds.value = typeIds.filter((id) => (id === typeId ? !isSelected : selectedTypeIds.value.includes(id)));
}

function handleToggleEvent(index: number, event: Event): void {
    const isOpen = (event.target as HTMLDetailsElement).open;
    if (isOpen === openEventIndexes.value.has(index)) return;
    const indexes = new Set(openEventIndexes.value);
    if (isOpen) indexes.add(index);
    else indexes.delete(index);
    openEventIndexes.value = indexes;
}

// Each row is measured as it is drawn, because one that is open is taller than the rest.
function handleMeasureRow(element: ComponentPublicInstance | Element | null): void {
    if (element == null || element instanceof Element) measureElement(element);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructActivityEvent(event: TelemetryEvent): ActivityEvent {
    const typeId = typeof event.typeId === 'string' ? event.typeId : '';
    const knownTypeId = typeIds.find((id) => id === typeId);
    return {
        fields: constructFields(event),
        summaryText: constructSummaryText(event, typeId),
        timeText: new Intl.DateTimeFormat(dateLocaleId.value, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(event._time)),
        toneClasses: TONE_ROW_CLASSES[knownTypeId == null ? 'performance' : TYPE_TONE_IDS[knownTypeId]],
        typeLabel: knownTypeId == null ? typeId : t(TEXT, TYPE_LABEL_KEYS[knownTypeId])
    };
}

// How many events of the given types were counted. A type with no events has no count.
function establishCount(countedTypeIds: TelemetryEventTypeId[]): number {
    const counts = eventCount.value?.counts ?? [];
    return counts.filter((count) => countedTypeIds.includes(count.typeId)).reduce((sum, count) => sum + count.count, 0);
}

// Every field the event has a value for. Axiom's own fields, which start with '_', are left out except the time, which
// the row already shows.
function constructFields(event: TelemetryEvent): ActivityEvent['fields'] {
    return Object.entries(event)
        .filter(([name, value]) => !name.startsWith('_') && value != null && value !== '')
        .map(([name, value]) => ({ name, value: typeof value === 'string' ? value : JSON.stringify(value) }))
        .toSorted((field1, field2) => field1.name.localeCompare(field2.name));
}

function constructSummaryText(event: TelemetryEvent, typeId: string): string {
    switch (typeId) {
        case 'error': {
            const errors = event.errors;
            const message: unknown = Array.isArray(errors) ? (errors[0] as { message?: unknown } | undefined)?.message : undefined;
            return typeof message === 'string' ? message : '';
        }
        case 'performance': {
            const name = typeof event.name === 'string' ? event.name : '';
            const value = typeof event.perfValue === 'number' ? new Intl.NumberFormat(localeId.value, { maximumFractionDigits: 2 }).format(event.perfValue) : '';
            return t(TEXT, 'performance.text', { name, value });
        }
        default:
            return typeof event.url === 'string' ? event.url : '';
    }
}
</script>

<template>
    <div class="flex min-h-0 flex-1 flex-col gap-y-3" data-region="ActivityEventList">
        <p class="px-4 text-sm text-muted">{{ t(TEXT, sessionIsAuthenticated ? 'intro.signedIn.text' : 'intro.guest.text') }}</p>

        <BusyBar v-if="countsAreLoading && !eventCount" class="mx-4" />
        <ErrorNotice v-else-if="retrievalFailure" class="mx-4" :failures="[retrievalFailure]" @retry="handleRetry" />

        <template v-else>
            <!-- Filter ─ Each type's swatch is the colour of its rows, so the filter is the list's legend too. A type
                 with no events keeps its place, with a count of 0. -->
            <div class="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 text-sm">
                <fieldset class="flex flex-wrap gap-x-5 gap-y-1">
                    <legend class="sr-only">{{ t(TEXT, 'type.legend.label') }}</legend>
                    <label v-for="filter in typeFilters" :key="filter.id" class="flex items-start gap-x-1.5" :data-type="filter.id">
                        <Checkbox :model-value="filter.isSelected" @update:model-value="handleToggleType(filter.id)" />
                        <span aria-hidden="true" class="mt-[calc((1lh-0.75rem)/2)] size-3 flex-none rounded-sm" :class="filter.swatchClasses" />
                        <span>{{ filter.label }}</span>
                        <span class="text-muted tabular-nums">{{ filter.countText }}</span>
                    </label>
                </fieldset>
                <span aria-live="polite" class="ml-auto text-muted" data-count>{{ countText }}</span>
            </div>

            <p v-if="totalCount === 0" class="px-4 text-sm">{{ t(TEXT, 'none.text') }}</p>
            <p v-else-if="shownCount === 0" class="px-4 text-sm">{{ t(TEXT, 'none.filtered.text') }}</p>

            <!-- Events ─ Only the rows in view are drawn, each placed by its distance down a list as tall as every
                 event together, so the scroll bar shows the whole history. A row is a native disclosure, so the
                 keyboard and screen readers open each event with no extra code. -->
            <ScrollArea
                v-else
                class="flex-1 border-t border-separator"
                :scroll-area-padding-bottom="24"
                :scroll-area-padding-left="16"
                :scroll-area-padding-top="12"
                @initialised="handleInitialiseScrollArea"
            >
                <ul :aria-label="t(TEXT, 'list.aria')" class="relative" :style="{ height: `${totalSize}px` }">
                    <li
                        v-for="row in activityRows"
                        :key="row.index"
                        :ref="handleMeasureRow"
                        class="absolute inset-x-0 top-0 pb-1"
                        :data-index="row.index"
                        :style="{ transform: `translateY(${row.start}px)` }"
                    >
                        <details
                            v-if="row.event"
                            class="rounded-md"
                            :class="row.event.toneClasses"
                            :open="openEventIndexes.has(row.index)"
                            @toggle="handleToggleEvent(row.index, $event)"
                        >
                            <summary class="flex cursor-pointer flex-col rounded-md px-2 py-1 text-sm hover:state-hover focus-visible:-outline-offset-2 active:state-press">
                                <span class="flex gap-x-3">
                                    <span class="flex-none font-medium">{{ row.event.typeLabel }}</span>
                                    <span class="min-w-0 flex-1 truncate text-right text-muted">{{ row.event.timeText }}</span>
                                </span>
                                <!-- Summary ─ Cut to one line, and a line high even when empty, so every closed row is one
                                     height. The whole of it is among the fields the row opens to show. -->
                                <span class="min-h-lh truncate text-muted">{{ row.event.summaryText }}</span>
                            </summary>
                            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 px-2 pt-1 pb-2 font-mono text-xs">
                                <template v-for="field in row.event.fields" :key="field.name">
                                    <dt class="text-muted">{{ field.name }}</dt>
                                    <dd class="break-all">{{ field.value }}</dd>
                                </template>
                            </dl>
                        </details>
                        <!-- Placeholder ─ Stands for an event whose range is still being read. -->
                        <div v-else class="h-12 rounded-md bg-surface-muted" data-placeholder />
                    </li>
                </ul>
            </ScrollArea>
        </template>
    </div>
</template>
