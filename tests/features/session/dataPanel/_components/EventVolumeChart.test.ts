// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import EventVolumeChart from '@/features/session/dataPanel/_components/EventVolumeChart.vue';
import type { ActivityDay, ActivityPeriod } from '@/features/session/dataPanel/_components/activityEvent';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DAYS: ActivityDay[] = [
    { counts: { action: 0, error: 0, page: 0, performance: 0 }, id: '2026-12-01', label: '1 Dec', total: 0 },
    { counts: { action: 2, error: 1, page: 4, performance: 1 }, id: '2026-12-02', label: '2 Dec', total: 8 },
    { counts: { action: 0, error: 0, page: 1, performance: 0 }, id: '2026-12-03', label: '3 Dec', total: 1 },
    { counts: { action: 1, error: 0, page: 1, performance: 2 }, id: '2026-12-04', label: '4 Dec', total: 4 }
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('EventVolumeChart bars', () => {
    it('draws each type of a day as its share of the busiest day, and names each day with its count', () => {
        const wrapper = mountChart();

        const days = wrapper.findAll('[data-day]');
        expect(days.map((day) => day.attributes('aria-label'))).toStrictEqual(['1 Dec: 0 events', '2 Dec: 8 events', '3 Dec: 1 event', '4 Dec: 4 events']);
        expect(days[1]?.findAll('[data-segment]').map((segment) => [segment.attributes('data-segment'), segment.attributes('style')])).toStrictEqual([
            ['error', 'height: 12.5%;'],
            ['performance', 'height: 12.5%;'],
            ['action', 'height: 25%;'],
            ['page', 'height: 50%;']
        ]);
    });

    it('marks the days of the period chosen, and says which they are', () => {
        const wrapper = mountChart({ endDayId: '2026-12-03', startDayId: '2026-12-02' });

        expect(wrapper.findAll('[data-day]').map((day) => day.attributes('aria-pressed'))).toStrictEqual(['false', 'true', 'true', 'false']);
        expect(wrapper.find('[data-period]').text()).toBe('2 Dec to 3 Dec chosen');
    });
});

describe('EventVolumeChart period', () => {
    it('chooses the day pressed, and every day the pointer is then dragged across', async () => {
        const wrapper = mountChart();
        const days = wrapper.findAll('[data-day]');

        await days[2]?.trigger('pointerdown');
        expect(findPeriod(wrapper)).toStrictEqual({ endDayId: '2026-12-03', startDayId: '2026-12-03' });
        expect(wrapper.find('[data-period]').text()).toBe('3 Dec chosen');

        await days[0]?.trigger('pointermove');
        expect(findPeriod(wrapper)).toStrictEqual({ endDayId: '2026-12-03', startDayId: '2026-12-01' });
    });

    it('leaves the period alone when the pointer moves after it is let go', async () => {
        const wrapper = mountChart();
        const days = wrapper.findAll('[data-day]');

        await days[2]?.trigger('pointerdown');
        dispatchEvent(new Event('pointerup'));
        await days[0]?.trigger('pointermove');

        expect(findPeriod(wrapper)).toStrictEqual({ endDayId: '2026-12-03', startDayId: '2026-12-03' });
    });

    it('chooses a day from the keyboard, and extends the period to a day selected with Shift', async () => {
        const wrapper = mountChart();
        const days = wrapper.findAll('[data-day]');

        await days[1]?.trigger('click', { detail: 0 });
        expect(findPeriod(wrapper)).toStrictEqual({ endDayId: '2026-12-02', startDayId: '2026-12-02' });

        await days[3]?.trigger('click', { detail: 0, shiftKey: true });
        expect(findPeriod(wrapper)).toStrictEqual({ endDayId: '2026-12-04', startDayId: '2026-12-02' });
    });

    it('moves between the days with the arrow keys, and keeps one day in the tab order', async () => {
        const wrapper = mountChart();
        const days = wrapper.findAll('[data-day]');
        expect(days.map((day) => day.attributes('tabindex'))).toStrictEqual(['0', '-1', '-1', '-1']);

        await days[0]?.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(days[1]?.element);
        expect(days.map((day) => day.attributes('tabindex'))).toStrictEqual(['-1', '0', '-1', '-1']);

        await days[1]?.trigger('keydown', { key: 'End' });
        expect(document.activeElement).toBe(days[3]?.element);
    });

    it('shows every day again on request, and offers that only while a period is chosen', async () => {
        const wrapper = mountChart();
        const showAllButton = wrapper.findComponent({ name: 'RectangleButton' });
        expect(showAllButton.attributes('disabled')).toBeDefined();
        expect(wrapper.find('[data-period]').text()).toBe('Every day shown');

        await wrapper.findAll('[data-day]')[1]?.trigger('click', { detail: 0 });
        expect(showAllButton.attributes('disabled')).toBeUndefined();

        await showAllButton.trigger('click');
        expect(findPeriod(wrapper)).toBeUndefined();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The period the chart last chose.
function findPeriod(wrapper: VueWrapper): unknown {
    return wrapper.emitted<[ActivityPeriod | undefined]>('update:period')?.at(-1)?.[0];
}

// Mounts the chart with a period the chart itself can change, as 'v-model:period' does. jsdom cannot say what is under
// a point, so the chart finds the day from the event's target, as it does in a browser that cannot say either.
function mountChart(period?: ActivityPeriod): VueWrapper {
    Object.assign(document, { elementFromPoint: () => null });
    const wrapper: VueWrapper = mount(EventVolumeChart, {
        attachTo: document.body,
        props: { days: DAYS, 'onUpdate:period': (newPeriod: ActivityPeriod | undefined) => wrapper.setProps({ period: newPeriod }), period }
    });
    return wrapper;
}
