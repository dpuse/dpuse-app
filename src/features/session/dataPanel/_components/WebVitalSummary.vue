<script setup lang="ts">
// Shows each web vital measured while the user used the app in one browser as one chart: a bar for every user's 75th
// percentile, then one for the user's own, each against the ranges Google counts as good and poor and DPUse's own
// stricter very good range. Each browser performs differently, so the user chooses one, starting with this one. Under each bar
// are its median and 95th percentile. Timings are skewed by a few slow visits, so the median describes a typical visit
// better than an average would, and the 95th percentile shows the slow visits where the maximum would show one freak
// measurement. Under the user's bar are the parts the vital's time went on, so a slow vital shows what to fix. Every
// user's bar comes first, so a slow vital shows whether the problem is this browser or the app. Every vital is listed,
// and one with no measurements says so, rather than dropping out. A row of tiles above the vitals gives each one's
// rating, so the user sees how the app performs without reading a chart. The tiles leave the figures to the charts,
// because a figure means little to a user who only wants to know how the app is doing. Each tile is a link to its
// vital's chart further down the page. A vital's breakdown is closed until asked for, so the page stays short for a user
// who only wants the ratings and the bars.

// ── External Dependencies & Registrations
import { ChartNoAxesColumnIcon, ChevronDownIcon } from '@lucide/vue';
import { computed, ref, shallowRef, useId, useTemplateRef } from 'vue';
import { useAsyncState, usePreferredReducedMotion } from '@vueuse/core';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { getBrowserId } from '@/observability/eventTracking';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { TEXT } from './WebVitalSummary_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { formatLocaleId, localeId, t } from '@/state/locale';
import { retrieveWebVitalStatistics, type WebVitalBaselineStatistics, type WebVitalPartId, type WebVitalStatistics } from '../_telemetryQuery';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import HelpButton from '@/features/library/HelpButton.vue';
import HelpGuide from '@/features/library/HelpGuide.vue';
import SelectInput from '@/components/ui/SelectInput.vue';
import Tag from '@/components/ui/Tag.vue';
import Tooltip from '@/components/ui/Tooltip.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebVitalConfig {
    descriptionKey: keyof typeof TEXT; // One sentence on what the vital measures, shown under its name.
    goodLimit: number; // The highest value Google counts as good, from web.dev's thresholds.
    id: 'CLS' | 'FCP' | 'INP' | 'LCP' | 'TTFB'; // The short name 'web-vitals' reports, which the events carry.
    isUnitless: boolean; // Layout shift is a score. Every other vital is a time in milliseconds.
    labelKey: keyof typeof TEXT;
    parts: WebVitalPartConfig[]; // In the order they happen.
    poorLimit: number; // The value above which Google counts a vital as poor, from web.dev's thresholds.
    shortLabelKey: keyof typeof TEXT; // The vital's abbreviation, which names its tile.
    veryGoodLimit: number; // The highest value DPUse counts as very good, which is stricter than Google's good limit.
}

interface WebVitalPartConfig {
    id: WebVitalPartId;
    labelKey: keyof typeof TEXT;
}

interface WebVitalRow {
    bands: WebVitalBand[];
    bars: WebVitalBar[];
    descriptionText: string;
    id: WebVitalConfig['id'];
    label: string;
    parts: WebVitalPart[];
    rangesText: string; // What the bars measure and the limits they are drawn against.
    shortLabel: string;
    status: WebVitalStatus | undefined; // None until the vital has a measurement.
    summaryText: string; // The ranges every bar is drawn against, in words, for screen readers.
}

// One of Google's three ranges, which every bar of a vital shows left to right.
interface WebVitalBand {
    colorClass: string;
    id: Exclude<WebVitalStatus['id'], 'veryGood'>;
    size: number; // A percentage of the bar.
    veryGoodShare: number; // How much of the band DPUse counts as very good, from 0 to 1. Only the good band has any.
}

// A 75th percentile against Google's ranges, drawn as a bar of the three bands with a marker for the value. Every
// user's and the user's each take a bar of their own, one above the other on the same scale, so the two are compared by
// position and neither marker hides the other.
interface WebVitalBar {
    countText: string | undefined; // The number of measurements, for the user's bar only.
    figures: WebVitalFigure[]; // The median and 95th percentile, shown under the bar.
    id: 'allUsers' | 'user';
    label: string;
    marker: WebVitalMarker | undefined; // None until the value is known.
    range: WebVitalRange | undefined; // None until both of its ends are known.
    value: WebVitalFigure; // The 75th percentile, shown at the end of the bar.
}

interface WebVitalFigure {
    block: WebVitalBlock;
    id: 'median' | 'percentile75' | 'percentile95';
    text: string;
}

// The small block before a figure, in the colour of the range the figure falls in, so the user sees each figure's
// rating without finding its place on the bar.
interface WebVitalBlock {
    colorClass: string;
    label: string | undefined; // The range's name, because colour alone does not reach every user. None for an unknown figure.
}

interface WebVitalMarker {
    isBeyond: boolean; // The value is past the end of the bar, so an arrow at the end stands for it.
    position: number; // How far along the bar, from 0 to 1.
}

// The spread of a vital's measurements, drawn as a thin line across the bar from the median to the 95th percentile, as
// a box plot draws it. One line, not a marker for each figure, because figures close together would hide each other.
// An end past the end of the bar stops there.
interface WebVitalRange {
    end: number; // How far along the bar the 95th percentile is, from 0 to 1.
    start: number; // How far along the bar the median is, from 0 to 1.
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
    id: 'good' | 'needsImprovement' | 'poor' | 'veryGood';
    label: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The three Core Web Vitals first, then the two that help explain them. Google publishes no range stricter than good, so
// each very good limit is DPUse's own: about what the fastest tenth of websites achieve on desktop at their 75th
// percentile, from corewebvitals.io's December 2026 figures.
const WEB_VITAL_CONFIGS: WebVitalConfig[] = [
    {
        descriptionKey: 'lcp.text',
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
        poorLimit: 4000,
        shortLabelKey: 'lcpShort.label',
        veryGoodLimit: 750
    },
    {
        descriptionKey: 'inp.text',
        goodLimit: 200,
        id: 'INP',
        isUnitless: false,
        labelKey: 'inp.label',
        parts: [
            { id: 'inpInputDelay', labelKey: 'inputDelay.label' },
            { id: 'inpProcessingDuration', labelKey: 'processingDuration.label' },
            { id: 'inpPresentationDelay', labelKey: 'presentationDelay.label' }
        ],
        poorLimit: 500,
        shortLabelKey: 'inpShort.label',
        veryGoodLimit: 50
    },
    {
        descriptionKey: 'cls.text',
        goodLimit: 0.1,
        id: 'CLS',
        isUnitless: true,
        labelKey: 'cls.label',
        parts: [],
        poorLimit: 0.25,
        shortLabelKey: 'clsShort.label',
        veryGoodLimit: 0.025
    },
    {
        descriptionKey: 'fcp.text',
        goodLimit: 1800,
        id: 'FCP',
        isUnitless: false,
        labelKey: 'fcp.label',
        parts: [
            { id: 'fcpTimeToFirstByte', labelKey: 'timeToFirstByte.label' },
            { id: 'fcpFirstByteToFCP', labelKey: 'firstByteToFCP.label' }
        ],
        poorLimit: 3000,
        shortLabelKey: 'fcpShort.label',
        veryGoodLimit: 600
    },
    {
        descriptionKey: 'ttfb.text',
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
        poorLimit: 1800,
        shortLabelKey: 'ttfbShort.label',
        veryGoodLimit: 300
    }
];

// The bar runs a quarter past the poor limit, so the poor range has room to show. A value beyond its end sits at the end.
const BAR_POOR_BAND_SHARE = 0.25;
const BLOCK_COLOR_CLASSES: Record<WebVitalStatus['id'], string> = {
    good: 'bg-band-success',
    needsImprovement: 'bg-band-warning',
    poor: 'bg-band-danger',
    veryGood: 'bg-success-mark'
};
const MARKER_CLASSES = 'h-4 w-1 rounded-full bg-emphasis ring-1 ring-surface'; // Edged in the surface colour, so it shows on any band.
// The arrow that stands for a marker whose value is past the end of the bar.
const MARKER_ARROW = { classes: 'h-4 w-2 fill-emphasis', path: 'M0 0 8 8 0 16Z', viewBox: '0 0 8 16' };
// ── Help ─ How to read a chart, a line for each thing drawn, and the library page that says more.
const HELP_TEXT_KEYS: (keyof typeof TEXT)[] = ['help.marker.text', 'help.ranges.text', 'help.spread.text', 'help.breakdown.text'];
const HELP_PAGE = { anchor: 'analyse-your-activity', slug: 'settings/manage-data' };

const THIS_BROWSER_ID = getBrowserId();
const UNKNOWN_BROWSER_ID = 'unknown'; // Stands for events recorded before browsers had an id, which all share one entry.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Help ─ Closed until asked for, so the page stays short for a user who needs no help.
const helpId = useId();
const helpIsExpanded = ref(false);

const tilesLabelId = useId();
// ── Tile Links ─ Each tile scrolls the page to its vital, whose heading takes the id the tile links to.
const vitalIdPrefix = useId();
const vitalHeadingElements = useTemplateRef<HTMLElement[]>('vitalHeading');
const reducedMotion = usePreferredReducedMotion();
const expandedBreakdownVitalIds = ref(new Set<WebVitalConfig['id']>()); // Each vital's breakdown opens and closes alone.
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
        const limitTexts = {
            good: formatValue(config.goodLimit, config.isUnitless),
            poor: formatValue(config.poorLimit, config.isUnitless),
            veryGood: formatValue(config.veryGoodLimit, config.isUnitless)
        };
        return {
            bands: constructBands(config),
            bars: constructBars(config, statistics, baselineStatistics),
            descriptionText: t(TEXT, config.descriptionKey),
            id: config.id,
            label: t(TEXT, config.labelKey),
            parts: constructParts(config, statistics),
            rangesText: t(TEXT, 'ranges.text', limitTexts),
            shortLabel: t(TEXT, config.shortLabelKey),
            status: statistics == null ? undefined : constructStatus(config, statistics.percentile75),
            summaryText: t(TEXT, 'bar.aria', limitTexts)
        };
    })
);

// ── Help ─ The question the guide hands to the Assistant carries the user's own results, because the Assistant cannot
// see the page.
const assistantQuestionText = computed(() => {
    const resultTexts: string[] = [];
    for (const row of webVitalRows.value) {
        const value = row.bars.find((bar) => bar.id === 'user')?.value.text;
        if (value !== undefined && row.status) resultTexts.push(t(TEXT, 'help.questionResult.text', { label: row.shortLabel, status: row.status.label, value }));
    }
    return resultTexts.length === 0
        ? t(TEXT, 'help.questionEmpty.text')
        : t(TEXT, 'help.question.text', { results: new Intl.ListFormat(localeId.value, { style: 'short', type: 'unit' }).format(resultTexts) });
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadStatistics();
}

function handleToggleBreakdown(vitalId: WebVitalConfig['id']): void {
    if (!expandedBreakdownVitalIds.value.delete(vitalId)) expandedBreakdownVitalIds.value.add(vitalId);
}

// Focus goes to the vital's heading, so a keyboard or screen reader user carries on from the vital and not from the
// tiles. The focus itself does not scroll, because that would jump before the smooth scroll could start.
function handleShowVital(vitalId: WebVitalConfig['id']): void {
    const headingElement = vitalHeadingElements.value?.find((element) => element.id === constructVitalElementId(vitalId));
    if (!headingElement) return;
    headingElement.focus({ preventScroll: true });
    headingElement.closest('li')?.scrollIntoView({ behavior: reducedMotion.value === 'reduce' ? 'auto' : 'smooth', block: 'start' });
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A band's size is its percentage of the bar, not its raw width. The bands grow in proportion to their sizes, and sizes
// that total less than 1, as layout shift's do, would leave part of the bar empty.
function constructBands(config: WebVitalConfig): WebVitalBand[] {
    const barLimit = establishBarLimit(config);
    const establishBandSize = (width: number): number => (width / barLimit) * 100;
    return [
        { colorClass: 'bg-band-success', id: 'good', size: establishBandSize(config.goodLimit), veryGoodShare: config.veryGoodLimit / config.goodLimit },
        { colorClass: 'bg-band-warning', id: 'needsImprovement', size: establishBandSize(config.poorLimit - config.goodLimit), veryGoodShare: 0 },
        { colorClass: 'bg-band-danger', id: 'poor', size: establishBandSize(barLimit - config.poorLimit), veryGoodShare: 0 }
    ];
}

// Every user's bar comes first, as the reference, then the user's, so the user's parts sit directly under the bar they
// explain. A bar with no value keeps its place, without a marker.
function constructBars(config: WebVitalConfig, statistics: WebVitalStatistics | undefined, baselineStatistics: WebVitalBaselineStatistics | undefined): WebVitalBar[] {
    const barLimit = establishBarLimit(config);
    const measurementCount = statistics?.measurementCount ?? 0;
    const measurementCountText = t(TEXT, measurementCount === 1 ? 'measurement.one.text' : 'measurement.other.text', {
        count: new Intl.NumberFormat(formatLocaleId.value).format(measurementCount)
    });
    const establishPosition = (value: number): number => Math.min(Math.max(value / barLimit, 0), 1);
    const sources: { countText: string | undefined; figures: WebVitalBaselineStatistics | undefined; id: WebVitalBar['id']; label: string }[] = [
        { countText: undefined, figures: baselineStatistics, id: 'allUsers', label: t(TEXT, 'allUsers.label') },
        { countText: measurementCountText, figures: statistics, id: 'user', label: t(TEXT, 'user.label') }
    ];
    return sources.map(({ countText, figures, id, label }) => {
        const { median, percentile75, percentile95 } = figures ?? {};
        return {
            countText,
            figures: [
                { block: constructBlock(config, median), id: 'median', text: t(TEXT, 'median.text', { value: formatValue(median, config.isUnitless) }) },
                { block: constructBlock(config, percentile95), id: 'percentile95', text: t(TEXT, 'percentile95.text', { value: formatValue(percentile95, config.isUnitless) }) }
            ],
            id,
            label,
            marker: percentile75 == null ? undefined : { isBeyond: percentile75 > barLimit, position: establishPosition(percentile75) },
            range: median == null || percentile95 == null ? undefined : { end: establishPosition(percentile95), start: establishPosition(median) },
            value: { block: constructBlock(config, percentile75), id: 'percentile75', text: formatValue(percentile75, config.isUnitless) }
        };
    });
}

function constructBlock(config: WebVitalConfig, value: number | null | undefined): WebVitalBlock {
    if (value == null) return { colorClass: 'bg-meter-free', label: undefined };
    const status = constructStatus(config, value);
    return { colorClass: BLOCK_COLOR_CLASSES[status.id], label: status.label };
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
// Very good is DPUse's own range, at the start of Google's good range.
function constructStatus(config: WebVitalConfig, value: number): WebVitalStatus {
    if (value <= config.veryGoodLimit) return { color: 'success', id: 'veryGood', label: t(TEXT, 'status.veryGood.label') };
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
        tag: statistics == null ? undefined : new Intl.DateTimeFormat(formatLocaleId.value, { dateStyle: 'medium' }).format(new Date(statistics.lastMeasuredAt))
    };
}

function constructBreakdownElementId(vitalId: WebVitalConfig['id']): string {
    return `${vitalIdPrefix}-${vitalId}-breakdown`;
}

function constructVitalElementId(vitalId: WebVitalConfig['id']): string {
    return `${vitalIdPrefix}-${vitalId}`;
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
    return new Intl.NumberFormat(formatLocaleId.value, options).format(value);
}
</script>

<template>
    <div class="@container flex flex-col gap-y-5" data-region="WebVitalSummary">
        <!-- Intro and Help ─ The help button sits at the end of the intro, where reading ends and directly over the
             guide it opens. The guide to the charts opens in place under the two, so the user keeps their figures in
             view. -->
        <div class="flex flex-col gap-y-2 text-sm">
            <!-- The intro wraps around the button, so only its last two lines are shortened, which matters most on a
                 narrow screen. A float cannot be placed at the bottom of its container, so an empty float above the
                 button, two lines shorter than the intro, pushes it down to the last two lines. The height of that
                 float is a share of the intro's own height, which is only known because the intro is stretched by a
                 flex row. The button is a float too, so it has to come before the text it sits beside. Its box is two
                 lines high, which leaves clear space above the icon, and the box is moved down 4px, so the icon is
                 level with the last line. The box is moved, not the button, because a class on 'HelpButton' lands on
                 its tooltip wrapper, which has no box. -->
            <div class="flex">
                <div class="min-w-0 flex-1 before:float-right before:h-[calc(100%-2lh)] before:content-['']" data-intro>
                    <span class="relative top-1 float-right clear-right ml-2 flex h-[2lh] items-end">
                        <HelpButton v-model="helpIsExpanded" :controls="helpId" :label="t(TEXT, 'help.label')" />
                    </span>
                    <p class="text-muted">{{ t(TEXT, 'intro.text') }}</p>
                </div>
            </div>
            <HelpGuide
                :id="helpId"
                :is-expanded="helpIsExpanded"
                :assistant-question="assistantQuestionText"
                :page-anchor="HELP_PAGE.anchor"
                :page-slug="HELP_PAGE.slug"
                :screen-label="t(TEXT, 'screen.label')"
            >
                <ul class="flex list-disc flex-col gap-y-1 pl-5">
                    <li v-for="helpTextKey in HELP_TEXT_KEYS" :key="helpTextKey">{{ t(TEXT, helpTextKey) }}</li>
                </ul>
            </HelpGuide>
        </div>

        <BusyBar v-if="statisticsAreLoading && !allStatistics" />
        <ErrorNotice v-else-if="retrievalFailure" :failures="[retrievalFailure]" @retry="handleRetry" />

        <template v-else>
            <SelectInput v-model="selectedBrowserId" :label="t(TEXT, 'browser.select.label')" :options="browserOptions" />

            <!-- Tiles ─ Every vital's rating at a glance, before the charts that explain them. A vital with no
                 measurements keeps its tile, with a grey 'Unknown' in place of a rating. Their label has the look and
                 spacing of the 'Browser' select's label over them, because both name what is directly under them. A
                 tile is a link to its vital, so a screen reader says it leads somewhere. The click is handled here, so
                 the link never changes the page's address. -->
            <div class="flex flex-col gap-y-1 text-sm">
                <span :id="tilesLabelId" class="field-label">{{ t(TEXT, 'tiles.label') }}</span>
                <ul :aria-labelledby="tilesLabelId" class="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
                    <li v-for="row in webVitalRows" :key="row.id" :data-tile="row.id">
                        <a
                            class="flex flex-col items-start gap-y-1.5 rounded-md border border-separator p-3 hover:state-hover active:state-press"
                            :href="`#${constructVitalElementId(row.id)}`"
                            @click.prevent="handleShowVital(row.id)"
                        >
                            <abbr class="font-medium no-underline" :title="row.label">{{ row.shortLabel }}</abbr>
                            <Tag :color="row.status?.color" :text="row.status?.label ?? t(TEXT, 'unknown.text')" />
                        </a>
                    </li>
                </ul>
            </div>

            <!-- Vitals ─ Each is a section of the page, not a row of a list, so it has a section heading and a line
                 above it and no fill. The first has its line too, because the browser and the ratings come before it.
                 The space around the line is wider than any space inside a vital, so the vitals stand apart. Every
                 vital's chart takes its columns from this one grid, so the names, bars and values line up down the
                 page. In a narrow panel the grid has two columns, for a name and its value, and each bar runs the full
                 width under them, because three columns would leave a bar too short to read. A vital that a tile
                 scrolls to stops with its line just out of view ('-scroll-mt-px'), so its heading is as far under the
                 header as the top of the page is, and its line never doubles the header's. -->
            <ul class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-5 @lg:grid-cols-[auto_minmax(0,1fr)_auto]">
                <li v-for="row in webVitalRows" :key="row.id" class="col-span-full grid -scroll-mt-px grid-cols-subgrid gap-y-3 border-t border-separator pt-4 text-sm">
                    <!-- Heading ─ The rating sits beside the heading alone, so the text under it runs the full width. A
                         vital with no measurements keeps its rating, as a grey 'Unknown', as its tile does. -->
                    <div class="col-span-full">
                        <div class="flex items-start gap-x-3">
                            <h3 :id="constructVitalElementId(row.id)" ref="vitalHeading" class="min-w-0 flex-1 heading-section" tabindex="-1">{{ row.label }}</h3>
                            <Tag class="flex-none" :color="row.status?.color" data-status :text="row.status?.label ?? t(TEXT, 'unknown.text')" />
                        </div>
                        <p class="mt-2 text-muted" data-description>{{ row.descriptionText }}</p>
                        <span class="mt-1 block text-muted">{{ row.rangesText }}</span>
                    </div>

                    <!-- Chart ─ The names and values fit their content and every bar starts and ends at the same
                             place. The two 75th percentiles come first, each against Google's ranges, which the bands
                             show left to right: good, needs improvement, poor. The darker first part of the good band
                             is DPUse's very good range, set apart by a gap as the bands are. A marker whose value is
                             past the end of the bar is drawn as an arrow at the end, because a marker there would say
                             the value is at the end. The markers sit outside the bands' rounded clip, so one at either
                             end stays whole. In a narrow panel a bar's name and value share a line, with the bar and
                             then its statistics under them. The bar and its value then take their places in the row's
                             own grid ('contents'), because they are not on one line. -->
                    <dl class="col-span-full grid grid-cols-subgrid gap-y-0.5">
                        <div v-for="bar in row.bars" :key="bar.id" class="col-span-full grid grid-cols-subgrid items-center not-first:mt-2" :data-bar="bar.id">
                            <dt class="col-start-1 row-start-1">{{ bar.label }}</dt>
                            <dd class="contents @lg:col-span-2 @lg:grid @lg:grid-cols-subgrid @lg:items-center">
                                <div :aria-label="row.summaryText" class="relative col-span-full row-start-2 py-1 @lg:col-auto @lg:row-auto" role="img">
                                    <div class="flex h-2 gap-0.5 overflow-hidden rounded-full">
                                        <!-- A band with a very good range is drawn as two parts with the bar's own gap
                                             between them, so its colour goes on the second part, not on the band. -->
                                        <div
                                            v-for="band in row.bands"
                                            :key="band.id"
                                            class="flex h-full basis-0 gap-0.5"
                                            :class="band.veryGoodShare > 0 ? '' : band.colorClass"
                                            :data-band="band.id"
                                            :style="{ flexGrow: band.size }"
                                        >
                                            <template v-if="band.veryGoodShare > 0">
                                                <div class="h-full flex-none bg-success-mark" data-very-good :style="{ width: `${band.veryGoodShare * 100}%` }" />
                                                <div class="h-full min-w-0 flex-1" :class="band.colorClass" />
                                            </template>
                                        </div>
                                    </div>
                                    <!-- Range ─ From the median to the 95th percentile, under the marker. Edged in the surface
                                         colour, as the marker is, so it shows on the dark very good range. -->
                                    <span
                                        v-if="bar.range"
                                        class="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-emphasis ring-1 ring-surface"
                                        data-range
                                        :style="{ left: `${bar.range.start * 100}%`, width: `${(bar.range.end - bar.range.start) * 100}%` }"
                                    />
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
                                <span class="col-start-2 row-start-1 text-right tabular-nums @lg:col-auto @lg:row-auto" data-value>
                                    <Tooltip :text="bar.value.block.label">
                                        <span class="whitespace-nowrap">
                                            <span
                                                :aria-hidden="bar.value.block.label === undefined"
                                                :aria-label="bar.value.block.label"
                                                class="mr-1.5 inline-block size-2.5 rounded-xs"
                                                :class="bar.value.block.colorClass"
                                                :data-block="bar.value.id"
                                                role="img"
                                            />{{ bar.value.text }}</span
                                        >
                                    </Tooltip>
                                </span>
                            </dd>
                            <!-- Statistics ─ The user's end with the button that opens their breakdown, level with
                                 their last line, where reading ends, as the help button ends the intro. The button has
                                 a column of its own beside the text, so the text wraps short of it on every line. A
                                 float pushed down to the last line is not used, because text that only just fills one
                                 line would then leave the button on a line by itself. The button's box is one line
                                 high, so the button, which is taller, adds no height to the line. The space over the
                                 text keeps the button's hover fill clear of the bar. -->
                            <dd class="col-span-full row-start-3 mt-1 flex items-end gap-x-2 text-muted @lg:col-auto @lg:col-start-2 @lg:row-auto">
                                <span class="min-w-0 flex-1" data-statistics>
                                    <!-- A block stands on the text's baseline and is as tall as its capitals. -->
                                    <template v-for="(figure, index) in bar.figures" :key="figure.id">
                                        <template v-if="index > 0">{{ ' · ' }}</template>
                                        <Tooltip :text="figure.block.label">
                                            <span class="whitespace-nowrap">
                                                <span
                                                    :aria-hidden="figure.block.label === undefined"
                                                    :aria-label="figure.block.label"
                                                    class="mr-1.5 inline-block size-2.5 rounded-xs"
                                                    :class="figure.block.colorClass"
                                                    :data-block="figure.id"
                                                    role="img"
                                                />{{ figure.text }}</span
                                            >
                                        </Tooltip>
                                    </template>
                                    <template v-if="bar.countText !== undefined">{{ ` · ${bar.countText}` }}</template>
                                </span>
                                <span v-if="bar.id === 'user' && row.parts.length > 0" class="flex h-lh flex-none items-center">
                                    <!-- A chart icon with a chevron and no words, as the help button is. The
                                         icon is a column chart turned on its side, so its bars run across as the
                                         breakdown's do. The chevron points down, because the breakdown opens under
                                         the button, and turns up while it is open. -->
                                    <Tooltip :text="t(TEXT, 'breakdown.label')">
                                        <ActionWrapper
                                            :aria-controls="constructBreakdownElementId(row.id)"
                                            :aria-expanded="expandedBreakdownVitalIds.has(row.id)"
                                            :aria-label="t(TEXT, 'breakdown.label')"
                                            class="flex h-7 flex-none items-center gap-x-0.5 rounded-md px-1 hover:state-hover active:state-press"
                                            data-breakdown-button
                                            @click="handleToggleBreakdown(row.id)"
                                        >
                                            <ChartNoAxesColumnIcon aria-hidden="true" class="size-5 flex-none rotate-90" :stroke-width="1.5" />
                                            <ChevronDownIcon
                                                aria-hidden="true"
                                                class="size-3.5 flex-none transition-transform"
                                                :class="{ 'rotate-180': expandedBreakdownVitalIds.has(row.id) }"
                                                :stroke-width="2"
                                            />
                                        </ActionWrapper>
                                    </Tooltip>
                                </span>
                            </dd>
                        </div>
                    </dl>

                    <!-- Breakdown ─ The user's parts, each at its own 75th percentile, so they need not add up to the
                             vital's. The part bars are drawn against the vital's 75th percentile, not against Google's
                             ranges as the bars over them are, so they sit in a box of their own, in the sidebar's
                             grey, with a heading and are not read on the same scale. Each part has its own bar and the
                             bars are not stacked, because a stack would read as a sum. A part with any time keeps a
                             sliver of bar, so it never looks like none. The box has columns of its own, so its long
                             part names do not widen the name column of the bars over it. The box is closed until
                             the button under the user's bar opens it, as the help guide is. It is hidden, not
                             removed, while closed, so the button's 'aria-controls' always names an element. Where the
                             bars have a column of their own, the box starts under the user's bar and not under the
                             names, because it opens from the button under that bar. -->
                    <div
                        v-if="row.parts.length > 0"
                        v-show="expandedBreakdownVitalIds.has(row.id)"
                        :id="constructBreakdownElementId(row.id)"
                        class="col-span-full grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-md bg-backdrop p-3 @lg:col-span-2 @lg:col-start-2 @lg:grid-cols-[auto_minmax(0,1fr)_auto]"
                        data-breakdown
                    >
                        <h4 class="col-span-full heading-block">{{ t(TEXT, 'breakdown.label') }}</h4>
                        <p class="col-span-full mb-1 text-muted">{{ t(TEXT, 'breakdown.text') }}</p>
                        <dl class="col-span-full grid grid-cols-subgrid gap-y-0.5">
                            <!-- Part ─ In a narrow panel its name and value share a line and its bar runs under them, as
                                 a vital's bars do. -->
                            <div v-for="part in row.parts" :key="part.id" class="col-span-full grid grid-cols-subgrid items-center not-first:mt-1.5 @lg:not-first:mt-0">
                                <dt class="col-start-1 row-start-1">{{ part.label }}</dt>
                                <dd class="contents @lg:col-span-2 @lg:grid @lg:grid-cols-subgrid @lg:items-center">
                                    <span
                                        aria-hidden="true"
                                        class="col-span-full row-start-2 my-1 h-2 overflow-hidden rounded-full bg-meter-free @lg:col-auto @lg:row-auto @lg:my-0"
                                    >
                                        <span
                                            class="block h-full rounded-full bg-meter-used"
                                            :data-part="part.id"
                                            :style="{ width: part.share > 0 ? `max(${part.share * 100}%, 0.25rem)` : '0' }"
                                        />
                                    </span>
                                    <span class="col-start-2 row-start-1 text-right tabular-nums @lg:col-auto @lg:row-auto">{{ part.text }}</span>
                                </dd>
                            </div>
                        </dl>
                    </div>
                </li>
            </ul>
        </template>
    </div>
</template>
