<script setup lang="ts">
// Shows the events Hanko has recorded about the user signing in, laid out as Axiom's stored events are: a chart that
// chooses a period, a filter by type, and a list beside the selected event's detail. A user has few of these events, so
// they are read all at once, and the counts, the chart and the list are worked out from them.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, ref, shallowRef, watch } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './AuditLogList_.json';
import { useManageTrailLevel } from '@/features/session/_manage/manageSection';
import { type ActivityDay, type ActivityEvent, type ActivityPeriod, type EventLegendItem, TONE_IDS, TONE_LABEL_CLASSES, TONE_MARK_CLASSES, type ToneId } from './activityEvent';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { AUDIT_LOG_GROUP_IDS, AUDIT_LOG_GROUP_TONE_IDS, AUDIT_LOG_TYPE_CONFIGS, type AuditLogGroupId } from './auditLogType';
import { type AuditLog, retrieveAuditLogs } from '../_auditLogQuery';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import ActivityEventDetail from './ActivityEventDetail.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import EventLegend from './EventLegend.vue';
import EventVolumeChart from './EventVolumeChart.vue';
import MasterDetailPanel from '@/components/ui/MasterDetailPanel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// An event as the list and its detail show it, with what it is filtered by.
interface AuditLogEvent extends ActivityEvent {
    dayId: string;
    groupId: AuditLogGroupId;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const GROUP_LABEL_KEYS: Record<AuditLogGroupId, keyof typeof TEXT> = {
    accountChange: 'accountChange.label',
    failure: 'failure.label',
    signIn: 'signIn.label',
    signOut: 'signOut.label'
};
const SHOWN_DAY_COUNT = 30; // As many days back as Axiom's chart, so the two can be compared.
// The columns of a row and of the header over them, in a list wide enough for one line: the time, the event, the
// address.
const COLUMN_CLASSES = '@md:grid-cols-[9.5rem_minmax(0,1fr)_8rem]';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Audit Logs ─ Read once as the list opens, with the time they were read, which is the chart's last day.
const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadAuditLogs,
    isLoading: auditLogsAreLoading,
    state: retrieval
} = useAsyncState(
    async () => {
        const endTime = new Date();
        const auditLogs = await retrieveAuditLogs(constructShownDay(endTime, 0).toISOString());
        retrievalFailure.value = undefined;
        return { auditLogs, endTime };
    },
    undefined,
    {
        onError: (error) => {
            retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your session history.', 'dpuse-app.AuditLogList.loadAuditLogs', { cause: error }));
        }
    }
);
const auditLogEvents = computed<AuditLogEvent[]>(() => (retrieval.value?.auditLogs ?? []).map((auditLog) => constructAuditLogEvent(auditLog)));

// ── Filter ─ Every group and every day to start with.
const selectedGroupIds = ref<AuditLogGroupId[]>([...AUDIT_LOG_GROUP_IDS]);
const selectedPeriod = ref<ActivityPeriod>();
const legendItems = computed<EventLegendItem<AuditLogGroupId>[]>(() =>
    AUDIT_LOG_GROUP_IDS.map((groupId) => ({
        countText: new Intl.NumberFormat(formatLocaleId.value).format(auditLogEvents.value.filter((event) => event.groupId === groupId).length),
        id: groupId,
        isSelected: selectedGroupIds.value.includes(groupId),
        label: t(TEXT, GROUP_LABEL_KEYS[groupId]),
        markClasses: TONE_MARK_CLASSES[AUDIT_LOG_GROUP_TONE_IDS[groupId]]
    }))
);
const selectedGroupEvents = computed(() => auditLogEvents.value.filter((event) => selectedGroupIds.value.includes(event.groupId)));
// The chart shows the groups chosen in every day, so the user can still choose another period from it.
const activityDays = computed<ActivityDay[]>(() => {
    const endTime = retrieval.value?.endTime;
    if (endTime == null) return [];
    const formatter = new Intl.DateTimeFormat(formatLocaleId.value, { day: 'numeric', month: 'short' });
    return Array.from({ length: SHOWN_DAY_COUNT + 1 }, (_, index) => {
        const day = constructShownDay(endTime, index);
        const id = constructDayId(day);
        const dayEvents = selectedGroupEvents.value.filter((event) => event.dayId === id);
        const counts = Object.fromEntries(TONE_IDS.map((toneId) => [toneId, dayEvents.filter((event) => event.toneId === toneId).length])) as Record<ToneId, number>;
        return { counts, id, label: formatter.format(day), total: dayEvents.length };
    });
});
const shownEvents = computed(() => {
    const period = selectedPeriod.value;
    return selectedGroupEvents.value.filter((event) => period == null || (event.dayId >= period.startDayId && event.dayId <= period.endDayId));
});
const countText = computed(() => {
    const formatter = new Intl.NumberFormat(formatLocaleId.value);
    const total = auditLogEvents.value.length;
    return t(TEXT, total === 1 ? 'showing.one.text' : 'showing.other.text', { shown: formatter.format(shownEvents.value.length), total: formatter.format(total) });
});

// ── Selection
const selectedEventId = ref<string>();
const selectedEvent = computed(() => shownEvents.value.find((event) => event.id === selectedEventId.value));
// The open event is a crumb in the dialog's trail, named by its type, and the crumb before it closes the event.
useManageTrailLevel(
    1,
    () => selectedEvent.value && { id: selectedEvent.value.id, label: selectedEvent.value.typeLabel },
    () => {
        selectedEventId.value = undefined;
    }
);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A new choice of groups or period is a new list, so an event that comes back into it does not open by itself.
watch([selectedGroupIds, selectedPeriod], () => {
    selectedEventId.value = undefined;
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadAuditLogs();
}

function handleToggleGroup(groupId: AuditLogGroupId): void {
    const isSelected = selectedGroupIds.value.includes(groupId);
    selectedGroupIds.value = AUDIT_LOG_GROUP_IDS.filter((id) => (id === groupId ? !isSelected : selectedGroupIds.value.includes(id)));
}

function handleSelectEvent(eventId: string, openDetail: () => void): void {
    selectedEventId.value = eventId;
    openDetail(); // Shows the detail again when the user closed it and selects the same event.
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructAuditLogEvent(auditLog: AuditLog): AuditLogEvent {
    const { groupId, labelKey } = AUDIT_LOG_TYPE_CONFIGS[auditLog.type];
    const createdAt = new Date(auditLog.created_at);
    const timeFormat: Intl.DateTimeFormatOptions = { day: 'numeric', hour: '2-digit', minute: '2-digit', month: 'short', second: '2-digit' };
    return {
        dayId: constructDayId(createdAt),
        fields: constructFields(auditLog),
        groupId,
        id: auditLog.id,
        summaryText: auditLog.meta_source_ip,
        timeText: new Intl.DateTimeFormat(formatLocaleId.value, timeFormat).format(createdAt),
        toneId: AUDIT_LOG_GROUP_TONE_IDS[groupId],
        typeLabel: t(TEXT, labelKey)
    };
}

// Every field the event has a value for, under Hanko's own names.
function constructFields(auditLog: AuditLog): ActivityEvent['fields'] {
    return Object.entries(auditLog)
        .filter(([, value]) => value != null && value !== '')
        .map(([name, value]) => ({ name, value: typeof value === 'string' ? value : JSON.stringify(value) }))
        .toSorted((field1, field2) => field1.name.localeCompare(field2.name));
}

// The day a time falls on in the user's own time zone, as 'YYYY-MM-DD'.
function constructDayId(time: Date): string {
    return [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

// Midnight at the start of one of the chart's days in the user's own time zone. The first day has index 0.
function constructShownDay(endTime: Date, index: number): Date {
    return new Date(endTime.getFullYear(), endTime.getMonth(), endTime.getDate() - SHOWN_DAY_COUNT + index);
}
</script>

<template>
    <div class="flex flex-[1_0_auto] flex-col gap-y-3" data-region="AuditLogList">
        <p class="px-4 text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <p class="mx-4 rounded-md bg-info px-3 py-2 text-sm text-info-text" data-example>{{ t(TEXT, 'example.text') }}</p>

        <BusyBar v-if="auditLogsAreLoading && !retrieval" class="mx-4" />
        <ErrorNotice v-else-if="retrievalFailure" class="mx-4" :failures="[retrievalFailure]" @retry="handleRetry" />

        <template v-else>
            <EventVolumeChart v-model:period="selectedPeriod" class="px-4" :days="activityDays" />

            <!-- Legend ─ Under the chart, as other charts' legends are. '-mt-1' leaves 8px over it, as under the
                 overview's bars. A group with no events keeps its place, with a count of 0. -->
            <div class="-mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 px-4 text-sm">
                <EventLegend :items="legendItems" @toggle="handleToggleGroup" />
                <span aria-live="polite" class="ml-auto text-muted" data-count>{{ countText }}</span>
            </div>

            <!-- Events ─ The list beside the selected event's detail, or under it as a sheet on a narrow screen. The
                 empty 'detail-summary' slot is what makes the detail a sheet there. The panel fills the room under the
                 chart and is never shorter than 20rem. In less room, the page around it scrolls. -->
            <MasterDetailPanel class="min-h-0 flex-[1_0_20rem] border-t border-separator" :selected-item="selectedEvent">
                <template #master="{ openDetail }">
                    <p v-if="auditLogEvents.length === 0" class="px-4 pt-3 text-sm">{{ t(TEXT, 'none.text') }}</p>
                    <p v-else-if="shownEvents.length === 0" class="px-4 pt-3 text-sm">{{ t(TEXT, 'none.filtered.text') }}</p>

                    <div v-else class="@container flex min-h-0 flex-1 flex-col">
                        <!-- Column Header ─ Only over a list wide enough for one line a row. The rows name their own
                             parts to a screen reader, so the header is for the eye alone. -->
                        <div
                            aria-hidden="true"
                            class="hidden h-10 flex-none items-center gap-x-3 border-b border-separator bg-backdrop px-4 text-xs font-medium text-muted @md:grid"
                            :class="COLUMN_CLASSES"
                        >
                            <span>{{ t(TEXT, 'time.label') }}</span>
                            <span>{{ t(TEXT, 'event.label') }}</span>
                            <span>{{ t(TEXT, 'ipAddress.label') }}</span>
                        </div>

                        <!-- Rows ─ A narrow list puts the event and the time on one line, with the address under. -->
                        <ScrollArea
                            class="flex-1"
                            parent-can-scroll
                            :scroll-area-padding-bottom="24"
                            :scroll-area-padding-left="8"
                            :scroll-area-padding-right="8"
                            :scroll-area-padding-top="4"
                        >
                            <ul :aria-label="t(TEXT, 'list.aria')">
                                <li v-for="event in shownEvents" :key="event.id">
                                    <button
                                        :aria-current="event.id === selectedEventId ? 'true' : undefined"
                                        class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md p-2 text-left text-sm focus-visible:-outline-offset-2"
                                        :class="[COLUMN_CLASSES, event.id === selectedEventId ? 'state-selected hover:state-selected-hover' : 'hover:state-hover-row']"
                                        type="button"
                                        @click="handleSelectEvent(event.id, openDetail)"
                                    >
                                        <span class="flex min-w-0 items-center gap-x-2" :class="TONE_LABEL_CLASSES[event.toneId]">
                                            <span aria-hidden="true" class="size-2 flex-none rounded-full" :class="TONE_MARK_CLASSES[event.toneId]" />
                                            <span class="truncate">{{ event.typeLabel }}</span>
                                        </span>
                                        <span class="text-muted tabular-nums @md:-order-1">{{ event.timeText }}</span>
                                        <span class="col-span-2 truncate text-muted tabular-nums @md:col-span-1 @md:text-content">{{ event.summaryText }}</span>
                                    </button>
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
