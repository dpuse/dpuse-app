// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import HelpGuide from '@/features/library/HelpGuide.vue';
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
        { percentile75: 750, status: 'Very good' },
        { percentile75: 751, status: 'Good' },
        { percentile75: 2500, status: 'Good' },
        { percentile75: 2501, status: 'Needs improvement' },
        { percentile75: 4000, status: 'Needs improvement' },
        { percentile75: 4001, status: 'Poor' }
    ])('says a 75th percentile of $percentile75 ms is $status', async ({ percentile75, status }) => {
        const wrapper = await mountSummary([buildStatistics({ percentile75 })]);

        expect(findLcpRow(wrapper).find('[data-status]').text()).toBe(status);
    });

    it('places the user and all users along bars of their own, which run a quarter past the poor limit', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 2500 })], [buildBaselineStatistics({ percentile75: 4000 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-bar="user"] [data-marker]').attributes('style')).toContain('left: 50%');
        expect(row.find('[data-bar="allUsers"] [data-marker]').attributes('style')).toContain('left: 80%');
        expect(row.find('[data-bar="user"] [data-value]').text()).toBe('2,500 ms');
        expect(row.find('[data-bar="allUsers"] [data-value]').text()).toBe('4,000 ms');
    });

    it('puts the bar for all users first, so the user’s parts follow the user’s bar', async () => {
        const wrapper = await mountSummary([buildStatistics({})]);

        expect(
            findLcpRow(wrapper)
                .findAll('dt')
                .map((term) => term.text())
        ).toStrictEqual(['All users', 'You', 'Time to first byte', 'Resource load delay', 'Resource load duration', 'Element render delay']);
    });

    it('marks the very good range as the start of the good range of each bar', async () => {
        const wrapper = await mountSummary([]);

        const veryGoodWidths = wrapper.findAll('[data-bar="user"]').map((bar) => {
            expect(bar.findAll('[data-very-good]')).toHaveLength(1);
            return Math.round(Number((bar.find('[data-band="good"] [data-very-good]').element as HTMLElement).style.width.replace('%', '')));
        });
        expect(veryGoodWidths).toStrictEqual([30, 25, 25, 33, 38]);
        expect(findLcpRow(wrapper).text()).toContain('75th percentile · Very good: up to 750 ms · Good: up to 2,500 ms');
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
            .findAll('[role="img"]:not([data-block])')
            .map((bar) => bar.attributes('aria-label'));
        expect(labels).toStrictEqual(Array.from({ length: 2 }, () => 'Very good is up to 750 ms, good is up to 2,500 ms and poor is above 4,000 ms.'));
    });

    it('shows the median and 95th percentile under each bar, with the number of measurements under the user’s', async () => {
        const wrapper = await mountSummary(
            [buildStatistics({ measurementCount: 267, median: 656, percentile95: 3200 })],
            [buildBaselineStatistics({ median: 315, percentile95: 2100 })]
        );

        const row = findLcpRow(wrapper);
        expect(row.find('[data-bar="user"] [data-statistics]').text()).toBe('Median 656 ms · 95th percentile 3,200 ms · 267 measurements');
        expect(row.find('[data-bar="allUsers"] [data-statistics]').text()).toBe('Median 315 ms · 95th percentile 2,100 ms');
    });

    it('puts a block before each figure in the colour of the range it falls in, named for screen readers', async () => {
        const wrapper = await mountSummary(
            [buildStatistics({ median: 750, percentile75: 2500, percentile95: 4000 })],
            [buildBaselineStatistics({ median: 751, percentile75: 4001 })]
        );

        const row = findLcpRow(wrapper);
        expect(readBlock(row, 'user', 'median')).toStrictEqual({ isColored: true, label: 'Very good' });
        expect(readBlock(row, 'user', 'percentile75')).toStrictEqual({ isColored: true, label: 'Good' });
        expect(readBlock(row, 'user', 'percentile95')).toStrictEqual({ isColored: true, label: 'Needs improvement' });
        expect(readBlock(row, 'allUsers', 'median')).toStrictEqual({ isColored: true, label: 'Good' });
        expect(readBlock(row, 'allUsers', 'percentile75')).toStrictEqual({ isColored: true, label: 'Poor' });
    });

    it('puts a grey block with no name before an unknown figure', async () => {
        const wrapper = await mountSummary([]);

        const blocks = findLcpRow(wrapper).findAll('[data-block]');
        expect(blocks).toHaveLength(6);
        for (const block of blocks) {
            expect(block.classes()).toContain('bg-meter-free');
            expect(block.attributes('aria-label')).toBeUndefined();
            expect(block.attributes('aria-hidden')).toBe('true');
        }
    });

    it('draws a line across each bar from the median to the 95th percentile, which stops at the end of the bar', async () => {
        const wrapper = await mountSummary([buildStatistics({ median: 500, percentile95: 6000 })], [buildBaselineStatistics({ median: 1000, percentile95: 2500 })]);

        const row = findLcpRow(wrapper);
        expect(row.find('[data-bar="user"] [data-range]').attributes('style')).toBe('left: 10%; width: 90%;');
        expect(row.find('[data-bar="allUsers"] [data-range]').attributes('style')).toBe('left: 20%; width: 30%;');
    });

    it('shows both bars with no marker, and the status and both values as unknown, for a vital with no measurements', async () => {
        const wrapper = await mountSummary([]);

        const row = findLcpRow(wrapper);
        expect(row.findAll('[role="img"]:not([data-block])')).toHaveLength(2);
        expect(row.findAll('[data-marker]')).toHaveLength(0);
        expect(row.findAll('[data-range]')).toHaveLength(0);
        expect(row.find('[data-status]').text()).toBe('Unknown');
        expect(row.find('[data-bar="user"] [data-value]').text()).toBe('Unknown');
        expect(row.find('[data-bar="allUsers"] [data-value]').text()).toBe('Unknown');
        expect(row.find('[data-bar="user"] [data-statistics]').text()).toBe('Median Unknown · 95th percentile Unknown · 0 measurements');
    });
});

describe('WebVitalSummary help', () => {
    it('keeps the guide to the charts closed until it is asked for, then lists what each part of a chart means', async () => {
        const wrapper = await mountSummary([]);
        const toggle = wrapper.find('[aria-controls]');
        const help = wrapper.find('[data-region="HelpGuide"]');

        expect(toggle.attributes('aria-label')).toBe('How to read these results');
        expect(toggle.attributes('aria-expanded')).toBe('false');
        expect(help.attributes('id')).toBe(toggle.attributes('aria-controls'));
        expect((help.element as HTMLElement).style.display).toBe('none');

        await toggle.trigger('click');

        expect(toggle.attributes('aria-expanded')).toBe('true');
        expect((help.element as HTMLElement).style.display).toBe('');
        expect(help.findAll('li')).toHaveLength(4);
    });

    it('opens the library page about performance over the summary, and closes back to it', async () => {
        const wrapper = await mountSummary([]);
        expect(wrapper.findComponent({ name: 'LibraryDocumentDialog' }).exists()).toBe(false);

        await wrapper.find('[data-region="HelpGuide"] [data-page-button]').trigger('click');

        const dialog = wrapper.findComponent({ name: 'LibraryDocumentDialog' });
        expect(dialog.props()).toStrictEqual({ anchor: 'analyse-your-activity', slug: 'settings/manage-data' });

        dialog.vm.$emit('close');
        await flushPromises();

        expect(wrapper.findComponent({ name: 'LibraryDocumentDialog' }).exists()).toBe(false);
    });

    it('gives the Assistant a question that carries the user’s own results, because it cannot see the page', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 700 }), buildStatistics({ name: 'INP', percentile75: 350 })]);

        expect(wrapper.findComponent(HelpGuide).props()).toMatchObject({
            assistantQuestion: 'Explain my Web Vitals results at the 75th percentile and how to improve them: LCP 700 ms (Very good), INP 350 ms (Needs improvement).',
            screenLabel: 'Interface performance'
        });
    });

    it('asks what the vitals measure when the user has no results yet', async () => {
        const wrapper = await mountSummary([]);

        expect(wrapper.findComponent(HelpGuide).props('assistantQuestion')).toBe('Explain what the Web Vitals measure and what a good result is.');
    });
});

describe('WebVitalSummary tiles', () => {
    it('gives each vital a tile with its rating, which is unknown for one with no measurements', async () => {
        const wrapper = await mountSummary([buildStatistics({ percentile75: 700 }), buildStatistics({ name: 'INP', percentile75: 350 })]);

        expect(wrapper.findAll('[data-tile]').map((tile) => tile.text())).toStrictEqual(['LCPVery good', 'INPNeeds improvement', 'CLSUnknown', 'FCPUnknown', 'TTFBUnknown']);
        expect(wrapper.find('[data-tile="LCP"] abbr').attributes('title')).toBe('Largest Contentful Paint (LCP)');
    });

    it('scrolls to a vital and moves focus to its heading when its tile is selected', async () => {
        const scrollIntoView = vi.fn();
        Element.prototype.scrollIntoView = scrollIntoView; // jsdom has no layout, so it leaves 'scrollIntoView' out.
        const wrapper = await mountSummary([], undefined, true);

        await wrapper.get('[data-tile="INP"] a').trigger('click');

        const heading = wrapper.findAll('h3').find((item) => item.text() === 'Interaction to Next Paint (INP)');
        expect(wrapper.get('[data-tile="INP"] a').attributes('href')).toBe(`#${heading?.attributes('id') ?? ''}`);
        expect(document.activeElement).toBe(heading?.element);
        expect(scrollIntoView.mock.contexts[0]).toBe(heading?.element.closest('li'));
        expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
        wrapper.unmount();
    });
});

describe('WebVitalSummary descriptions', () => {
    it('says under each vital’s name what it measures', async () => {
        const wrapper = await mountSummary([]);

        expect(wrapper.findAll('li [data-description]').map((description) => description.text())).toStrictEqual([
            'The time until the largest image or block of text is visible, which indicates when the main content has loaded.',
            'The delay between an interaction, such as selecting a button or pressing a key, and the next visual update. It indicates how responsive the app feels.',
            'A score for how much visible content shifts unexpectedly. A lower score means a more stable page.',
            'The time until the first text or image is visible.',
            "The time until the browser receives the first byte of the server's response."
        ]);
    });
});

describe('WebVitalSummary parts', () => {
    it('sets the parts apart under a heading, and shows no breakdown for a vital with no parts', async () => {
        const wrapper = await mountSummary([]);

        expect(findLcpRow(wrapper).find('[data-breakdown] h4').text()).toBe('Your breakdown');
        expect(findLcpRow(wrapper).find('[data-breakdown] h4 + p').text()).toBe("Each part is shown at its own 75th percentile, so the parts don't add up to the total.");
        expect(wrapper.findAll('[data-breakdown]')).toHaveLength(4);
    });

    it('keeps each breakdown closed until the button under the user’s bar is selected, and opens one without the others', async () => {
        const wrapper = await mountSummary([], undefined, true);
        const button = findLcpRow(wrapper).get('[data-bar="user"] [data-breakdown-button]');
        const parts = findLcpRow(wrapper).get('[data-breakdown]');

        expect(button.attributes('aria-label')).toBe('Your breakdown');
        expect(wrapper.findAll('[data-breakdown-button]')).toHaveLength(4); // Layout shift has no parts, so no button.

        expect(button.attributes('aria-expanded')).toBe('false');
        expect(button.attributes('aria-controls')).toBe(parts.attributes('id'));
        expect(parts.isVisible()).toBe(false);

        await button.trigger('click');
        expect(button.attributes('aria-expanded')).toBe('true');
        expect(parts.isVisible()).toBe(true);
        expect(wrapper.findAll('[data-breakdown-button][aria-expanded="true"]')).toHaveLength(1);

        await button.trigger('click');
        expect(parts.isVisible()).toBe(false);
        wrapper.unmount();
    });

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

function readBlock(row: ReturnType<VueWrapper['find']>, barId: string, figureId: string): { isColored: boolean; label: string | undefined } {
    const colorClassByLabel: Record<string, string> = { Good: 'bg-band-success', 'Needs improvement': 'bg-band-warning', Poor: 'bg-band-danger', 'Very good': 'bg-success-mark' };
    const block = row.get(`[data-bar="${barId}"] [data-block="${figureId}"]`);
    const label = block.attributes('aria-label');
    return { isColored: block.classes().includes(colorClassByLabel[label ?? ''] ?? ''), label };
}

// Attached to the document only for a test that reads focus or visibility, which need it.
async function mountSummary(webVitals: WebVitalStatistics[], baselineWebVitals?: WebVitalBaselineStatistics[], isAttached = false): Promise<VueWrapper> {
    vi.mocked(retrieveWebVitalStatistics).mockResolvedValue({
        baseline: baselineWebVitals ? { measuredAt: '2026-12-01T00:00:00.000Z', webVitals: baselineWebVitals } : null,
        webVitals
    });
    // The library page is fetched from the website.
    const wrapper = mount(WebVitalSummary, { attachTo: isAttached ? document.body : undefined, global: { stubs: { LibraryDocumentDialog: true } } });
    await flushPromises();
    return wrapper;
}
