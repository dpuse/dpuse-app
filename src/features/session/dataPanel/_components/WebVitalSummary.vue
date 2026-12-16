<script setup lang="ts">
// Shows the median, 75th percentile and maximum of each web vital measured while the user used the app, beside the
// range Google counts as good. Timings are skewed by a few slow visits, so the median describes a typical visit better
// than an average would. Every vital is listed, and one with no measurements says so, rather than dropping out.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, shallowRef } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './WebVitalSummary_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { localeId, t } from '@/state/locale';
import { retrieveWebVitalStatistics, type WebVitalStatistics } from '../_telemetryQuery';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebVitalConfig {
    goodLimit: number; // The highest value Google counts as good, from web.dev's thresholds.
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
}

interface WebVitalRow {
    countText: string;
    goodRangeText: string;
    id: WebVitalConfig['id'];
    label: string;
    statisticTexts: { id: 'maximum' | 'median' | 'percentile75'; text: string }[];
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The three Core Web Vitals first, then the two that help explain them.
const WEB_VITAL_CONFIGS: WebVitalConfig[] = [
    { goodLimit: 2500, id: 'LCP', isUnitless: false, labelKey: 'lcp.label' },
    { goodLimit: 200, id: 'INP', isUnitless: false, labelKey: 'inp.label' },
    { goodLimit: 0.1, id: 'CLS', isUnitless: true, labelKey: 'cls.label' },
    { goodLimit: 1800, id: 'FCP', isUnitless: false, labelKey: 'fcp.label' },
    { goodLimit: 800, id: 'TTFB', isUnitless: false, labelKey: 'ttfb.label' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadStatistics,
    isLoading: statisticsAreLoading,
    state: allStatistics
} = useAsyncState(retrieveWebVitalStatistics, undefined, {
    onError: (error) => {
        retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your web vitals.', 'dpuse-app.WebVitalSummary.loadStatistics', { cause: error }));
    },
    onSuccess: () => {
        retrievalFailure.value = undefined;
    }
});

const webVitalRows = computed<WebVitalRow[]>(() =>
    WEB_VITAL_CONFIGS.map((config) => {
        const statistics: WebVitalStatistics | undefined = allStatistics.value?.find((item) => item.name === config.id);
        const measurementCount = statistics?.measurementCount ?? 0;
        return {
            countText: t(TEXT, measurementCount === 1 ? 'measurement.one.text' : 'measurement.other.text', {
                count: new Intl.NumberFormat(localeId.value).format(measurementCount)
            }),
            goodRangeText: t(TEXT, 'goodRange.text', { value: formatValue(config.goodLimit, config.isUnitless) }),
            id: config.id,
            label: t(TEXT, config.labelKey),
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

function formatValue(value: number | undefined, isUnitless: boolean): string {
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

        <ul v-else class="flex flex-col gap-y-1">
            <li v-for="row in webVitalRows" :key="row.id" class="flex items-start gap-x-3 rounded-md bg-zinc-50 px-2 py-1 text-sm dark:bg-zinc-300/10">
                <span class="min-w-0 flex-1">
                    <span class="block font-medium">{{ row.label }}</span>
                    <span class="block text-muted">{{ row.countText }}</span>
                    <span class="block text-muted">{{ row.goodRangeText }}</span>
                </span>
                <span class="flex-none text-right">
                    <span v-for="statistic in row.statisticTexts" :key="statistic.id" class="block">{{ statistic.text }}</span>
                </span>
            </li>
        </ul>
    </div>
</template>
