// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';
import { h, nextTick } from 'vue';

// ── Local Framework
import OptionList from '@/components/ui/OptionList.vue';
import type { SelectOption } from '@/components/ui/SelectInput.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const OPTIONS: SelectOption[] = [
    { hasSeparatorAfter: true, id: 'auto', label: 'Auto' },
    { groupLabel: 'Western', id: 'windows-1252', label: 'windows-1252' },
    { groupLabel: 'Western', id: 'cp500', isDisabled: true, label: 'cp500' },
    { groupLabel: 'Western', id: 'macintosh', label: 'macintosh' },
    { groupLabel: 'Cyrillic', id: 'windows-1251', label: 'windows-1251' }
];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('OptionList', () => {
    it('is a named list of options, with each group named by its label', () => {
        const wrapper = mountOptionList('auto');
        const groups = wrapper.findAll('[role="group"]');

        expect(wrapper.find('[role="listbox"]').attributes('aria-label')).toBe('Encodings');
        expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(OPTIONS.map(({ label }) => label));
        expect(groups.map((group) => document.querySelector(`#${CSS.escape(group.attributes('aria-labelledby') ?? '')}`)?.textContent.trim())).toEqual(['Western', 'Cyrillic']);
    });

    it('marks the selected option, and an option that cannot be chosen', () => {
        const wrapper = mountOptionList('macintosh');

        expect(findOption(wrapper, 'macintosh').attributes('aria-selected')).toBe('true');
        expect(findOption(wrapper, 'Auto').attributes('aria-selected')).toBe('false');
        expect(findOption(wrapper, 'cp500').attributes('aria-disabled')).toBe('true');
    });

    it('selects the option the arrow keys move to, passing over one that cannot be chosen', async () => {
        const wrapper = mountOptionList('windows-1252');
        await findOption(wrapper, 'windows-1252').trigger('click'); // Puts the keyboard on the selected option, as opening on it does.

        await pressKey(wrapper, 'ArrowDown');
        expect(readSelectedOptionLabel(wrapper)).toBe('macintosh');

        await pressKey(wrapper, 'ArrowUp');
        expect(readSelectedOptionLabel(wrapper)).toBe('windows-1252');
    });

    it('selects an option when it is clicked, and keeps it selected when clicked again', async () => {
        const wrapper = mountOptionList('auto');

        await findOption(wrapper, 'windows-1251').trigger('click');
        await findOption(wrapper, 'windows-1251').trigger('click');

        expect(readSelectedOptionLabel(wrapper)).toBe('windows-1251');
    });

    it('does not select an option that cannot be chosen', async () => {
        const wrapper = mountOptionList('auto');

        await findOption(wrapper, 'cp500').trigger('click');

        expect(readSelectedOptionLabel(wrapper)).toBe('Auto');
    });

    it('selects the option whose label starts with what is typed', async () => {
        const wrapper = mountOptionList('auto');
        await findOption(wrapper, 'Auto').trigger('click');

        await pressKey(wrapper, 'm');

        expect(readSelectedOptionLabel(wrapper)).toBe('macintosh');
    });

    it('shows a note under each option the caller gives one for', () => {
        const wrapper = mount(OptionList, {
            props: { label: 'Encodings', modelValue: 'auto', options: OPTIONS },
            slots: { 'option-note': ({ option }: { option: SelectOption }) => (option.id === 'macintosh' ? h('span', { class: 'note' }, 'Sample') : undefined) }
        });

        expect(wrapper.findAll('.note')).toHaveLength(1);
        expect(
            wrapper
                .findAll('[role="option"]')
                .find((option) => option.find('.note').exists())
                ?.text()
        ).toContain('macintosh');
    });

    it('shows an option’s tag at the end of its label line', () => {
        const wrapper = mount(OptionList, { props: { label: 'Encodings', modelValue: 'auto', options: [...OPTIONS, { id: 'cp850', label: 'cp850', tag: 'iconv' }] } });
        const taggedOption = wrapper.findAll('[role="option"]').find((option) => option.text().includes('iconv'));

        expect(taggedOption?.find('span > span').text()).toBe('cp850');
        expect(taggedOption?.find('span > span + span').text()).toBe('iconv');
        expect(wrapper.findAll('[role="option"]').filter((option) => option.findAll('span > span').length > 1)).toHaveLength(1);
    });

    it('confirms the selected option on Enter', async () => {
        const wrapper = mountOptionList('auto');
        await findOption(wrapper, 'windows-1252').trigger('click');

        await pressKey(wrapper, 'Enter');

        expect(wrapper.emitted('confirm')).toHaveLength(1);
        expect(readSelectedOptionLabel(wrapper)).toBe('windows-1252');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The model is written back, as a parent's 'v-model' does, so the list shows what was selected.
function mountOptionList(selectedOptionId: string): VueWrapper {
    const wrapper: VueWrapper = mount(OptionList, {
        attachTo: document.body,
        props: {
            label: 'Encodings',
            modelValue: selectedOptionId,
            'onUpdate:modelValue': (optionId: string) => wrapper.setProps({ modelValue: optionId }),
            options: OPTIONS
        }
    });
    return wrapper;
}

function findOption(wrapper: VueWrapper, label: string): DOMWrapper<Element> {
    const option = wrapper.findAll('[role="option"]').find((candidate) => candidate.text() === label);
    if (!option) throw new Error(`No '${label}' option.`);
    return option;
}

function readSelectedOptionLabel(wrapper: VueWrapper): string | undefined {
    return wrapper.find('[role="option"][aria-selected="true"]').text();
}

// On the option the keyboard is on, as a real key press is, and waits for the list to settle.
async function pressKey(wrapper: VueWrapper, key: string): Promise<void> {
    const target = document.activeElement?.closest('[role="option"]') ?? wrapper.find('[role="listbox"]').element;
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }));
    await nextTick();
    await nextTick();
}
