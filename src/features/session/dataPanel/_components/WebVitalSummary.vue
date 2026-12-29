<script setup lang="ts">
// Shows the median, 75th percentile and 95th percentile of each web vital measured while the user used the app in one
// browser, with two bars that show where the 75th percentile, the user's own and every user's, falls against the ranges
// Google counts as good and poor. Each browser performs differently, so the user chooses one, starting with this one.
// Timings are skewed by a few slow visits, so the median describes a typical visit better than an average would, and
// the 95th percentile shows the slow visits where the maximum would show one freak measurement. Under each vital are
// the parts its time went on, so a slow vital shows what to fix. Every user's figures are shown with the user's own, so
// a slow vital shows whether the problem is this browser or the app. Every vital is listed, and one with no
// measurements says so, rather than dropping out.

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
    goodLimit: number; // The highest value Google counts as good, from web.dev's thresholds.
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
    parts: WebVitalPartConfig[]; // In the order they happen.
    poorLimit: number; // The value above which Google counts a vital as poor, from web.dev's thresholds.
}

interface WebVitalPartConfig {
    id: WebVitalPartId;
    labelKey: keyof typeof TEXT;
}

interface WebVitalRow {
    bands: WebVitalBand[];
    bars: WebVitalBar[];
    baselineTexts: { id: WebVitalStatisticId; label: string; text: string }[];
    countText: string;
    goodRangeText: string;
    id: WebVitalConfig['id'];
    label: string;
    parts: WebVitalPart[];
    statisticTexts: { id: WebVitalStatisticId; text: string }[];
    status: WebVitalStatus | undefined; // None until the vital has a measurement.
    summaryText: string; // The ranges every bar is drawn against, in words, for screen readers.
}

type WebVitalStatisticId = 'median' | 'percentile75' | 'percentile95';

// One of Google's three ranges, which every bar of a vital shows left to right.
interface WebVitalBand {
    colorClass: string;
    id: WebVitalStatus['id'];
    size: number; // A percentage of the bar.
}

// A 75th percentile against Google's ranges, drawn as a bar of the three bands with a marker for the value. The user's
// and every user's each take a bar of their own, one above the other on the same scale, so the two are compared by
// position and neither marker hides the other.
interface WebVitalBar {
    id: 'allUsers' | 'user';
    label: string;
    marker: WebVitalMarker | undefined; // None until the value is known.
    text: string;
}

interface WebVitalMarker {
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
    { goodLimit: 0.1, id: 'CLS', isUnitless: true, labelKey: 'cls.label', parts: [], poorLimit: 0.25 },
    {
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
const MARKER_CLASSES = 'h-5 w-1.5 rounded-full bg-emphasis ring-1 ring-surface'; // Edged in the surface colour, so it shows on any band.
// The arrow that stands for a marker whose value is past the end of the bar.
const MARKER_ARROW = { classes: 'h-5 w-2.5 fill-emphasis', path: 'M0 0 8 8 0 16Z', viewBox: '0 0 8 16' };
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
            bands: constructBands(config),
            bars: constructBars(config, statistics?.percentile75, baselineStatistics?.percentile75),
            baselineTexts: [
                { id: 'median', label: t(TEXT, 'median.label'), text: formatValue(baselineStatistics?.median, config.isUnitless) },
                { id: 'percentile75', label: t(TEXT, 'percentile75.label'), text: formatValue(baselineStatistics?.percentile75, config.isUnitless) },
                { id: 'percentile95', label: t(TEXT, 'percentile95.label'), text: formatValue(baselineStatistics?.percentile95, config.isUnitless) }
            ],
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
                { id: 'percentile95', text: t(TEXT, 'percentile95.text', { value: formatValue(statistics?.percentile95, config.isUnitless) }) }
            ],
            status: statistics == null ? undefined : constructStatus(config, statistics.percentile75),
            summaryText: t(TEXT, 'bar.aria', { good: formatValue(config.goodLimit, config.isUnitless), poor: formatValue(config.poorLimit, config.isUnitless) })
        };
    })
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadStatistics();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A band's size is its percentage of the bar, not its raw width. The bands grow in proportion to their sizes, and sizes
// that total less than 1, as layout shift's do, would leave part of the bar empty.
function constructBands(config: WebVitalConfig): WebVitalBand[] {
    const barLimit = establishBarLimit(config);
    const establishBandSize = (width: number): number => (width / barLimit) * 100;
    return [
        { colorClass: 'bg-success-border', id: 'good', size: establishBandSize(config.goodLimit) },
        { colorClass: 'bg-warning-border', id: 'needsImprovement', size: establishBandSize(config.poorLimit - config.goodLimit) },
        { colorClass: 'bg-danger-border', id: 'poor', size: establishBandSize(barLimit - config.poorLimit) }
    ];
}

// The user's bar comes first, then every user's. A bar with no value keeps its place, without a marker.
function constructBars(config: WebVitalConfig, userValue: number | undefined, allUsersValue: number | undefined): WebVitalBar[] {
    const barLimit = establishBarLimit(config);
    const values: { id: WebVitalBar['id']; label: string; value: number | undefined }[] = [
        { id: 'user', label: t(TEXT, 'user.label'), value: userValue },
        { id: 'allUsers', label: t(TEXT, 'allUsers.label'), value: allUsersValue }
    ];
    return values.map(({ id, label, value }) => ({
        id,
        label,
        marker: value == null ? undefined : { isBeyond: value > barLimit, position: Math.min(Math.max(value / barLimit, 0), 1) },
        text: formatValue(value, config.isUnitless)
    }));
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

function establishBarLimit(config: WebVitalConfig): number {
    return config.poorLimit * (1 + BAR_POOR_BAND_SHARE);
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

            <!-- Vitals ─ Each is a section of the page, not a row of a list, so it has a heading and a line above it and
                 no fill. The first follows the browser it is measured in, with no line between them. -->
            <ul class="flex flex-col gap-y-4">
                <li v-for="row in webVitalRows" :key="row.id" class="flex flex-col gap-y-3 text-sm not-first:border-t not-first:border-separator not-first:pt-4">
                    <div class="flex items-start gap-x-3">
                        <div class="min-w-0 flex-1">
                            <h3 class="font-medium">{{ row.label }}</h3>
                            <span class="block text-muted">{{ row.countText }}</span>
                            <Tag v-if="row.status" class="mt-1" :color="row.status.color" :text="row.status.label" />
                        </div>
                        <span class="flex-none text-right">
                            <span v-for="statistic in row.statisticTexts" :key="statistic.id" class="block">{{ statistic.text }}</span>
                        </span>
                    </div>

                    <!-- Bars ─ The 75th percentile against Google's ranges, which the bands show left to right: good,
                             needs improvement, poor. The user's bar sits above every user's on the same scale, so the
                             two markers are compared by position. A marker whose value is past the end of the bar is
                             drawn as an arrow at the end, because a marker there would say the value is at the end.
                             The markers sit outside the bands' rounded clip, so one at either end stays whole. The
                             names and values fit their content and the bars share what is left. -->
                    <div class="flex flex-col gap-y-1">
                        <span class="block text-muted">{{ t(TEXT, 'percentile75.label') }}</span>
                        <dl class="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4">
                            <div v-for="bar in row.bars" :key="bar.id" class="col-span-full grid grid-cols-subgrid items-center" :data-bar="bar.id">
                                <dt>{{ bar.label }}</dt>
                                <dd class="col-span-2 grid grid-cols-subgrid items-center">
                                    <div :aria-label="row.summaryText" class="relative py-1" role="img">
                                        <div class="flex h-3 gap-0.5 overflow-hidden rounded-full">
                                            <div
                                                v-for="band in row.bands"
                                                :key="band.id"
                                                class="h-full basis-0"
                                                :class="band.colorClass"
                                                :data-band="band.id"
                                                :style="{ flexGrow: band.size }"
                                            />
                                        </div>
                                        <template v-if="bar.marker">
                                            <!-- The arrow's point touches the end of the bar. -->
                                            <svg
                                                v-if="bar.marker.isBeyond"
                                                aria-hidden="true"
                                                class="absolute top-1/2 left-full -translate-x-full -translate-y-1/2"
                                                :class="MARKER_ARROW.classes"
                                                data-marker-arrow
                                                :viewBox="MARKER_ARROW.viewBox"
                                            >
                                                <path :d="MARKER_ARROW.path" />
                                            </svg>
                                            <span
                                                v-else
                                                class="absolute top-1/2 -translate-1/2"
                                                :class="MARKER_CLASSES"
                                                data-marker
                                                :style="{ left: `${bar.marker.position * 100}%` }"
                                            />
                                        </template>
                                    </div>
                                    <span class="text-right tabular-nums">{{ bar.text }}</span>
                                </dd>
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
                                        <span
                                            class="block h-full rounded-full bg-meter-used"
                                            :data-part="part.id"
                                            :style="{ width: part.share > 0 ? `max(${part.share * 100}%, 0.25rem)` : '0' }"
                                        />
                                    </span>
                                    <span class="text-right tabular-nums">{{ part.text }}</span>
                                </dd>
                            </div>
                        </dl>
                    </div>
                </li>
            </ul>
        </template>
    </div>
</template>
