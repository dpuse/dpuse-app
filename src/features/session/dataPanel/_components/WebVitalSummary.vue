<script setup lang="ts">
// Shows the median, 75th percentile and maximum of each web vital measured while the user used the app in one browser,
// with a bar that shows where the 75th percentile, the user's own and every user's, falls against the ranges Google
// counts as good and poor. Each browser performs differently, so the user chooses one, starting with
// this one. Timings are skewed by a few slow visits, so the median describes a typical visit better
// than an average would. Under each vital are the parts its time went on and what caused its worst measurement, so a
// slow vital shows what to fix. Every user's median and 75th percentile are shown with the user's own, so a slow vital
// shows whether the problem is this browser or the app. Every vital is listed, and one with no measurements says so,
// rather than dropping out.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, ref, shallowRef } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { getBrowserId } from '@/observability/eventTracking';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { TEXT } from './WebVitalSummary_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { localeId, t } from '@/state/locale';
import { retrieveWebVitalStatistics, type WebVitalPartId, type WebVitalStatistics } from '../_telemetryQuery';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import SelectInput from '@/components/ui/SelectInput.vue';
import Tag from '@/components/ui/Tag.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebVitalConfig {
    causes: WebVitalCauseConfig[];
    goodLimit: number; // The highest value Google counts as good, from web.dev's thresholds.
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
    parts: WebVitalPartConfig[]; // In the order they happen.
    poorLimit: number; // The value above which Google counts a vital as poor, from web.dev's thresholds.
}

interface WebVitalCauseConfig {
    id: 'worstScriptURL' | 'worstTarget';
    labelKey: keyof typeof TEXT;
}

interface WebVitalPartConfig {
    id: WebVitalPartId;
    labelKey: keyof typeof TEXT;
}

interface WebVitalRow {
    bar: WebVitalBar;
    baselineTexts: { id: 'median' | 'percentile75'; label: string; text: string }[];
    causeTexts: { id: WebVitalCauseConfig['id']; label: string; text: string }[];
    countText: string;
    goodRangeText: string;
    id: WebVitalConfig['id'];
    label: string;
    parts: WebVitalPart[];
    statisticTexts: { id: 'maximum' | 'median' | 'percentile75'; text: string }[];
    status: WebVitalStatus | undefined; // None until the vital has a measurement.
}

// A vital's 75th percentile against Google's ranges, drawn as a bar of three bands with a marker for each value.
interface WebVitalBar {
    bands: { colorClass: string; id: WebVitalStatus['id']; size: number }[]; // Each size is a percentage of the bar.
    legendTexts: { id: WebVitalMarker['id']; label: string; text: string }[]; // Every value, including one with no marker.
    markers: WebVitalMarker[]; // Only the values that are known.
    range: { end: number; start: number } | undefined; // The user's lowest and highest measurements, as positions along the bar.
    rangeText: string;
    summaryText: string; // The whole bar in words, for screen readers.
}

interface WebVitalMarker {
    id: 'allUsers' | 'user';
    isBeyond: boolean; // The value is past the end of the bar, so an arrow at the end stands for it.
    position: number; // How far along the bar, from 0 to 1.
}

// One part of a vital's time, with a bar that shows its size against the vital's own 75th percentile.
interface WebVitalPart {
    id: WebVitalPartId;
    label: string;
    share: number; // How much of the bar is filled, from 0 to 1.
    text: string;
}

interface WebVitalStatus {
    color: 'danger' | 'success' | 'warning';
    id: 'good' | 'needsImprovement' | 'poor';
    label: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The three Core Web Vitals first, then the two that help explain them.
const WEB_VITAL_CONFIGS: WebVitalConfig[] = [
    {
        causes: [{ id: 'worstTarget', labelKey: 'element.label' }],
        goodLimit: 2500,
        id: 'LCP',
        isUnitless: false,
        labelKey: 'lcp.label',
        parts: [
            { id: 'lcpTimeToFirstByte', labelKey: 'timeToFirstByte.label' },
            { id: 'lcpResourceLoadDelay', labelKey: 'resourceLoadDelay.label' },
            { id: 'lcpResourceLoadDuration', labelKey: 'resourceLoadDuration.label' },
            { id: 'lcpElementRenderDelay', labelKey: 'elementRenderDelay.label' }
        ],
        poorLimit: 4000
    },
    {
        causes: [
            { id: 'worstTarget', labelKey: 'element.label' },
            { id: 'worstScriptURL', labelKey: 'script.label' }
        ],
        goodLimit: 200,
        id: 'INP',
        isUnitless: false,
        labelKey: 'inp.label',
        parts: [
            { id: 'inpInputDelay', labelKey: 'inputDelay.label' },
            { id: 'inpProcessingDuration', labelKey: 'processingDuration.label' },
            { id: 'inpPresentationDelay', labelKey: 'presentationDelay.label' }
        ],
        poorLimit: 500
    },
    { causes: [{ id: 'worstTarget', labelKey: 'shiftedElement.label' }], goodLimit: 0.1, id: 'CLS', isUnitless: true, labelKey: 'cls.label', parts: [], poorLimit: 0.25 },
    {
        causes: [],
        goodLimit: 1800,
        id: 'FCP',
        isUnitless: false,
        labelKey: 'fcp.label',
        parts: [
            { id: 'fcpTimeToFirstByte', labelKey: 'timeToFirstByte.label' },
            { id: 'fcpFirstByteToFCP', labelKey: 'firstByteToFCP.label' }
        ],
        poorLimit: 3000
    },
    {
        causes: [],
        goodLimit: 800,
        id: 'TTFB',
        isUnitless: false,
        labelKey: 'ttfb.label',
        parts: [
            { id: 'ttfbWaitingDuration', labelKey: 'waitingDuration.label' },
            { id: 'ttfbCacheDuration', labelKey: 'cacheDuration.label' },
            { id: 'ttfbDnsDuration', labelKey: 'dnsDuration.label' },
            { id: 'ttfbConnectionDuration', labelKey: 'connectionDuration.label' },
            { id: 'ttfbRequestDuration', labelKey: 'requestDuration.label' }
        ],
        poorLimit: 1800
    }
];

// The bar runs a quarter past the poor limit, so the poor range has room to show. A value beyond its end sits at the end.
const BAR_POOR_BAND_SHARE = 0.25;
// The user's marker is a solid bar and every user's a ring, each edged in the surface colour so it shows on any band.
const MARKER_CLASSES: Record<WebVitalMarker['id'], string> = {
    allUsers: 'size-3.5 rounded-full border-2 border-emphasis bg-surface ring-1 ring-surface',
    user: 'h-5 w-1.5 rounded-full bg-emphasis ring-1 ring-surface'
};
// The arrow that stands for a marker whose value is past the end of the bar. Each keeps its marker's look: solid for
// the user and outlined for every user.
const MARKER_ARROWS: Record<WebVitalMarker['id'], { classes: string; path: string; viewBox: string }> = {
    allUsers: { classes: 'h-3.5 w-3 fill-surface stroke-emphasis stroke-2', path: 'M1.5 1.5 8.5 6 1.5 10.5Z', viewBox: '0 0 10 12' },
    user: { classes: 'h-5 w-2.5 fill-emphasis', path: 'M0 0 8 8 0 16Z', viewBox: '0 0 8 16' }
};
const RANGE_CLASSES = 'bg-emphasis/25'; // Translucent, so the bands' colours show through the strip.
const THIS_BROWSER_ID = getBrowserId();
const UNKNOWN_BROWSER_ID = 'unknown'; // Stands for events recorded before browsers had an id, which all share one entry.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadStatistics,
    isLoading: statisticsAreLoading,
    state: webVitalReport
} = useAsyncState(retrieveWebVitalStatistics, undefined, {
    onError: (error) => {
        retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your web vitals.', 'dpuse-app.WebVitalSummary.loadStatistics', { cause: error }));
    },
    onSuccess: () => {
        retrievalFailure.value = undefined;
    }
});
const allStatistics = computed(() => webVitalReport.value?.webVitals);

// ── Browser ─ This browser comes first, and is listed even before it has measurements, then the rest by their latest
// measurement.
const selectedBrowserId = ref(THIS_BROWSER_ID);
const browserOptions = computed<SelectOption[]>(() => {
    const latestStatisticsByBrowserId = new Map<string, WebVitalStatistics>();
    const allBrowserStatistics = allStatistics.value ?? [];
    for (const statistics of allBrowserStatistics) {
        const browserId = establishBrowserId(statistics);
        const latestStatistics = latestStatisticsByBrowserId.get(browserId);
        if (latestStatistics == null || statistics.lastMeasuredAt > latestStatistics.lastMeasuredAt) latestStatisticsByBrowserId.set(browserId, statistics);
    }
    const thisBrowserStatistics = latestStatisticsByBrowserId.get(THIS_BROWSER_ID);
    latestStatisticsByBrowserId.delete(THIS_BROWSER_ID);
    const otherOptions = [...latestStatisticsByBrowserId]
        .toSorted(([, a], [, b]) => b.lastMeasuredAt.localeCompare(a.lastMeasuredAt))
        .map(([browserId, statistics]) => constructBrowserOption(browserId, statistics));
    return [constructBrowserOption(THIS_BROWSER_ID, thisBrowserStatistics), ...otherOptions];
});

const webVitalRows = computed<WebVitalRow[]>(() =>
    WEB_VITAL_CONFIGS.map((config) => {
        const statistics = allStatistics.value?.find((item) => item.name === config.id && establishBrowserId(item) === selectedBrowserId.value);
        const baselineStatistics = webVitalReport.value?.baseline?.webVitals.find((item) => item.name === config.id);
        const measurementCount = statistics?.measurementCount ?? 0;
        return {
            bar: constructBar(config, statistics, baselineStatistics?.percentile75),
            baselineTexts: [
                { id: 'median', label: t(TEXT, 'median.label'), text: formatValue(baselineStatistics?.median, config.isUnitless) },
                { id: 'percentile75', label: t(TEXT, 'percentile75.label'), text: formatValue(baselineStatistics?.percentile75, config.isUnitless) }
            ],
            causeTexts: config.causes.map((cause) => {
                const value = statistics?.[cause.id];
                return { id: cause.id, label: t(TEXT, cause.labelKey), text: value == null || value === '' ? t(TEXT, 'unknown.text') : value }; // Empty when the browser could not tell.
            }),
            countText: t(TEXT, measurementCount === 1 ? 'measurement.one.text' : 'measurement.other.text', {
                count: new Intl.NumberFormat(localeId.value).format(measurementCount)
            }),
            goodRangeText: t(TEXT, 'goodRange.text', { value: formatValue(config.goodLimit, config.isUnitless) }),
            id: config.id,
            label: t(TEXT, config.labelKey),
            parts: constructParts(config, statistics),
            statisticTexts: [
                { id: 'median', text: t(TEXT, 'median.text', { value: formatValue(statistics?.median, config.isUnitless) }) },
                { id: 'percentile75', text: t(TEXT, 'percentile75.text', { value: formatValue(statistics?.percentile75, config.isUnitless) }) },
                { id: 'maximum', text: t(TEXT, 'maximum.text', { value: formatValue(statistics?.maximum, config.isUnitless) }) }
            ],
            status: statistics == null ? undefined : constructStatus(config, statistics.percentile75)
        };
    })
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadStatistics();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructBar(config: WebVitalConfig, statistics: WebVitalStatistics | undefined, allUsersValue: number | undefined): WebVitalBar {
    const barLimit = config.poorLimit * (1 + BAR_POOR_BAND_SHARE);
    const establishPosition = (value: number): number => Math.min(Math.max(value / barLimit, 0), 1);
    // A band's size is its percentage of the bar, not its raw width. The bands grow in proportion to their sizes, and sizes
    // that total less than 1, as layout shift's do, would leave part of the bar empty.
    const establishBandSize = (width: number): number => (width / barLimit) * 100;
    const userValue = statistics?.percentile75;
    const rangeText =
        statistics == null
            ? t(TEXT, 'unknown.text')
            : t(TEXT, 'range.text', { maximum: formatValue(statistics.maximum, config.isUnitless), minimum: formatValue(statistics.minimum, config.isUnitless) });
    const values: { id: WebVitalMarker['id']; label: string; value: number | undefined }[] = [
        { id: 'user', label: t(TEXT, 'user.label'), value: userValue },
        { id: 'allUsers', label: t(TEXT, 'allUsers.label'), value: allUsersValue }
    ];
    return {
        bands: [
            { colorClass: 'bg-success-border', id: 'good', size: establishBandSize(config.goodLimit) },
            { colorClass: 'bg-warning-border', id: 'needsImprovement', size: establishBandSize(config.poorLimit - config.goodLimit) },
            { colorClass: 'bg-danger-border', id: 'poor', size: establishBandSize(barLimit - config.poorLimit) }
        ],
        legendTexts: values.map(({ id, label, value }) => ({ id, label, text: formatValue(value, config.isUnitless) })),
        markers: values.flatMap(({ id, value }) => (value == null ? [] : { id, isBeyond: value > barLimit, position: establishPosition(value) })),
        range: statistics == null ? undefined : { end: establishPosition(statistics.maximum), start: establishPosition(statistics.minimum) },
        rangeText,
        summaryText: t(TEXT, 'bar.aria', {
            allUsers: formatValue(allUsersValue, config.isUnitless),
            good: formatValue(config.goodLimit, config.isUnitless),
            poor: formatValue(config.poorLimit, config.isUnitless),
            range: rangeText,
            user: formatValue(userValue, config.isUnitless)
        })
    };
}

// Each part's bar is drawn against the vital's 75th percentile, so the longest bar shows where the time goes. A part is
// measured on its own and can pass the vital's figure, so the largest part sets the scale when it does.
function constructParts(config: WebVitalConfig, statistics: WebVitalStatistics | undefined): WebVitalPart[] {
    const values = config.parts.map((part) => statistics?.[part.id]);
    const scale = Math.max(statistics?.percentile75 ?? 0, ...values.map((value) => value ?? 0));
    return config.parts.map((part, index) => {
        const value = values[index];
        return { id: part.id, label: t(TEXT, part.labelKey), share: value == null || scale <= 0 ? 0 : Math.max(value, 0) / scale, text: formatValue(value, false) };
    });
}

// Google's three ranges: good up to the good limit, poor above the poor limit, and needing improvement between them.
function constructStatus(config: WebVitalConfig, value: number): WebVitalStatus {
    if (value <= config.goodLimit) return { color: 'success', id: 'good', label: t(TEXT, 'status.good.label') };
    if (value <= config.poorLimit) return { color: 'warning', id: 'needsImprovement', label: t(TEXT, 'status.needsImprovement.label') };
    return { color: 'danger', id: 'poor', label: t(TEXT, 'status.poor.label') };
}

// The browser is named as the API read it from the user agent, which it does not do for this browser until its first
// measurement arrives. The date of the latest measurement tells apart two browsers with the same name.
function constructBrowserOption(browserId: string, statistics: WebVitalStatistics | undefined): SelectOption {
    const browserName = statistics?.browserName;
    const osName = statistics?.osName;
    const label =
        browserName == null || browserName === '' || osName == null || osName === ''
            ? t(TEXT, 'browser.unknown.label')
            : t(TEXT, 'browser.label', { browser: browserName, os: osName });
    return {
        id: browserId,
        label: browserId === THIS_BROWSER_ID ? constructThisBrowserLabel(statistics, label) : label,
        tag: statistics == null ? undefined : new Intl.DateTimeFormat(localeId.value, { dateStyle: 'medium' }).format(new Date(statistics.lastMeasuredAt))
    };
}

function constructThisBrowserLabel(statistics: WebVitalStatistics | undefined, label: string): string {
    return statistics == null ? t(TEXT, 'browser.current.unmeasured.label') : t(TEXT, 'browser.current.label', { label });
}

function establishBrowserId(statistics: WebVitalStatistics): string {
    return statistics.browserId == null || statistics.browserId === '' ? UNKNOWN_BROWSER_ID : statistics.browserId;
}

function formatValue(value: number | null | undefined, isUnitless: boolean): string {
    if (value == null) return t(TEXT, 'unknown.text');
    const options: Intl.NumberFormatOptions = isUnitless ? { maximumFractionDigits: 3 } : { maximumFractionDigits: 0, style: 'unit', unit: 'millisecond' };
    return new Intl.NumberFormat(localeId.value, options).format(value);
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="WebVitalSummary">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>

        <BusyBar v-if="statisticsAreLoading && !allStatistics" />
        <ErrorNotice v-else-if="retrievalFailure" :failures="[retrievalFailure]" @retry="handleRetry" />

        <template v-else>
            <SelectInput v-model="selectedBrowserId" :label="t(TEXT, 'browser.select.label')" :options="browserOptions" />

            <ul class="flex flex-col gap-y-1">
                <li v-for="row in webVitalRows" :key="row.id" class="flex flex-col gap-y-2 rounded-md bg-zinc-50 px-2 py-1 text-sm dark:bg-zinc-300/10">
                    <div class="flex items-start gap-x-3">
                        <span class="min-w-0 flex-1">
                            <span class="block font-medium">{{ row.label }}</span>
                            <span class="block text-muted">{{ row.countText }}</span>
                            <Tag v-if="row.status" class="mt-1" :color="row.status.color" :text="row.status.label" />
                        </span>
                        <span class="flex-none text-right">
                            <span v-for="statistic in row.statisticTexts" :key="statistic.id" class="block">{{ statistic.text }}</span>
                        </span>
                    </div>

                    <!-- Bar ─ The 75th percentile against Google's ranges, which the bands show left to right: good,
                             needs improvement, poor. A darker strip over the bands runs from the user's lowest
                             measurement to the highest. A strip, not a line, so nothing in it competes with the
                             markers' shapes, and one that reaches the end of the bar reads as going on past it. The
                             user's marker is a solid bar and every user's a ring, so the two are told apart by shape.
                             A marker whose value is past the end of the bar is drawn as an arrow at the end, because
                             a marker there would say the value is at the end. The markers sit outside the bands'
                             rounded clip, so one at either end stays whole. The list under the bar is its legend, and
                             gives the good range. -->
                    <div class="flex flex-col gap-y-1.5">
                        <span class="block text-muted">{{ t(TEXT, 'percentile75.label') }}</span>
                        <div :aria-label="row.bar.summaryText" class="relative py-1" role="img">
                            <div class="relative flex h-3 gap-0.5 overflow-hidden rounded-full">
                                <div v-for="band in row.bar.bands" :key="band.id" class="h-full basis-0" :class="band.colorClass" :data-band="band.id" :style="{ flexGrow: band.size }" />
                                <!-- At least 2px wide, so the range of a single measurement still shows. -->
                                <span
                                    v-if="row.bar.range"
                                    class="absolute inset-y-0 min-w-0.5"
                                    :class="RANGE_CLASSES"
                                    data-range
                                    :style="{ left: `${row.bar.range.start * 100}%`, width: `${(row.bar.range.end - row.bar.range.start) * 100}%` }"
                                />
                            </div>
                            <template v-for="marker in row.bar.markers" :key="marker.id">
                                <!-- The arrow's point touches the end of the bar. -->
                                <svg
                                    v-if="marker.isBeyond"
                                    aria-hidden="true"
                                    class="absolute top-1/2 left-full -translate-x-full -translate-y-1/2"
                                    :class="MARKER_ARROWS[marker.id].classes"
                                    :data-marker-arrow="marker.id"
                                    stroke-linejoin="round"
                                    :viewBox="MARKER_ARROWS[marker.id].viewBox"
                                >
                                    <path :d="MARKER_ARROWS[marker.id].path" />
                                </svg>
                                <span
                                    v-else
                                    class="absolute top-1/2 -translate-1/2"
                                    :class="MARKER_CLASSES[marker.id]"
                                    :data-marker="marker.id"
                                    :style="{ left: `${marker.position * 100}%` }"
                                />
                            </template>
                        </div>
                        <dl class="flex flex-wrap gap-x-4 gap-y-1">
                            <div v-for="legend in row.bar.legendTexts" :key="legend.id" class="flex items-center gap-x-1.5">
                                <dt class="flex items-center gap-x-1.5 text-muted">
                                    <span aria-hidden="true" class="flex-none" :class="MARKER_CLASSES[legend.id]" />
                                    {{ legend.label }}
                                </dt>
                                <dd>{{ legend.text }}</dd>
                            </div>
                            <div class="flex items-center gap-x-1.5">
                                <dt class="flex items-center gap-x-1.5 text-muted">
                                    <span aria-hidden="true" class="h-3 w-4 flex-none rounded-sm" :class="RANGE_CLASSES" />
                                    {{ t(TEXT, 'range.label') }}
                                </dt>
                                <dd>{{ row.bar.rangeText }}</dd>
                            </div>
                        </dl>
                        <span class="block text-muted">{{ row.goodRangeText }}</span>
                    </div>

                    <!-- All Users ─ Every user's production figures, which read 'Unknown' until the API's nightly job has run. -->
                    <div>
                        <span class="block text-muted">{{ t(TEXT, 'allUsers.label') }}</span>
                        <dl>
                            <div v-for="baseline in row.baselineTexts" :key="baseline.id" class="flex gap-x-3">
                                <dt class="min-w-0 flex-1">{{ baseline.label }}</dt>
                                <dd class="flex-none text-right">{{ baseline.text }}</dd>
                            </div>
                        </dl>
                    </div>

                    <!-- Parts ─ Each at its own 75th percentile, so they need not add up to the vital's. Each has its
                             own bar and the bars are not stacked, because a stack would read as a sum. The names and
                             times fit their content and the bars share what is left, so every bar is the same length
                             when full. A part with any time keeps a sliver of bar, so it never looks like none. -->
                    <div v-if="row.parts.length > 0" class="flex flex-col gap-y-1">
                        <span class="block text-muted">{{ t(TEXT, 'parts.label') }}</span>
                        <dl class="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-0.5">
                            <div v-for="part in row.parts" :key="part.id" class="col-span-full grid grid-cols-subgrid items-center">
                                <dt>{{ part.label }}</dt>
                                <dd class="col-span-2 grid grid-cols-subgrid items-center">
                                    <span aria-hidden="true" class="h-2 overflow-hidden rounded-full bg-meter-free">
                                        <span class="block h-full rounded-full bg-meter-used" :data-part="part.id" :style="{ width: part.share > 0 ? `max(${part.share * 100}%, 0.25rem)` : '0' }" />
                                    </span>
                                    <span class="text-right tabular-nums">{{ part.text }}</span>
                                </dd>
                            </div>
                        </dl>
                    </div>

                    <!-- Causes ─ Element selectors and script URLs have no spaces to wrap at, so they break anywhere. -->
                    <div v-if="row.causeTexts.length > 0">
                        <span class="block text-muted">{{ t(TEXT, 'worst.label') }}</span>
                        <dl>
                            <div v-for="cause in row.causeTexts" :key="cause.id">
                                <dt>{{ cause.label }}</dt>
                                <dd class="break-all text-muted">{{ cause.text }}</dd>
                            </div>
                        </dl>
                    </div>
                </li>
            </ul>
        </template>
    </div>
</template>
