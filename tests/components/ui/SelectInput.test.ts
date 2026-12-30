// ── External Dependencies & Registrations
import { h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { groupSelectOptions } from '@/components/ui/selectInput';
import SelectInput from '@/components/ui/SelectInput.vue';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('SelectInput', () => {
    it('stays untinted without a tone', () => {
        expect(getValueClasses()).toContain('border-transparent');
        expect(getValueClasses(undefined, false)).toEqual(expect.arrayContaining(['border-separator', 'bg-surface']));
    });

    it('marks a compact select with a dot by its tone, not a tint', () => {
        expect(getDotClasses('info')).toContain('bg-muted');
        expect(getDotClasses('warning')).toContain('bg-warning-mark');
        expect(getDotClasses()).toBeUndefined();
        expect(getValueClasses('info')).toContain('border-transparent');
        expect(getValueClasses('info')).not.toContain('bg-info');
    });

    it('tints a full size select in place of its own border and fill', () => {
        const classes = getValueClasses('info', false);

        expect(classes).toEqual(expect.arrayContaining(['border-info-border', 'bg-info']));
        expect(classes).not.toContain('bg-surface');
    });

    it('draws an icon before each option label, leaving the label as its text', () => {
        const wrapper = mount(SelectInput, {
            props: {
                label: 'Format',
                modelValue: 'a',
                options: [
                    { id: 'a', label: 'A' },
                    { groupLabel: 'Group', id: 'b', label: 'B' }
                ]
            },
            slots: { 'option-icon': ({ option }: { option: { id: string } }) => h('img', { alt: '', 'data-option-id': option.id }) }
        });
        const options = wrapper.findAll('option');

        expect(options.map((option) => option.find('img').attributes('data-option-id'))).toEqual(['a', 'b']);
        expect(options.map((option) => option.text())).toEqual(['A', 'B']);
    });

    it('draws a closed label over a full size select that asks for one, leaving the option its whole label', () => {
        const options = [
            { closedLabel: 'CRLF', id: 'a', label: 'Carriage return and newline (CRLF)' },
            { id: 'b', label: 'Other…' }
        ];
        const wrapper = mount(SelectInput, { props: { hasClosedLabel: true, label: 'Record delimiter', modelValue: 'a', options } });

        expect(wrapper.find('[data-closed-label]').text()).toBe('CRLF');
        expect(wrapper.find('option').text()).toBe('Carriage return and newline (CRLF)');
        expect(mount(SelectInput, { props: { label: 'Record delimiter', modelValue: 'a', options } }).find('[data-closed-label]').exists()).toBe(false);
        expect(mount(SelectInput, { props: { hasClosedLabel: true, label: 'Record delimiter', modelValue: 'b', options } }).find('[data-closed-label]').exists()).toBe(false);
    });

    it('shows an option’s tag after its label, at the right end of the option', () => {
        const wrapper = mount(SelectInput, {
            props: {
                label: 'Encoding',
                modelValue: 'a',
                options: [
                    { id: 'a', label: 'utf-8' },
                    { id: 'b', label: 'cp850', tag: 'iconv' }
                ]
            }
        });
        const options = wrapper.findAll('option');

        expect(options[0]?.find('span').exists()).toBe(false);
        expect(options[1]?.find('span').text()).toBe('iconv');
        expect(options[1]?.find('span').classes()).toContain('ml-auto');
        expect(options[1]?.text().replaceAll(/\s+/gu, ' ')).toBe('cp850 iconv'); // What a browser that draws its own list shows.
    });

    it('marks a tag that has a load state, as an option list does, and shows the tag once', () => {
        const wrapper = mount(SelectInput, {
            props: {
                label: 'Encoding',
                modelValue: 'a',
                options: [
                    { id: 'a', label: 'utf-8' },
                    { id: 'b', label: 'cp850', tag: 'Iconv', tagLoadStateId: 'notLoaded', tagTitle: 'Iconv, loads when first used' }
                ]
            }
        });
        const tag = wrapper.findAll('option')[1]?.find('[data-region="OptionListTag"]');

        expect(tag.find('svg').classes()).toContain('lucide-download');
        expect(tag.attributes('title')).toBe('Iconv, loads when first used');
        expect(wrapper.findAll('option')[1]?.text().replaceAll(/\s+/gu, ' ')).toBe('cp850 Iconv'); // What a browser that draws its own list shows.
    });
});

// Grouping is in 'selectInput.ts', shared with 'OptionList'. Its tests are here because a test file named for it would
// be this file on a file system that ignores case.
describe('groupSelectOptions', () => {
    it('puts options next to each other with the same group label in one group', () => {
        const groups = groupSelectOptions([
            { groupLabel: 'Western', id: 'a' },
            { groupLabel: 'Western', id: 'b' },
            { groupLabel: 'Cyrillic', id: 'c' }
        ]);

        expect(groups.map(({ label, options }) => [label, options.map(({ id }) => id)])).toEqual([
            ['Western', ['a', 'b']],
            ['Cyrillic', ['c']]
        ]);
    });

    it('leaves each option without a group label on its own', () => {
        const groups = groupSelectOptions([{ id: 'a' }, { id: 'b' }]);

        expect(groups.map(({ label, options }) => [label, options.map(({ id }) => id)])).toEqual([
            [undefined, ['a']],
            [undefined, ['b']]
        ]);
    });

    it('starts a new group when the same label comes back after another', () => {
        const groups = groupSelectOptions([{ groupLabel: 'Western', id: 'a' }, { id: 'b' }, { groupLabel: 'Western', id: 'c' }]);

        expect(groups).toHaveLength(3);
        expect(new Set(groups.map(({ id }) => id)).size).toBe(3); // Each group's id is its own, for use as a key.
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function getValueClasses(tone?: 'info' | 'warning', isCompact = true): string[] {
    const wrapper = mount(SelectInput, { props: { isCompact, label: 'Encoding', modelValue: 'a', options: [{ id: 'a', label: 'A' }], tone } });
    return isCompact ? wrapper.get('span[aria-hidden="true"]').classes() : wrapper.get('select').classes();
}

function getDotClasses(tone?: 'info' | 'warning'): string[] | undefined {
    const wrapper = mount(SelectInput, { props: { isCompact: true, label: 'Encoding', modelValue: 'a', options: [{ id: 'a', label: 'A' }], tone } });
    const dot = wrapper.find('span.rounded-full');
    return dot.exists() ? dot.classes() : undefined;
}
