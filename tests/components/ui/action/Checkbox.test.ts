// ── External Dependencies & Registrations
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import Checkbox from '@/components/ui/action/Checkbox.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Checkbox', () => {
    it('shows its value and reports a change', async () => {
        const wrapper = mount(Checkbox, { props: { modelValue: false } });
        const input = wrapper.get('input[type="checkbox"]');

        expect((input.element as HTMLInputElement).checked).toBe(false);
        await input.setValue(true);
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
    });

    it('passes a name and the disabled state to the native checkbox', () => {
        const wrapper = mount(Checkbox, { attrs: { 'aria-label': 'Group by column', disabled: true }, props: { modelValue: true } });
        const input = wrapper.get('input[type="checkbox"]');

        expect(input.attributes('aria-label')).toBe('Group by column');
        expect(input.attributes('disabled')).toBeDefined();
        expect((input.element as HTMLInputElement).checked).toBe(true);
    });
});
