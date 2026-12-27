// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import ChipsInput from '@/components/ui/text/ChipsInput.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type ChipsInputProperties = InstanceType<typeof ChipsInput>['$props'];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mountedWrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('ChipsInput', () => {
    afterEach(() => {
        for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount();
    });

    it('adds the typed text as a chip on Enter, and clears the field', async () => {
        const wrapper = mountChipsInput({ modelValue: ['||'] });

        await findInput(wrapper).setValue(';');
        await findInput(wrapper).trigger('keydown', { key: 'Enter' });

        expect(wrapper.emitted('update:modelValue')).toEqual([[['||', ';']]]);
        expect(wrapper.emitted('update:pendingText')?.at(-1)).toEqual(['']);
    });

    it('keeps a space as typed, because a space can be the whole text', async () => {
        const wrapper = mountChipsInput();

        await findInput(wrapper).setValue(' ');
        await findInput(wrapper).trigger('keydown', { key: 'Enter' });

        expect(wrapper.emitted('update:modelValue')).toEqual([[[' ']]]);
    });

    it('does not add a text it already holds', async () => {
        const wrapper = mountChipsInput({ modelValue: ['||'] });

        await findInput(wrapper).setValue('||');
        await findInput(wrapper).trigger('keydown', { key: 'Enter' });

        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('update:pendingText')?.at(-1)).toEqual(['']);
    });

    it('leaves Enter alone with nothing typed, so it submits the form the field is in', async () => {
        const wrapper = mountChipsInput({ modelValue: ['||'] });
        const event = new KeyboardEvent('keydown', { cancelable: true, key: 'Enter' });

        findInput(wrapper).element.dispatchEvent(event);
        await wrapper.vm.$nextTick();

        expect(event.defaultPrevented).toBe(false);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('adds the typed text as a chip when the field loses focus', async () => {
        const wrapper = mountChipsInput();

        await findInput(wrapper).setValue('||');
        await findInput(wrapper).trigger('blur');

        expect(wrapper.emitted('update:modelValue')).toEqual([[['||']]]);
    });

    it('removes the last chip on Backspace in an empty field, and none while text is typed', async () => {
        const wrapper = mountChipsInput({ modelValue: ['||', ';'] });

        await findInput(wrapper).setValue('a');
        await findInput(wrapper).trigger('keydown', { key: 'Backspace' });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();

        await findInput(wrapper).setValue('');
        await findInput(wrapper).trigger('keydown', { key: 'Backspace' });
        expect(wrapper.emitted('update:modelValue')).toEqual([[['||']]]);
    });

    it("removes a chip with its own button, named for the chip's text as shown", async () => {
        const wrapper = mountChipsInput({ formatChip: (chip) => (chip === ' ' ? 'Space' : chip), modelValue: ['||', ' '] });

        expect(wrapper.findAll('li').map((chip) => chip.text())).toEqual(['||', 'Space']);
        await wrapper.find('button[aria-label="Remove Space"]').trigger('click');

        expect(wrapper.emitted('update:modelValue')).toEqual([[['||']]]);
    });

    it('shows its errors, and its placeholder only while it holds no chip', async () => {
        const wrapper = mountChipsInput({ errors: ['Too long'], placeholder: 'Delimiter' });

        expect(wrapper.text()).toContain('Too long');
        expect(findInput(wrapper).attributes('placeholder')).toBe('Delimiter');

        await wrapper.setProps({ modelValue: ['||'] });
        expect(findInput(wrapper).attributes('placeholder')).toBeUndefined();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountChipsInput(properties: Partial<ChipsInputProperties> = {}): VueWrapper {
    const wrapper = mount(ChipsInput, { attachTo: document.body, props: { label: 'Delimiters', ...properties } });
    mountedWrappers.push(wrapper);
    return wrapper;
}

function findInput(wrapper: VueWrapper): DOMWrapper<HTMLInputElement> {
    return wrapper.find<HTMLInputElement>('input');
}
