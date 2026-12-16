<script setup lang="ts">
// Shows the average and 75th percentile of each web vital measured while the user used the app. Google judges a vital
// at its 75th percentile, which a few slow measurements move more than they move the average. Every vital is listed,
// and one with no measurements says so, rather than dropping out of the list.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, shallowRef } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './WebVitalSummary_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { localeId, t } from '@/state/locale';
import { retrieveWebVitalStatisticss, type WebVitalStatistics } from '../_telemetryQuery';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebVitalConfig {
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
}

interface WebVitalRow {
    averageText: string;
    countText: string;
    id: WebVitalConfig['id'];
    label: string;
    percentile75Text: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The three Core Web Vitals first, then the two that help explain them.
const WEB_VITAL_CONFIGS: WebVitalConfig[] = [
    { id: 'LCP', isUnitless: false, labelKey: 'lcp.label' },
    { id: 'INP', isUnitless: false, labelKey: 'inp.label' },
    { id: 'CLS', isUnitless: true, labelKey: 'cls.label' },
    { id: 'FCP', isUnitless: false, labelKey: 'fcp.label' },
    { id: 'TTFB', isUnitless: false, labelKey: 'ttfb.label' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const retrievalFailure = shallowRef<AppFailure>();
const {
    executeImmediate: loadStatistics,
    isLoading: statisticsAreLoading,
    state: allStatistics
} = useAsyncState(retrieveWebVitalStatisticss, undefined, {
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
            id: config.id,
            label: t(TEXT, config.labelKey),
            averageText: t(TEXT, 'average.text', { value: formatValue(statistics?.average, config.isUnitless) }),
            percentile75Text: t(TEXT, 'percentile75.text', { value: formatValue(statistics?.percentile75, config.isUnitless) })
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
                </span>
                <span class="flex-none text-right">
                    <span class="block">{{ row.averageText }}</span>
                    <span class="block">{{ row.percentile75Text }}</span>
                </span>
            </li>
        </ul>
    </div>
</template>
