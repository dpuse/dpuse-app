// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import HelpButton from '@/features/library/HelpButton.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('HelpButton', () => {
    it('is named by its label and names the guide it opens', () => {
        const wrapper = mount(HelpButton, { props: { controls: 'guide', label: 'How to read these results' } });

        const button = wrapper.find('button');
        expect(button.attributes('aria-label')).toBe('How to read these results');
        expect(button.attributes('aria-controls')).toBe('guide');
        expect(button.attributes('aria-expanded')).toBe('false');
    });

    it('opens the guide on one press and closes it on the next', async () => {
        const wrapper = mount(HelpButton, { props: { controls: 'guide', label: 'Help', modelValue: false } });

        await wrapper.find('button').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toStrictEqual([[true]]);

        await wrapper.setProps({ modelValue: true });
        expect(wrapper.find('button').attributes('aria-expanded')).toBe('true');

        await wrapper.find('button').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toStrictEqual([[true], [false]]);
    });
});
