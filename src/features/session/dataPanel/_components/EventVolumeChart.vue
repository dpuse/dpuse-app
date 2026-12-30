<script setup lang="ts">
// Shows how many events were recorded on each day, as a bar for each day stacked by the colour of each type, and lets
// the user choose a period of days from it. A list of events is read from its newest, so the chart is how the user
// goes straight to a day further back.

// ── External Dependencies & Registrations
import { useEventListener } from '@vueuse/core';
import { computed, ref, useTemplateRef } from 'vue';

// ── Local Framework
import { TEXT } from './EventVolumeChart_.json';
import { type ActivityDay, type ActivityPeriod, TONE_IDS, TONE_MARK_CLASSES, type ToneId } from './activityEvent';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface ChartDay {
    accessibleLabel: string;
    id: string;
    isChosen: boolean;
    segments: { height: string; id: ToneId; markClasses: string }[];
}

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { days } = defineProps<{ days: ActivityDay[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const period = defineModel<ActivityPeriod | undefined>('period', { required: true });

const dayElements = useTemplateRef<HTMLButtonElement[]>('day');
const dragStartIndex = ref<number>(); // The day a drag began on. Unset when no drag is under way.
const focusIndex = ref(0); // The one day the Tab key stops at. The arrow keys move between the days.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const chosenIndexes = computed(() => {
    const startIndex = days.findIndex((day) => day.id === period.value?.startDayId);
    const endIndex = days.findIndex((day) => day.id === period.value?.endDayId);
    return startIndex === -1 || endIndex === -1 ? undefined : { end: endIndex, start: startIndex };
});
// Every bar is drawn against the busiest day, so the tallest fills the chart.
const chartDays = computed<ChartDay[]>(() => {
    const highestTotal = Math.max(1, ...days.map((day) => day.total));
    const formatter = new Intl.NumberFormat(formatLocaleId.value);
    return days.map((day, index) => ({
        accessibleLabel: t(TEXT, day.total === 1 ? 'day.one.aria' : 'day.other.aria', { count: formatter.format(day.total), day: day.label }),
        id: day.id,
        isChosen: chosenIndexes.value != null && index >= chosenIndexes.value.start && index <= chosenIndexes.value.end,
        segments: TONE_IDS.toReversed().map((toneId) => ({ height: `${String((day.counts[toneId] / highestTotal) * 100)}%`, id: toneId, markClasses: TONE_MARK_CLASSES[toneId] }))
    }));
});
const periodText = computed(() => {
    const startDay = days.find((day) => day.id === period.value?.startDayId);
    const endDay = days.find((day) => day.id === period.value?.endDayId);
    if (startDay == null || endDay == null) return t(TEXT, 'period.all.text');
    return startDay.id === endDay.id ? t(TEXT, 'period.day.text', { day: startDay.label }) : t(TEXT, 'period.range.text', { end: endDay.label, start: startDay.label });
});

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A drag ends wherever the pointer is let go, which may be outside the chart.
useEventListener(globalThis, ['pointerup', 'pointercancel'], () => {
    dragStartIndex.value = undefined;
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// A press chooses its day and starts a drag. A press with Shift is left to the click, which extends the period.
function handlePressChart(event: PointerEvent): void {
    const index = findDayIndex(event);
    if (index == null || event.shiftKey) return;
    dragStartIndex.value = index;
    choosePeriod(index, index);
}

function handleDragChart(event: PointerEvent): void {
    const index = findDayIndex(event);
    if (index == null || dragStartIndex.value == null) return;
    choosePeriod(dragStartIndex.value, index);
}

// A click with no pointer is the keyboard's, and chooses its day. With Shift, by pointer or keyboard, it extends the
// period from its first day to this one. A plain pointer click has already been handled by its press.
function handleSelectDay(index: number, event: MouseEvent): void {
    if (event.shiftKey && chosenIndexes.value != null) choosePeriod(chosenIndexes.value.start, index);
    else if (event.detail === 0 || event.shiftKey) choosePeriod(index, index);
}

function handleMoveFocus(index: number): void {
    const nextIndex = Math.min(Math.max(index, 0), days.length - 1);
    focusIndex.value = nextIndex;
    dayElements.value?.[nextIndex]?.focus();
}

function handleShowAll(): void {
    period.value = undefined;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function choosePeriod(index1: number, index2: number): void {
    const startDay = days.at(Math.min(index1, index2));
    const endDay = days.at(Math.max(index1, index2));
    if (startDay == null || endDay == null) return;
    if (period.value?.startDayId !== startDay.id || period.value.endDayId !== endDay.id) period.value = { endDayId: endDay.id, startDayId: startDay.id };
}

// The day under the pointer. A touch keeps sending its moves to the day it began on, so the day is found from where the
// pointer is, not from the event's target, which is used only where the browser cannot say what is under a point.
function findDayIndex(event: PointerEvent): number | undefined {
    const element = document.elementFromPoint(event.clientX, event.clientY) ?? (event.target instanceof Element ? event.target : null);
    const dayId = element?.closest<HTMLElement>('[data-day]')?.dataset.day;
    const index = days.findIndex((day) => day.id === dayId);
    return index === -1 ? undefined : index;
}
</script>

<template>
    <div class="flex flex-col gap-y-1.5" data-region="EventVolumeChart">
        <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
            <span>{{ t(TEXT, 'hint.text') }}</span>
            <span class="flex items-center gap-x-3">
                <span aria-live="polite" data-period>{{ periodText }}</span>
                <RectangleButton :disabled="period == null" @click="handleShowAll">{{ t(TEXT, 'showAll.label') }}</RectangleButton>
            </span>
        </div>

        <!-- Days ─ One button for each day, as tall as the chart, so a day with few events is as easy to select as a
             busy one. Only one takes the Tab key, and the arrow keys move between them. 'touch-pan-y' leaves a
             sideways drag to the chart, so a touch can choose a period without scrolling the page. -->
        <div
            :aria-label="t(TEXT, 'chart.aria')"
            class="flex h-24 touch-pan-y items-stretch gap-x-0.5 border-b border-separator select-none"
            role="group"
            @pointerdown="handlePressChart"
            @pointermove="handleDragChart"
        >
            <button
                v-for="(day, index) in chartDays"
                :key="day.id"
                ref="day"
                :aria-label="day.accessibleLabel"
                :aria-pressed="day.isChosen"
                class="flex min-w-0 flex-1 flex-col justify-end rounded-t-sm focus-visible:-outline-offset-2"
                :class="day.isChosen ? 'state-selected' : 'hover:state-hover'"
                :data-day="day.id"
                :tabindex="index === focusIndex ? 0 : -1"
                type="button"
                @click="handleSelectDay(index, $event)"
                @keydown.left.prevent="handleMoveFocus(index - 1)"
                @keydown.right.prevent="handleMoveFocus(index + 1)"
                @keydown.home.prevent="handleMoveFocus(0)"
                @keydown.end.prevent="handleMoveFocus(chartDays.length - 1)"
            >
                <span
                    v-for="segment in day.segments"
                    :key="segment.id"
                    aria-hidden="true"
                    class="block w-full"
                    :class="segment.markClasses"
                    :data-segment="segment.id"
                    :style="{ height: segment.height }"
                />
            </button>
        </div>

        <div aria-hidden="true" class="flex justify-between text-xs text-muted">
            <span>{{ days.at(0)?.label }}</span>
            <span>{{ days.at(-1)?.label }}</span>
        </div>
    </div>
</template>
