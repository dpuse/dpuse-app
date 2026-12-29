<script setup lang="ts">
// Shows the events of the given types that DPUse has recorded about the user's use of the app. A chart shows how many
// were recorded each day and chooses a period, the types can be shown or left out, and the list under them starts at
// the newest event and reads older ones as the user scrolls. An event store cannot be read from the middle, so the
// chart, not the scroll bar, is how the user reaches a day further back. Selecting an event shows every field kept for
// it, so nothing recorded is hidden from the user.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { useVirtualizer } from '@tanstack/vue-virtual';
import { type ComponentPublicInstance, computed, ref, shallowRef, watch } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { sessionIsAuthenticated } from '@/state/session';
import { TEXT } from './ActivityEventList_.json';
import { useManageTrailLevel } from '@/features/session/_manage/manageSection';
import { type ActivityDay, type ActivityEvent, type ActivityPeriod, TONE_IDS, TONE_LABEL_CLASSES, TONE_MARK_CLASSES, type ToneId, TYPE_TONE_IDS } from './activityEvent';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { dateLocaleId, localeId, t } from '@/state/locale';
import { retrieveTelemetryEventCounts, retrieveTelemetryEvents, type TelemetryEvent, type TelemetryEventFilter, type TelemetryEventTypeId } from '../_telemetryQuery';

// ── Static Components
import ActivityEventDetail from './ActivityEventDetail.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import Checkbox from '@/components/ui/action/Checkbox.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import EventVolumeChart from './EventVolumeChart.vue';
import MasterDetailPanel from '@/components/ui/MasterDetailPanel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A row of the list, placed by how far down the list it is drawn. The row after the last event read has no event, and
// says that older ones are being read.
interface ActivityRow {
    activityEvent: ActivityEvent | undefined;
    index: number;
    start: number;
}

interface TypeFilter {
    countText: string;
    id: TelemetryEventTypeId;
    isSelected: boolean;
    label: string;
    markClasses: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TYPE_LABEL_KEYS: Record<TelemetryEventTypeId, keyof typeof TEXT> = {
    error: 'error.label',
    interaction: 'interaction.label',
    page: 'page.label',
    performance: 'performance.label'
};
const KEPT_DAY_COUNT = 30; // Events are kept this long, so the chart starts this many days back.
const ROW_HEIGHT_PX = 36; // A row on one line, before it is measured. A narrow list's rows take two lines.
const READ_AHEAD_ROW_COUNT = 20; // Older events are read once the user is this close to the last one read.
// The columns of a row and of the header over them, in a list wide enough for one line: the time, the type, the summary.
const COLUMN_CLASSES = '@md:grid-cols-[9.5rem_7rem_minmax(0,1fr)]';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { typeIds } = defineProps<{ typeIds: TelemetryEventTypeId[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Counts ─ Read once as the list opens, for each hour, with the time they were read. The days, the totals and the
// length of any list are worked out from them, so choosing a period or a type counts nothing again. Hours, because a
// day in the user's time zone seldom starts when a day in the store's does.
const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadCounts,
    isLoading: countsAreLoading,
    state: eventCount
} = useAsyncState(
    async () => {
        const endTime = new Date().toISOString();
        const counts = await retrieveTelemetryEventCounts(typeIds, endTime);
        retrievalFailure.value = undefined;
        return { counts, endTime };
    },
    undefined,
    {
        onError: (error) => {
            retrievalFailure.value = raiseFailure(new AppError('Failed to count your activity.', 'dpuse-app.ActivityEventList.loadCounts', { cause: error }));
        }
    }
);

// ── Filter ─ Every type and every day to start with.
const selectedTypeIds = ref<TelemetryEventTypeId[]>([...typeIds]);
const selectedPeriod = ref<ActivityPeriod>();
const typeFilters = computed<TypeFilter[]>(() =>
    typeIds.map((typeId) => ({
        countText: new Intl.NumberFormat(localeId.value).format(establishCount([typeId], undefined)),
        id: typeId,
        isSelected: selectedTypeIds.value.includes(typeId),
        label: t(TEXT, TYPE_LABEL_KEYS[typeId]),
        markClasses: TONE_MARK_CLASSES[TYPE_TONE_IDS[typeId]]
    }))
);
// The chart shows the types chosen, so taking a type out takes its colour out of every bar.
const activityDays = computed<ActivityDay[]>(() => {
    const endTime = eventCount.value?.endTime;
    if (endTime == null) return [];
    const formatter = new Intl.DateTimeFormat(dateLocaleId.value, { day: 'numeric', month: 'short' });
    const lastDay = new Date(endTime);
    return Array.from({ length: KEPT_DAY_COUNT + 1 }, (_, index) => {
        const day = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate() - KEPT_DAY_COUNT + index);
        const id = constructDayId(day);
        const counts = Object.fromEntries(TONE_IDS.map((toneId) => [toneId, establishToneCount(toneId, id)])) as Record<ToneId, number>;
        return { counts, id, label: formatter.format(day), total: TONE_IDS.reduce((sum, toneId) => sum + counts[toneId], 0) };
    });
});
const totalCount = computed(() => establishCount(typeIds, undefined));
const shownCount = computed(() => establishCount(selectedTypeIds.value, selectedPeriod.value));
const countText = computed(() => {
    const formatter = new Intl.NumberFormat(localeId.value);
    return t(TEXT, totalCount.value === 1 ? 'showing.one.text' : 'showing.other.text', { shown: formatter.format(shownCount.value), total: formatter.format(totalCount.value) });
});
// Unset until the counts arrive, and while no type is chosen, when there is nothing to read.
const eventFilter = computed<TelemetryEventFilter | undefined>(() => {
    const endTime = eventCount.value?.endTime;
    if (endTime == null || selectedTypeIds.value.length === 0) return undefined;
    const period = selectedPeriod.value;
    if (period == null) return { endTime, typeIds: selectedTypeIds.value };
    const periodEndTime = constructDayStart(period.endDayId, 1).toISOString();
    return { endTime: periodEndTime < endTime ? periodEndTime : endTime, startTime: constructDayStart(period.startDayId, 0).toISOString(), typeIds: selectedTypeIds.value };
});

// ── Events ─ Each page is added to the ones already shown. A page starts at the time of the oldest event shown, so it
// may bring that event and others of the same time again, and those are left out.
const events = shallowRef<TelemetryEvent[]>([]);
const pageIsLoading = ref(false);
const isLastPage = ref(false);
const activityEvents = computed<ActivityEvent[]>(() => events.value.map((event, index) => constructActivityEvent(event, index)));
const hasOlderEvents = computed(() => !isLastPage.value && events.value.length < shownCount.value);

// ── Rows ─ Only the rows in view are drawn. One more than the events read while there are older ones, for the row that
// says they are being read.
const scrollElement = shallowRef<HTMLElement | null>(null);
const virtualizer = useVirtualizer(
    computed(() => ({
        count: activityEvents.value.length + (hasOlderEvents.value ? 1 : 0),
        estimateSize: (): number => ROW_HEIGHT_PX,
        getScrollElement: (): HTMLElement | null => scrollElement.value,
        overscan: 8
    }))
);
const activityRows = computed<ActivityRow[]>(() =>
    virtualizer.value.getVirtualItems().map((virtualRow) => ({ activityEvent: activityEvents.value[virtualRow.index], index: virtualRow.index, start: virtualRow.start }))
);
const listHeight = computed(() => `${String(virtualizer.value.getTotalSize())}px`);

// ── Selection
const selectedEventId = ref<string>();
const selectedActivityEvent = computed(() => activityEvents.value.find((activityEvent) => activityEvent.id === selectedEventId.value));
// The open event is a crumb in the dialog's trail, named by its type, and the crumb before it closes the event.
useManageTrailLevel(
    1,
    () => selectedActivityEvent.value && { id: selectedActivityEvent.value.id, label: selectedActivityEvent.value.typeLabel },
    () => {
        selectedEventId.value = undefined;
    }
);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A new choice of types or period is a new list, read from its newest event. Immediate, because the counts may be back
// before this runs.
watch(
    eventFilter,
    () => {
        events.value = [];
        isLastPage.value = false;
        pageIsLoading.value = false;
        selectedEventId.value = undefined;
        void loadPage();
    },
    { immediate: true }
);

// Older events are read as the user nears the last one read, and again after each page while the list is still short
// of the foot of the screen.
watch([activityRows, pageIsLoading], () => {
    const lastRow = activityRows.value.at(-1);
    if (lastRow != null && lastRow.index >= events.value.length - READ_AHEAD_ROW_COUNT) void loadPage();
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

function handleSelectEvent(eventId: string, openDetail: () => void): void {
    selectedEventId.value = eventId;
    openDetail(); // Shows the detail again when the user closed it and selects the same event.
}

// Each row is measured as it is drawn, because a narrow list's rows take two lines.
function handleMeasureRow(element: ComponentPublicInstance | Element | null): void {
    if (element == null || element instanceof Element) virtualizer.value.measureElement(element);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Reads the page after the events shown. Does nothing while a page is being read, when there is none left to read, or
// after a failure, which the user retries from its notice.
async function loadPage(): Promise<void> {
    const filter = eventFilter.value;
    if (filter == null || pageIsLoading.value || !hasOlderEvents.value || retrievalFailure.value != null) return;
    const before = events.value.at(-1)?._time;
    pageIsLoading.value = true;
    try {
        const page = await retrieveTelemetryEvents(filter, before);
        if (filter !== eventFilter.value) return; // The user has left this filter, so its page is dropped.
        const shownAtBefore = new Set(events.value.filter((event) => event._time === before).map((event) => JSON.stringify(event)));
        const olderEvents = page.filter((event) => event._time !== before || !shownAtBefore.has(JSON.stringify(event)));
        isLastPage.value = olderEvents.length === 0;
        events.value = [...events.value, ...olderEvents];
    } catch (error) {
        if (filter === eventFilter.value)
            retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your activity.', 'dpuse-app.ActivityEventList.loadPage', { cause: error }));
    } finally {
        if (filter === eventFilter.value) pageIsLoading.value = false;
    }
}

function constructActivityEvent(event: TelemetryEvent, index: number): ActivityEvent {
    const typeId = typeof event.typeId === 'string' ? event.typeId : '';
    const knownTypeId = typeIds.find((id) => id === typeId);
    const timeFormat: Intl.DateTimeFormatOptions = { day: 'numeric', hour: '2-digit', minute: '2-digit', month: 'short', second: '2-digit' };
    return {
        fields: constructFields(event),
        id: `${event._time}-${String(index)}`, // Two events can share a time, so the position keeps the id unique.
        summaryText: constructSummaryText(event, typeId),
        timeText: new Intl.DateTimeFormat(dateLocaleId.value, timeFormat).format(new Date(event._time)),
        toneId: knownTypeId == null ? 'performance' : TYPE_TONE_IDS[knownTypeId],
        typeLabel: knownTypeId == null ? typeId : t(TEXT, TYPE_LABEL_KEYS[knownTypeId])
    };
}

// The day a time falls on in the user's own time zone, as 'YYYY-MM-DD'.
function constructDayId(time: Date): string {
    return [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

// Midnight at the start of the given day in the user's own time zone, or of a day that many days after it.
function constructDayStart(dayId: string, dayOffset: number): Date {
    const [year = 0, month = 1, day = 1] = dayId.split('-').map(Number);
    return new Date(year, month - 1, day + dayOffset);
}

// How many events of the given types were counted, in the given period or in every day kept.
function establishCount(countedTypeIds: TelemetryEventTypeId[], period: ActivityPeriod | undefined): number {
    const counts = eventCount.value?.counts ?? [];
    return counts
        .filter((count) => countedTypeIds.includes(count.typeId))
        .filter((count) => period == null || (constructDayId(new Date(count._time)) >= period.startDayId && constructDayId(new Date(count._time)) <= period.endDayId))
        .reduce((sum, count) => sum + count.count, 0);
}

// How many events of the chosen types with the given tone were counted on the given day.
function establishToneCount(toneId: ToneId, dayId: string): number {
    const toneTypeIds = selectedTypeIds.value.filter((typeId) => TYPE_TONE_IDS[typeId] === toneId);
    return establishCount(toneTypeIds, { endDayId: dayId, startDayId: dayId });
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
    <div class="flex flex-[1_0_auto] flex-col gap-y-3" data-region="ActivityEventList">
        <p class="px-4 text-sm text-muted">{{ t(TEXT, sessionIsAuthenticated ? 'intro.signedIn.text' : 'intro.guest.text') }}</p>

        <BusyBar v-if="countsAreLoading && !eventCount" class="mx-4" />
        <ErrorNotice v-else-if="retrievalFailure" class="mx-4" :failures="[retrievalFailure]" @retry="handleRetry" />

        <template v-else>
            <!-- Filter ─ Each type's mark is the colour of its events in the chart and the list, so the filter is their
                 legend too. A type with no events keeps its place, with a count of 0. -->
            <div class="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 text-sm">
                <fieldset class="flex flex-wrap gap-x-5 gap-y-1">
                    <legend class="sr-only">{{ t(TEXT, 'type.legend.label') }}</legend>
                    <label v-for="filter in typeFilters" :key="filter.id" class="flex items-start gap-x-1.5" :data-type="filter.id">
                        <Checkbox :model-value="filter.isSelected" @update:model-value="handleToggleType(filter.id)" />
                        <span aria-hidden="true" class="mt-[calc((1lh-0.5rem)/2)] size-2 flex-none rounded-full" :class="filter.markClasses" />
                        <span>{{ filter.label }}</span>
                        <span class="text-muted tabular-nums">{{ filter.countText }}</span>
                    </label>
                </fieldset>
                <span aria-live="polite" class="ml-auto text-muted" data-count>{{ countText }}</span>
            </div>

            <EventVolumeChart v-model:period="selectedPeriod" class="px-4" :days="activityDays" />

            <!-- Events ─ The list beside the selected event's detail, or under it as a sheet on a narrow screen. The
                 empty 'detail-summary' slot is what makes the detail a sheet there. The panel fills the room under the
                 chart and is never shorter than 20rem. Where that is more than the room, the page around it scrolls. -->
            <MasterDetailPanel class="min-h-0 flex-[1_0_20rem] border-t border-separator" :selected-item="selectedActivityEvent">
                <template #master="{ openDetail }">
                    <p v-if="totalCount === 0" class="px-4 pt-3 text-sm">{{ t(TEXT, 'none.text') }}</p>
                    <p v-else-if="shownCount === 0" class="px-4 pt-3 text-sm">{{ t(TEXT, 'none.filtered.text') }}</p>

                    <div v-else class="@container flex min-h-0 flex-1 flex-col">
                        <!-- Column Header ─ Only over a list wide enough for one line a row. The rows name their own
                             parts to a screen reader, so the header is for the eye alone. -->
                        <div
                            aria-hidden="true"
                            class="hidden h-10 flex-none items-center gap-x-3 border-b border-separator bg-backdrop px-4 text-xs font-medium text-muted @md:grid"
                            :class="COLUMN_CLASSES"
                        >
                            <span>{{ t(TEXT, 'time.label') }}</span>
                            <span>{{ t(TEXT, 'type.label') }}</span>
                            <span>{{ t(TEXT, 'summary.label') }}</span>
                        </div>

                        <!-- Rows ─ Each is placed by its distance down a list as tall as the events read so far. A
                             narrow list puts the type and the time on one line and the summary under them. -->
                        <ScrollArea
                            class="flex-1"
                            parent-can-scroll
                            :scroll-area-padding-bottom="24"
                            :scroll-area-padding-left="8"
                            :scroll-area-padding-right="8"
                            :scroll-area-padding-top="4"
                            @initialised="handleInitialiseScrollArea"
                        >
                            <ul :aria-label="t(TEXT, 'list.aria')" class="relative" :style="{ height: listHeight }">
                                <li
                                    v-for="row in activityRows"
                                    :key="row.index"
                                    :ref="handleMeasureRow"
                                    class="absolute inset-x-0 top-0"
                                    :data-index="row.index"
                                    :style="{ transform: `translateY(${row.start}px)` }"
                                >
                                    <button
                                        v-if="row.activityEvent"
                                        :aria-current="row.activityEvent.id === selectedEventId ? 'true' : undefined"
                                        class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md p-2 text-left text-sm focus-visible:-outline-offset-2"
                                        :class="[COLUMN_CLASSES, row.activityEvent.id === selectedEventId ? 'state-selected hover:state-selected-hover' : 'hover:state-hover-row']"
                                        type="button"
                                        @click="handleSelectEvent(row.activityEvent.id, openDetail)"
                                    >
                                        <span class="flex items-center gap-x-2" :class="TONE_LABEL_CLASSES[row.activityEvent.toneId]">
                                            <span aria-hidden="true" class="size-2 flex-none rounded-full" :class="TONE_MARK_CLASSES[row.activityEvent.toneId]" />
                                            {{ row.activityEvent.typeLabel }}
                                        </span>
                                        <span class="text-muted tabular-nums @md:-order-1">{{ row.activityEvent.timeText }}</span>
                                        <span class="col-span-2 truncate text-muted @md:col-span-1 @md:text-content">{{ row.activityEvent.summaryText }}</span>
                                    </button>
                                    <p v-else class="p-2 text-sm text-muted" data-loading>{{ t(TEXT, 'older.loading.text') }}</p>
                                </li>
                            </ul>
                        </ScrollArea>
                    </div>
                </template>

                <template #detail="{ item }">
                    <ActivityEventDetail :activity-event="item" />
                </template>
                <template #detail-summary />
                <template #no-selection>
                    <p class="text-center text-sm text-muted">{{ t(TEXT, 'noSelection.text') }}</p>
                </template>
            </MasterDetailPanel>
        </template>
    </div>
</template>
