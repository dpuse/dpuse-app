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

    it('places the user and all users along bars of their own, which run a quarter past the poor limit', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 2500 })], [buildBaselineStatistics({ percentile75: 4000 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-bar="user"] [data-marker]').attributes('style')).toContain('left: 50%');
        expect(row.find('[data-bar="allUsers"] [data-marker]').attributes('style')).toContain('left: 80%');
        expect(row.find('[data-bar="user"]').text()).toBe('You2,500 ms');
        expect(row.find('[data-bar="allUsers"]').text()).toBe('All users4,000 ms');
    });

    it('fills each whole bar with the three ranges, for a vital whose limits are fractions too', async () => {
        const wrapper = await mountSummary([]);

        const bandSizes = wrapper.findAll('[data-bar]').map((bar) =>
            bar
                .findAll('[data-band]')
                .map((band) => Number((band.element as HTMLElement).style.flexGrow))
                .map((size) => Math.round(size))
        );
        expect(bandSizes).toStrictEqual([
            [50, 30, 20],
            [50, 30, 20],
            [32, 48, 20],
            [32, 48, 20],
            [32, 48, 20],
            [32, 48, 20],
            [48, 32, 20],
            [48, 32, 20],
            [36, 44, 20],
            [36, 44, 20]
        ]);
    });

    it('draws an arrow at the end of the bar, in place of the marker, for a value beyond it', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 5001 })], [buildBaselineStatistics({ percentile75: 5000 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-bar="user"] [data-marker-arrow]').exists()).toBe(true);
        expect(row.find('[data-bar="user"] [data-marker]').exists()).toBe(false);
        expect(row.find('[data-bar="allUsers"] [data-marker-arrow]').exists()).toBe(false); // At the end, not beyond it.
        expect(row.find('[data-bar="allUsers"] [data-marker]').attributes('style')).toContain('left: 100%');
    });

    it('describes each bar in words, with both limits', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 1800 })]);

        const labels = findLcpRow(wrapper)
            .findAll('[role="img"]')
            .map((bar) => bar.attributes('aria-label'));
        expect(labels).toStrictEqual(['Good is up to 2,500 ms and poor is above 4,000 ms.', 'Good is up to 2,500 ms and poor is above 4,000 ms.']);
    });

    it('shows the 95th percentile, the user’s own and all users’', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile95: 3200 })], [buildBaselineStatistics({ percentile95: 2100 })]);

        const text = findLcpRow(wrapper).text();
        expect(text).toContain('95th percentile 3,200 ms');
        expect(text).toContain('95th percentile2,100 ms');
    });

    it('shows both bars with no marker or status, and both values as unknown, for a vital with no measurements', async () => {
        const wrapper = await mountSummary([]);

        const row = findLcpRow(wrapper);
        expect(row.findAll('[role="img"]')).toHaveLength(2);
        expect(row.findAll('[data-marker]')).toHaveLength(0);
        expect(row.text()).not.toContain('Needs improvement');
        expect(row.find('[data-bar="user"]').text()).toBe('YouUnknown');
        expect(row.find('[data-bar="allUsers"]').text()).toBe('All usersUnknown');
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
        measurementCount: 1,
        median: 0,
        name: 'LCP',
        percentile75: 0,
        percentile95: 0,
        ttfbCacheDuration: null,
        ttfbConnectionDuration: null,
        ttfbDnsDuration: null,
        ttfbRequestDuration: null,
        ttfbWaitingDuration: null,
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
