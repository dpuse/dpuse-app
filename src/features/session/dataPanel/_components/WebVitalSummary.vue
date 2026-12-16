<script setup lang="ts">
// Shows the average of each web vital measured while the user used the app. Every vital is listed, and one with no
// measurements says so, rather than dropping out of the list.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, shallowRef } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './WebVitalSummary_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { localeId, t } from '@/state/locale';
import { retrieveWebVitalAverages, type WebVitalAverage } from '../_telemetryQuery';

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
    countText: string;
    id: WebVitalConfig['id'];
    label: string;
    valueText: string;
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
    executeImmediate: loadAverages,
    isLoading: averagesAreLoading,
    state: averages
} = useAsyncState(retrieveWebVitalAverages, undefined, {
    onError: (error) => {
        retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your web vitals.', 'dpuse-app.WebVitalSummary.loadAverages', { cause: error }));
    },
    onSuccess: () => {
        retrievalFailure.value = undefined;
    }
});

const webVitalRows = computed<WebVitalRow[]>(() =>
    WEB_VITAL_CONFIGS.map((config) => {
        const average: WebVitalAverage | undefined = averages.value?.find((item) => item.name === config.id);
        const measurementCount = average?.measurementCount ?? 0;
        return {
            countText: t(TEXT, measurementCount === 1 ? 'measurement.one.text' : 'measurement.other.text', {
                count: new Intl.NumberFormat(localeId.value).format(measurementCount)
            }),
            id: config.id,
            label: t(TEXT, config.labelKey),
            valueText: average == null ? t(TEXT, 'unknown.text') : formatAverage(average.average, config.isUnitless)
        };
    })
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadAverages();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function formatAverage(average: number, isUnitless: boolean): string {
    const options: Intl.NumberFormatOptions = isUnitless ? { maximumFractionDigits: 3 } : { maximumFractionDigits: 0, style: 'unit', unit: 'millisecond' };
    return new Intl.NumberFormat(localeId.value, options).format(average);
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="WebVitalSummary">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>

        <BusyBar v-if="averagesAreLoading && !averages" />
        <ErrorNotice v-else-if="retrievalFailure" :failures="[retrievalFailure]" @retry="handleRetry" />

        <ul v-else class="flex flex-col gap-y-1">
            <li v-for="row in webVitalRows" :key="row.id" class="flex items-start gap-x-3 rounded-md bg-zinc-50 px-2 py-1 text-sm dark:bg-zinc-300/10">
                <span class="min-w-0 flex-1">
                    <span class="block font-medium">{{ row.label }}</span>
                    <span class="block text-muted">{{ row.countText }}</span>
                </span>
                <span class="flex-none">{{ row.valueText }}</span>
            </li>
        </ul>
    </div>
</template>
