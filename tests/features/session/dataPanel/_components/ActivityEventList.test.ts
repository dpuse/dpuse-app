// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ActivityEventList from '@/features/session/dataPanel/_components/ActivityEventList.vue';
import { retrieveTelemetryEventCounts, retrieveTelemetryEvents, type TelemetryEvent, type TelemetryEventCount } from '@/features/session/dataPanel/_telemetryQuery';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/features/session/dataPanel/_telemetryQuery', () => ({ retrieveTelemetryEventCounts: vi.fn(), retrieveTelemetryEvents: vi.fn() }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TYPE_IDS = ['error', 'interaction', 'page', 'performance'] as const;
// Three errors today and twelve page views two days ago, at noon in the time zone the tests run in.
const COUNTS: TelemetryEventCount[] = [
    { _time: constructNoon(0), count: 3, typeId: 'error' },
    { _time: constructNoon(2), count: 12, typeId: 'page' }
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
});

describe('ActivityEventList counts', () => {
    it('counts the events of every type once, then reads the newest events as of the time it counted', async () => {
        await mountList(COUNTS);

        const [typeIds, endTime] = vi.mocked(retrieveTelemetryEventCounts).mock.lastCall ?? [];
        expect(typeIds).toStrictEqual(TYPE_IDS);
        expect(endTime).toStrictEqual(expect.any(String));
        expect(retrieveTelemetryEvents).toHaveBeenCalledExactlyOnceWith({ endTime, typeIds: TYPE_IDS }, undefined);
    });

    it('shows how many events each type has, with 0 for a type that has none, and how many are shown of the total', async () => {
        const wrapper = await mountList(COUNTS);

        expect(wrapper.findAll('[data-item]').map((item) => item.text())).toStrictEqual(['Error 3', 'Action 0', 'Page view 12', 'Performance 0']);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 15 of 15 events');
    });

    it('draws a bar for each of the days events are kept, as tall as its share of the busiest day', async () => {
        const wrapper = await mountList(COUNTS);

        const days = wrapper.findAll('[data-day]');
        expect(days).toHaveLength(31);
        expect(days.at(-1)?.find('[data-segment="error"]').attributes('style')).toContain('height: 25%');
        expect(days.at(-3)?.find('[data-segment="page"]').attributes('style')).toContain('height: 100%');
    });

    it('says nothing has been recorded when no type has an event, and reads no events', async () => {
        const wrapper = await mountList([]);

        expect(wrapper.text()).toContain('Nothing has been recorded in the last 30 days.');
        expect(retrieveTelemetryEvents).not.toHaveBeenCalled();
    });

    it('shows a failure to count in place of the list, and counts again on retry', async () => {
        const wrapper = await mountList(new Error('offline'));
        expect(wrapper.find('[data-region="EventLegend"]').exists()).toBe(false);

        vi.mocked(retrieveTelemetryEventCounts).mockResolvedValue(COUNTS);
        await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
        await flushPromises();

        expect(wrapper.find('[data-count]').text()).toBe('Showing 15 of 15 events');
    });
});

describe('ActivityEventList filter', () => {
    it('reads the newest events again for the types left when one is taken out, without counting again', async () => {
        const wrapper = await mountList(COUNTS);

        await wrapper.find('[data-item="page"]').trigger('click');
        await flushPromises();

        expect(retrieveTelemetryEvents).toHaveBeenLastCalledWith({ endTime: expect.any(String) as unknown, typeIds: ['error', 'interaction', 'performance'] }, undefined);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 3 of 15 events');
        expect(wrapper.findAll('[data-day]').at(-3)?.find('[data-segment="page"]').attributes('style')).toContain('height: 0%');
        expect(retrieveTelemetryEventCounts).toHaveBeenCalledOnce();
    });

    it('says no events match when every type with events is taken out, and reads nothing for an empty choice', async () => {
        const wrapper = await mountList(COUNTS);
        vi.mocked(retrieveTelemetryEvents).mockClear();

        await wrapper.find('[data-item="page"]').trigger('click');
        await wrapper.find('[data-item="error"]').trigger('click');
        await flushPromises();

        expect(wrapper.text()).toContain('No events of the types chosen in the period chosen.');
        expect(wrapper.find('[data-count]').text()).toBe('Showing 0 of 15 events');
        expect(retrieveTelemetryEvents).toHaveBeenCalledOnce(); // For the errors, which were left once the page views were out.
    });

    it('reads only the day chosen in the chart, from its first midnight to its last, and every day again on request', async () => {
        const wrapper = await mountList(COUNTS);
        const day = new Date();
        const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 2);
        const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1);

        // A click with no pointer, as the keyboard makes.
        await wrapper.findAll('[data-day]').at(-3)?.trigger('click', { detail: 0 });
        await flushPromises();

        expect(retrieveTelemetryEvents).toHaveBeenLastCalledWith({ endTime: dayEnd.toISOString(), startTime: dayStart.toISOString(), typeIds: TYPE_IDS }, undefined);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 12 of 15 events');

        await wrapper.findComponent({ name: 'RectangleButton' }).trigger('click');
        await flushPromises();

        expect(retrieveTelemetryEvents).toHaveBeenLastCalledWith({ endTime: expect.any(String) as unknown, typeIds: TYPE_IDS }, undefined);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 15 of 15 events');
    });
});

describe('ActivityEventList events', () => {
    it('marks each event with the colour of its type, and names the type', async () => {
        const wrapper = await mountList(
            [
                { _time: constructNoon(0), count: 1, typeId: 'error' },
                { _time: constructNoon(0), count: 1, typeId: 'interaction' },
                { _time: constructNoon(0), count: 1, typeId: 'performance' }
            ],
            [
                { _time: '2026-12-03T00:00:00Z', errors: [{ message: 'Broken' }], typeId: 'error' },
                { _time: '2026-12-02T00:00:00Z', typeId: 'interaction', url: '/dataViews' },
                { _time: '2026-12-01T00:00:00Z', name: 'LCP', perfValue: 866, typeId: 'performance' }
            ]
        );

        const rows = wrapper.findAll('li button');
        expect(rows.map((row) => row.text())).toStrictEqual([
            expect.stringMatching(/^Error.*Broken$/u),
            expect.stringMatching(/^Action.*\/dataViews$/u),
            expect.stringMatching(/^Performance.*LCP: 866$/u)
        ]);
        expect(
            rows.map((row) =>
                row
                    .find('[aria-hidden="true"]')
                    .classes()
                    .find((name) => name.startsWith('bg-'))
            )
        ).toStrictEqual(['bg-band-danger', 'bg-series-3', 'bg-zinc-400']);
    });

    it('reads older events from the time of the oldest one shown, and leaves out the ones that come again', async () => {
        const firstPage: TelemetryEvent[] = [
            { _time: '2026-12-03T00:00:00Z', typeId: 'page', url: '/a' },
            { _time: '2026-12-02T00:00:00Z', typeId: 'page', url: '/b' }
        ];
        const secondPage: TelemetryEvent[] = [
            { _time: '2026-12-02T00:00:00Z', typeId: 'page', url: '/b' },
            { _time: '2026-12-02T00:00:00Z', typeId: 'page', url: '/c' },
            { _time: '2026-12-01T00:00:00Z', typeId: 'page', url: '/d' }
        ];
        vi.mocked(retrieveTelemetryEvents).mockResolvedValueOnce(firstPage).mockResolvedValueOnce(secondPage);
        const wrapper = await mountList([{ _time: constructNoon(0), count: 4, typeId: 'page' }], null);

        await vi.waitFor(() => {
            expect(wrapper.findAll('li button')).toHaveLength(4);
        });
        expect(vi.mocked(retrieveTelemetryEvents).mock.calls.map(([, before]) => before)).toStrictEqual([undefined, '2026-12-02T00:00:00Z']);
        expect(wrapper.findAll('li button').map((row) => row.text().at(-1))).toStrictEqual(['a', 'b', 'c', 'd']);
        expect(wrapper.find('[data-loading]').exists()).toBe(false);
    });

    it('stops reading when a page brings nothing new, though fewer events were read than counted', async () => {
        const events: TelemetryEvent[] = [{ _time: '2026-12-03T00:00:00Z', typeId: 'page', url: '/a' }];
        const wrapper = await mountList([{ _time: constructNoon(0), count: 4, typeId: 'page' }], events);

        await vi.waitFor(() => {
            expect(wrapper.find('[data-loading]').exists()).toBe(false);
        });
        expect(retrieveTelemetryEvents).toHaveBeenCalledTimes(2);
        expect(wrapper.findAll('li button')).toHaveLength(1);
    });

    it('shows everything recorded for the event selected, and marks its row as the current one', async () => {
        const wrapper = await mountList([{ _time: constructNoon(0), count: 1, typeId: 'page' }], [{ _time: '2026-12-03T00:00:00Z', browserId: 'b1', typeId: 'page', url: '/a' }]);
        expect(wrapper.find('[data-region="ActivityEventDetail"]').exists()).toBe(false);

        await wrapper.find('li button').trigger('click');
        await flushPromises();

        expect(wrapper.find('li button').attributes('aria-current')).toBe('true');
        expect(wrapper.find('[data-region="ActivityEventDetail"] dl').text()).toBe('browserIdb1typeIdpageurl/a');
    });

    it('shows a failure to read events in place of the list, and does not read again until asked', async () => {
        const wrapper = await mountList(COUNTS, new Error('offline'));

        expect(wrapper.findComponent({ name: 'ErrorNotice' }).exists()).toBe(true);
        expect(wrapper.find('[data-region="ScrollArea"]').exists()).toBe(false);
        expect(retrieveTelemetryEvents).toHaveBeenCalledOnce();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Noon in the time zone the tests run in, the given number of days ago, so each count falls on a known local day.
function constructNoon(daysAgo: number): string {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 12).toISOString();
}

// Mounts the list 400px high with rows of 36px, because jsdom lays nothing out and a list with no height draws no rows.
// An error in place of the counts or the events fails that read. With null for the events, the test has set the pages itself.
async function mountList(counts: Error | TelemetryEventCount[], events: Error | TelemetryEvent[] | null = []): Promise<VueWrapper> {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(36);
    if (counts instanceof Error) vi.mocked(retrieveTelemetryEventCounts).mockRejectedValue(counts);
    else vi.mocked(retrieveTelemetryEventCounts).mockResolvedValue(counts);
    if (events instanceof Error) vi.mocked(retrieveTelemetryEvents).mockRejectedValue(events);
    else if (events != null) vi.mocked(retrieveTelemetryEvents).mockResolvedValue(events);
    const wrapper = mount(ActivityEventList, { attachTo: document.body, props: { typeIds: [...TYPE_IDS] } });
    await flushPromises();
    // The rows are drawn a moment after the list is measured.
    if (Array.isArray(events) && events.length > 0)
        await vi.waitFor(() => {
            expect(wrapper.find('li button').exists()).toBe(true);
        });
    return wrapper;
}
