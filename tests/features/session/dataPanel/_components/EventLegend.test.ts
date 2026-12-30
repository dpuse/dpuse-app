// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import EventLegend from '@/features/session/dataPanel/_components/EventLegend.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const ITEMS = [
    { countText: '3', id: 'error', isSelected: true, label: 'Error', markClasses: 'bg-band-danger' },
    { countText: '12', id: 'page', isSelected: false, label: 'Page view', markClasses: 'bg-series-1' }
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('EventLegend', () => {
    it('draws a line through an item left out, which keeps its count, and tells a screen reader which are shown', () => {
        const items = mount(EventLegend, { props: { items: ITEMS } }).findAll('[data-item]');

        expect(items.map((item) => item.text())).toStrictEqual(['Error 3', 'Page view 12']);
        expect(items.map((item) => item.find('.line-through').exists())).toStrictEqual([false, true]);
        expect(items.map((item) => item.attributes('aria-pressed'))).toStrictEqual(['true', 'false']);
    });

    it('asks to toggle the item selected', async () => {
        const wrapper = mount(EventLegend, { props: { items: ITEMS } });

        await wrapper.find('[data-item="page"]').trigger('click');

        expect(wrapper.emitted('toggle')).toStrictEqual([['page']]);
    });
});
