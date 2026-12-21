// ── External Dependencies & Registrations
import { CircleXIcon } from '@lucide/vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import PillSegment from '@/components/ui/action/PillSegment.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('PillSegment', () => {
    it('shows its label as the tooltip while enabled', () => {
        const wrapper = mount(PillSegment, { props: { disabledReason: 'No changes to discard', icon: CircleXIcon, label: 'Discard' } });

        expect(wrapper.get('button').attributes('title')).toBe('Discard');
    });

    it('shows why it is disabled as the tooltip, and keeps its name for screen readers', () => {
        const wrapper = mount(PillSegment, { props: { disabled: true, disabledReason: 'No changes to discard', icon: CircleXIcon, label: 'Discard' } });

        expect(wrapper.get('button').attributes('disabled')).toBeDefined();
        expect(wrapper.get('button').attributes('title')).toBe('No changes to discard');
        expect(wrapper.get('button').attributes('aria-label')).toBe('Discard');
    });

    it('puts a step action’s icon after its label, or before it when asked to', () => {
        const trailing = mount(PillSegment, { props: { icon: CircleXIcon, isStepAction: true, label: 'Explore' } });
        const leading = mount(PillSegment, { props: { icon: CircleXIcon, iconIsLeading: true, isStepAction: true, label: 'Use encoding' } });

        expect(trailing.get('button').element.lastElementChild?.tagName).toBe('svg');
        expect(leading.get('button').element.firstElementChild?.tagName).toBe('svg');
        expect(leading.findAll('svg')).toHaveLength(1);
    });
});
