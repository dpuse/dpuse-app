// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import SegmentBar from '@/components/ui/SegmentBar.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SegmentBar', () => {
    it('draws a segment for each share, as wide as its count, in its colour, and leaves out a share of none', () => {
        const wrapper = mount(SegmentBar, {
            props: {
                segments: [
                    { colorClass: 'bg-series-1', count: 30, id: 'waiting' },
                    { colorClass: 'bg-series-2', count: 0, id: 'parsing' },
                    { colorClass: 'bg-subtle', count: 10, id: 'other' }
                ]
            }
        });
        const segments = wrapper.findAll('[data-region="SegmentBar"] > span');

        expect(segments.map((segment) => segment.classes().find((name) => name.startsWith('bg-')))).toEqual(['bg-series-1', 'bg-subtle']);
        expect(segments.map((segment) => segment.attributes('style'))).toEqual(['flex-grow: 30;', 'flex-grow: 10;']);
        expect(segments.every((segment) => segment.classes().includes('min-w-0.5'))).toBe(true); // A small share is still seen.
    });

    it('is hidden from screen readers and takes the size the caller gives it', () => {
        const wrapper = mount(SegmentBar, { attrs: { class: 'h-2 w-40' }, props: { segments: [] } });

        expect(wrapper.attributes('aria-hidden')).toBe('true');
        expect(wrapper.classes()).toEqual(expect.arrayContaining(['h-2', 'w-40']));
    });
});
