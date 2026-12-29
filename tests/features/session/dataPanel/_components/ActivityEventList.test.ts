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

const COUNTS: TelemetryEventCount[] = [
    { count: 3, typeId: 'error' },
    { count: 12, typeId: 'page' }
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
});

describe('ActivityEventList counts', () => {
    it('counts the events of each type, then reads only the first range, as of the time it counted', async () => {
        await mountList(COUNTS);

        const [filter] = vi.mocked(retrieveTelemetryEventCounts).mock.lastCall ?? [];
        expect(filter).toStrictEqual({ before: expect.any(String) as unknown, typeIds: ['error', 'interaction', 'page', 'performance'] });
        expect(retrieveTelemetryEvents).toHaveBeenCalledExactlyOnceWith(filter, 0, 15);
    });

    it('reads no more than a block of a long list', async () => {
        await mountList([{ count: 5000, typeId: 'page' }]);

        expect(retrieveTelemetryEvents).toHaveBeenCalledExactlyOnceWith(expect.anything(), 0, 100);
    });

    it('shows how many events each type has, with 0 for a type that has none, and how many are shown of the total', async () => {
        const wrapper = await mountList(COUNTS);

        expect(wrapper.findAll('label').map((label) => label.text())).toStrictEqual(['Error3', 'Action0', 'Page view12', 'Performance0']);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 15 of 15 events');
    });

    it('says nothing has been recorded when no type has an event, and reads no range', async () => {
        const wrapper = await mountList([]);

        expect(wrapper.text()).toContain('Nothing has been recorded in the last 30 days.');
        expect(retrieveTelemetryEvents).not.toHaveBeenCalled();
    });

    it('shows a failure to count in place of the list, and counts again on retry', async () => {
        const wrapper = await mountList(new Error('offline'));
        expect(wrapper.find('label').exists()).toBe(false);

        vi.mocked(retrieveTelemetryEventCounts).mockResolvedValue(COUNTS);
        await wrapper.findComponent({ name: 'ErrorNotice' }).vm.$emit('retry');
        await flushPromises();

        expect(wrapper.find('[data-count]').text()).toBe('Showing 15 of 15 events');
    });
});

describe('ActivityEventList filter', () => {
    it('reads the first range again for the types left when one is taken out, and says how many are shown', async () => {
        const wrapper = await mountList(COUNTS);

        await wrapper.find('[data-type="page"] input').setValue(false);
        await flushPromises();

        expect(retrieveTelemetryEvents).toHaveBeenLastCalledWith({ before: expect.any(String) as unknown, typeIds: ['error', 'interaction', 'performance'] }, 0, 3);
        expect(wrapper.find('[data-count]').text()).toBe('Showing 3 of 15 events');
        expect(retrieveTelemetryEventCounts).toHaveBeenCalledOnce(); // The counts cover every type, so a change of types counts nothing again.
    });

    it('says no events are of the types chosen when every type with events is taken out', async () => {
        const wrapper = await mountList(COUNTS);
        vi.mocked(retrieveTelemetryEvents).mockClear();

        await wrapper.find('[data-type="page"] input').setValue(false);
        await wrapper.find('[data-type="error"] input').setValue(false);
        await flushPromises();

        expect(wrapper.text()).toContain('No events of the types chosen.');
        expect(wrapper.find('[data-count]').text()).toBe('Showing 0 of 15 events');
        expect(vi.mocked(retrieveTelemetryEvents).mock.calls.every(([filter]) => filter.typeIds.length > 0)).toBe(true);
    });
});

describe('ActivityEventList rows', () => {
    it('draws each event in the colour of its type, and names the type', async () => {
        const wrapper = await mountList(
            [
                { count: 1, typeId: 'error' },
                { count: 1, typeId: 'interaction' },
                { count: 1, typeId: 'performance' }
            ],
            [
                { _time: '2026-12-03T00:00:00Z', errors: [{ message: 'Broken' }], typeId: 'error' },
                { _time: '2026-12-02T00:00:00Z', typeId: 'interaction', url: '/dataViews' },
                { _time: '2026-12-01T00:00:00Z', name: 'LCP', perfValue: 866, typeId: 'performance' }
            ]
        );

        const rows = wrapper.findAll('details');
        expect(rows.map((row) => row.find('summary').text())).toStrictEqual([
            expect.stringMatching(/^Error.*Broken$/u),
            expect.stringMatching(/^Action.*\/dataViews$/u),
            expect.stringMatching(/^Performance.*LCP: 866$/u)
        ]);
        expect(rows.map((row) => row.classes().find((name) => name.startsWith('bg-')))).toStrictEqual(['bg-danger', 'bg-success', 'bg-zinc-50']);
    });

    it('keeps an event open while the list is the same, and closes every event when the types change', async () => {
        const wrapper = await mountList(COUNTS, [{ _time: '2026-12-03T00:00:00Z', typeId: 'error' }]);
        const details = wrapper.find('details');

        (details.element as HTMLDetailsElement).open = true;
        await details.trigger('toggle');
        await flushPromises();
        expect(wrapper.find('details').attributes('open')).toBeDefined();

        await wrapper.find('[data-type="page"] input').setValue(false);
        await vi.waitFor(() => {
            expect(wrapper.find('details').attributes('open')).toBeUndefined();
        });
    });

    it('shows a failure to read a range in place of the list', async () => {
        const wrapper = await mountList(COUNTS, new Error('offline'));

        expect(wrapper.findComponent({ name: 'ErrorNotice' }).exists()).toBe(true);
        expect(wrapper.find('[data-region="ScrollArea"]').exists()).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Mounts the list 400px high with rows of 52px, because jsdom lays nothing out and a list with no height draws no rows.
// An error in place of the counts or the events fails that read.
async function mountList(counts: Error | TelemetryEventCount[], events: Error | TelemetryEvent[] = []): Promise<VueWrapper> {
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(52);
    if (counts instanceof Error) vi.mocked(retrieveTelemetryEventCounts).mockRejectedValue(counts);
    else vi.mocked(retrieveTelemetryEventCounts).mockResolvedValue(counts);
    if (events instanceof Error) vi.mocked(retrieveTelemetryEvents).mockRejectedValue(events);
    else vi.mocked(retrieveTelemetryEvents).mockResolvedValue(events);
    const wrapper = mount(ActivityEventList, { attachTo: document.body, props: { typeIds: ['error', 'interaction', 'page', 'performance'] } });
    await flushPromises();
    // The rows are drawn a moment after the list is measured.
    if (!(events instanceof Error) && events.length > 0)
        await vi.waitFor(() => {
            expect(wrapper.find('details').exists()).toBe(true);
        });
    return wrapper;
}
