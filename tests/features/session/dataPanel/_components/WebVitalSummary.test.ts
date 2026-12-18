// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import WebVitalSummary from '@/features/session/dataPanel/_components/WebVitalSummary.vue';
import { retrieveWebVitalStatistics, type WebVitalBaselineStatistics, type WebVitalStatistics } from '@/features/session/dataPanel/_telemetryQuery';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/observability/eventTracking', () => ({ getBrowserId: (): string => 'thisBrowser' }));
vi.mock('@/features/session/dataPanel/_telemetryQuery', () => ({ retrieveWebVitalStatistics: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.clearAllMocks();
});

describe('WebVitalSummary bar', () => {
    it.each([
        { percentile75: 2500, status: 'Good' },
        { percentile75: 2501, status: 'Needs improvement' },
        { percentile75: 4000, status: 'Needs improvement' },
        { percentile75: 4001, status: 'Poor' }
    ])('says a 75th percentile of $percentile75 ms is $status', async ({ percentile75, status }) => {
        const wrapper = await mountSummary([buildStatistics({ percentile75 })]);

        expect(findLcpRow(wrapper).text()).toContain(status);
    });

    it('places the user and all users along the bar, which runs a quarter past the poor limit', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 2500 })], [buildBaselineStatistics({ percentile75: 4000 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-marker="user"]').attributes('style')).toContain('left: 50%');
        expect(row.find('[data-marker="allUsers"]').attributes('style')).toContain('left: 80%');
    });

    it('fills the whole bar with the three ranges, for a vital whose limits are fractions too', async () => {
        const wrapper = await mountSummary([]);

        const bandSizes = wrapper.findAll('li').map((row) =>
            row
                .findAll('[data-band]')
                .map((band) => Number((band.element as HTMLElement).style.flexGrow))
                .map((size) => Math.round(size))
        );
        expect(bandSizes).toStrictEqual([
            [50, 30, 20],
            [32, 48, 20],
            [32, 48, 20],
            [48, 32, 20],
            [36, 44, 20]
        ]);
    });

    it('draws an arrow at the end of the bar, in place of the marker, for a value beyond it', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 5001 })], [buildBaselineStatistics({ percentile75: 5000 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-marker-arrow="user"]').exists()).toBe(true);
        expect(row.find('[data-marker="user"]').exists()).toBe(false);
        expect(row.find('[data-marker-arrow="allUsers"]').exists()).toBe(false); // At the end, not beyond it.
        expect(row.find('[data-marker="allUsers"]').attributes('style')).toContain('left: 100%');
    });

    it('describes the bar in words, with both values and both limits', async () => {
        const wrapper = await mountSummary([buildStatistics({ maximum: 3000, minimum: 900, percentile75: 1800 })], [buildBaselineStatistics({ percentile75: 2100 })]);

        expect(findLcpRow(wrapper).find('[role="img"]').attributes('aria-label')).toBe(
            "Your 75th percentile is 1,800 ms and all users' is 2,100 ms. Your measurements: 900 ms to 3,000 ms. Good is up to 2,500 ms and poor is above 4,000 ms."
        );
    });

    it('draws a strip from the lowest measurement to the highest, which stops at the end of the bar for one beyond it', async () => {
        const wrapper = await mountSummary([buildStatistics({ maximum: 60_000, minimum: 1000, percentile75: 2500 })]);

        const range = findLcpRow(wrapper).find('[data-range]');
        expect(range.attributes('style')).toContain('left: 20%');
        expect(range.attributes('style')).toContain('width: 80%');
        expect(findLcpRow(wrapper).text()).toContain('Your range1,000 ms to 60,000 ms');
    });

    it('shows the bar with no marker or status, and both values as unknown, for a vital with no measurements', async () => {
        const wrapper = await mountSummary([]);

        const row = findLcpRow(wrapper);
        expect(row.find('[role="img"]').exists()).toBe(true);
        expect(row.findAll('[data-marker]')).toHaveLength(0);
        expect(row.find('[data-range]').exists()).toBe(false);
        expect(row.text()).toContain('Your rangeUnknown');
        expect(row.text()).not.toContain('Needs improvement');
        expect(row.text()).toContain('YouUnknown');
        expect(row.text()).toContain('All usersUnknown');
    });
});

describe('WebVitalSummary parts', () => {
    it('gives each part its own bar against the 75th percentile, with a sliver for a small part and none for an empty one', async () => {
        const wrapper = await mountSummary([buildStatistics({ lcpElementRenderDelay: 400, lcpResourceLoadDelay: 0, lcpTimeToFirstByte: 8, percentile75: 800 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-part="lcpElementRenderDelay"]').attributes('style')).toContain('width: max(50%, 0.25rem)');
        expect(row.find('[data-part="lcpTimeToFirstByte"]').attributes('style')).toContain('width: max(1%, 0.25rem)');
        expect(row.find('[data-part="lcpResourceLoadDelay"]').attributes('style')).toContain('width: 0');
        expect(row.find('[data-part="lcpResourceLoadDuration"]').attributes('style')).toContain('width: 0'); // Unknown.
    });

    it('scales the bars to the largest part when it is past the 75th percentile', async () => {
        const wrapper = await mountSummary([buildStatistics({ lcpElementRenderDelay: 1000, lcpTimeToFirstByte: 250, percentile75: 800 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-part="lcpElementRenderDelay"]').attributes('style')).toContain('width: max(100%, 0.25rem)');
        expect(row.find('[data-part="lcpTimeToFirstByte"]').attributes('style')).toContain('width: max(25%, 0.25rem)');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildBaselineStatistics(overrides: Partial<WebVitalBaselineStatistics>): WebVitalBaselineStatistics {
    return {
        fcpFirstByteToFCP: null,
        fcpTimeToFirstByte: null,
        inpInputDelay: null,
        inpPresentationDelay: null,
        inpProcessingDuration: null,
        lcpElementRenderDelay: null,
        lcpResourceLoadDelay: null,
        lcpResourceLoadDuration: null,
        lcpTimeToFirstByte: null,
        maximum: 0,
        measurementCount: 1,
        median: 0,
        minimum: 0,
        name: 'LCP',
        percentile75: 0,
        ttfbCacheDuration: null,
        ttfbConnectionDuration: null,
        ttfbDnsDuration: null,
        ttfbRequestDuration: null,
        ttfbWaitingDuration: null,
        worstScriptURL: null,
        worstTarget: null,
        ...overrides
    };
}

function buildStatistics(overrides: Partial<WebVitalStatistics>): WebVitalStatistics {
    return { ...buildBaselineStatistics({}), browserId: 'thisBrowser', browserName: 'Chrome', lastMeasuredAt: '2026-12-01T00:00:00.000Z', osName: 'macOS', ...overrides };
}

function findLcpRow(wrapper: VueWrapper): ReturnType<VueWrapper['find']> {
    const row = wrapper.findAll('li').find((item) => item.text().includes('Largest Contentful Paint (LCP)'));
    if (!row) throw new Error('No row for Largest Contentful Paint.');
    return row;
}

async function mountSummary(webVitals: WebVitalStatistics[], baselineWebVitals?: WebVitalBaselineStatistics[]): Promise<VueWrapper> {
    vi.mocked(retrieveWebVitalStatistics).mockResolvedValue({
        baseline: baselineWebVitals ? { measuredAt: '2026-12-01T00:00:00.000Z', webVitals: baselineWebVitals } : null,
        webVitals
    });
    const wrapper = mount(WebVitalSummary);
    await flushPromises();
    return wrapper;
}
