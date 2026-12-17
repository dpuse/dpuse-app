<script setup lang="ts">
// Shows the median, 75th percentile and maximum of each web vital measured while the user used the app in one browser,
// beside the range Google counts as good. Each browser performs differently, so the user chooses one, starting with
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

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebVitalConfig {
    causes: WebVitalCauseConfig[];
    goodLimit: number; // The highest value Google counts as good, from web.dev's thresholds.
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
    parts: WebVitalPartConfig[]; // In the order they happen.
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
    baselineTexts: { id: 'median' | 'percentile75'; label: string; text: string }[];
    causeTexts: { id: WebVitalCauseConfig['id']; label: string; text: string }[];
    countText: string;
    goodRangeText: string;
    id: WebVitalConfig['id'];
    label: string;
    partTexts: { id: WebVitalPartId; label: string; text: string }[];
    statisticTexts: { id: 'maximum' | 'median' | 'percentile75'; text: string }[];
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
        ]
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
        ]
    },
    { causes: [{ id: 'worstTarget', labelKey: 'shiftedElement.label' }], goodLimit: 0.1, id: 'CLS', isUnitless: true, labelKey: 'cls.label', parts: [] },
    {
        causes: [],
        goodLimit: 1800,
        id: 'FCP',
        isUnitless: false,
        labelKey: 'fcp.label',
        parts: [
            { id: 'fcpTimeToFirstByte', labelKey: 'timeToFirstByte.label' },
            { id: 'fcpFirstByteToFCP', labelKey: 'firstByteToFCP.label' }
        ]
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
        ]
    }
];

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
            partTexts: config.parts.map((part) => ({ id: part.id, label: t(TEXT, part.labelKey), text: formatValue(statistics?.[part.id], false) })),
            statisticTexts: [
                { id: 'median', text: t(TEXT, 'median.text', { value: formatValue(statistics?.median, config.isUnitless) }) },
                { id: 'percentile75', text: t(TEXT, 'percentile75.text', { value: formatValue(statistics?.percentile75, config.isUnitless) }) },
                { id: 'maximum', text: t(TEXT, 'maximum.text', { value: formatValue(statistics?.maximum, config.isUnitless) }) }
            ]
        };
    })
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadStatistics();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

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
                            <span class="block text-muted">{{ row.goodRangeText }}</span>
                        </span>
                        <span class="flex-none text-right">
                            <span v-for="statistic in row.statisticTexts" :key="statistic.id" class="block">{{ statistic.text }}</span>
                        </span>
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

                    <!-- Parts ─ Each at its own 75th percentile, so they need not add up to the vital's. -->
                    <div v-if="row.partTexts.length > 0">
                        <span class="block text-muted">{{ t(TEXT, 'parts.label') }}</span>
                        <dl>
                            <div v-for="part in row.partTexts" :key="part.id" class="flex gap-x-3">
                                <dt class="min-w-0 flex-1">{{ part.label }}</dt>
                                <dd class="flex-none text-right">{{ part.text }}</dd>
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
