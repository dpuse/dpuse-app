// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';
import { type DOMWrapper, mount, type VueWrapper } from '@vue/test-utils';

// ── Local Framework
import type { ReadingOptionsChoice } from '@/features/studio/dataViews/selectItem/ReadingOptionsDialog.vue';
import ReadingOptionsDialog from '@/features/studio/dataViews/selectItem/ReadingOptionsDialog.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type DialogProperties = InstanceType<typeof ReadingOptionsDialog>['$props'];

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Stands in for the encoding comparison: it shows the encoding it opened on, and has a button to choose another and
// one to close.
const ENCODING_COMPARISON_SLOT = `<template #encoding-comparison="{ choose, close, optionId }">
    <div data-test="comparison">{{ optionId }}<button type="button" @click="choose('windows-1252')">Choose windows-1252</button><button type="button" @click="close()">Close comparison</button></div>
</template>`;

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mountedWrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('ReadingOptionsDialog', () => {
    afterEach(() => {
        for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount();
    });

    it('opens on the choices in use, with nothing to apply', () => {
        const wrapper = mountDialog();

        expect(wrapper.text()).toContain('Reading Options');
        expect(findSelectValue(wrapper, 'Format')).toBe('auto');
        expect(findSelectValue(wrapper, 'Encoding')).toBe('auto');
        expect(findSelectValue(wrapper, 'Value delimiter')).toBe(',');
        expect(findSelectValue(wrapper, 'Headers')).toBe('auto');
        expect(findSelectValue(wrapper, 'Parser')).toBe('rust');
        expect(findSelectValue(wrapper, 'Record delimiter')).toBe('auto');
        expect(findSelectValue(wrapper, 'Store')).toBe('duckdb');
        expect(findApplyButton(wrapper).attributes('disabled')).toBeDefined();
    });

    it('applies every changed choice together, and leaves out the ones left alone', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Encoding').setValue('windows-1252');
        await findSelect(wrapper, 'Value delimiter').setValue(';');
        await findSelect(wrapper, 'Headers').setValue('no');
        await findSelect(wrapper, 'Store').setValue('sqlite');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([
            [{ encodingOptionId: 'windows-1252', headersOptionId: 'no', storeConnectorId: 'sqlite', valueDelimiter: { optionId: ';', otherTexts: [] } }]
        ]);
    });

    it('applies a typed value delimiter, and nothing while the field is empty', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Value delimiter').setValue('other');
        expect(findApplyButton(wrapper).attributes('disabled')).toBeDefined();

        await wrapper.find('input').setValue('||');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ valueDelimiter: { optionId: 'other', otherTexts: ['||'] } }]]);
    });

    it('says why the parser cannot read a typed value delimiter, and does not apply it', async () => {
        const wrapper = mountDialog({
            validateOtherValueDelimiters: (texts: string[], parserId: string | undefined) =>
                texts.some((text) => text.length > 1) ? `${String(parserId)} reads one character only` : undefined
        });

        await findSelect(wrapper, 'Value delimiter').setValue('other');
        await wrapper.find('input').setValue('||');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.text()).toContain('rust reads one character only');
        expect(wrapper.emitted('apply')).toBeUndefined();
    });

    it("always shows the typed value delimiter field, disabled until 'Other…' is chosen", async () => {
        const wrapper = mountDialog();
        const field = wrapper.find('[data-region="TextInput"] input');

        expect(field.attributes('disabled')).toBeDefined();

        await findSelect(wrapper, 'Value delimiter').setValue('other');
        expect(field.attributes('disabled')).toBeUndefined();

        await findSelect(wrapper, 'Value delimiter').setValue(';');
        expect(field.attributes('disabled')).toBeDefined();
    });

    it('has a plain field for a parser that reads with one value delimiter', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Value delimiter').setValue('other');

        expect(wrapper.find('[data-region="ChipsInput"]').exists()).toBe(false);
        expect(wrapper.find('[data-region="TextInput"]').exists()).toBe(true);
    });

    it('applies several typed value delimiters for a parser that reads with several, counting the one still being typed', async () => {
        const wrapper = mountDialog({ canUseMultipleValueDelimiters: (parserId) => parserId === 'adaltas', parser: buildChoice('adaltas', ['adaltas', 'rust']) });

        await findSelect(wrapper, 'Value delimiter').setValue('other');
        const input = wrapper.find('[data-region="ChipsInput"] input');
        await input.setValue('||');
        await input.trigger('keydown', { key: 'Enter' });
        await input.setValue(';');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ valueDelimiter: { optionId: 'other', otherTexts: ['||', ';'] } }]]);
    });

    it('opens on the typed value delimiters in use as chips, named as the caller names them, with nothing to apply', () => {
        const wrapper = mountDialog({
            canUseMultipleValueDelimiters: () => true,
            formatOtherValueDelimiter: (text) => (text === ' ' ? 'Space' : text),
            otherValueDelimiterTexts: ['||', ' '],
            valueDelimiter: buildChoice('other', ['auto', ',', ';', 'other'])
        });

        expect(wrapper.findAll('[data-region="ChipsInput"] li').map((chip) => chip.text())).toEqual(['||', 'Space']);
        expect(findApplyButton(wrapper).attributes('disabled')).toBeDefined();
    });

    it('keeps the chips under a parser that reads with one value delimiter, so the extra ones can be removed', async () => {
        const wrapper = mountDialog({
            canUseMultipleValueDelimiters: (parserId) => parserId === 'adaltas',
            otherValueDelimiterTexts: ['||', ';'],
            parser: buildChoice('adaltas', ['adaltas', 'rust']),
            validateOtherValueDelimiters: (texts, parserId) => (parserId === 'rust' && texts.length > 1 ? 'rust reads with one value delimiter only' : undefined),
            valueDelimiter: buildChoice('other', ['auto', ',', ';', 'other'])
        });

        await findSelect(wrapper, 'Parser').setValue('rust');
        expect(wrapper.text()).toContain('rust reads with one value delimiter only');
        expect(findApplyButton(wrapper).attributes('disabled')).toBeDefined();

        await findButton(wrapper, '', 'Remove ;').trigger('click');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ parserId: 'rust', valueDelimiter: { optionId: 'other', otherTexts: ['||'] } }]]);
    });

    it('says in the placeholder what the chosen parser reads: one character, any number, or several delimiters', async () => {
        const wrapper = mountDialog({
            canUseMultipleValueDelimiters: (parserId) => parserId === 'adaltas',
            maxValueDelimiterByteLength: (parserId) => (parserId === 'rust' ? 1 : undefined),
            parser: buildChoice('rust', ['rust', 'papaparse', 'adaltas'])
        });

        await findSelect(wrapper, 'Value delimiter').setValue('other');
        expect(wrapper.find('[data-region="TextInput"] input').attributes('placeholder')).toBe('One character');

        await findSelect(wrapper, 'Parser').setValue('papaparse');
        expect(wrapper.find('[data-region="TextInput"] input').attributes('placeholder')).toBe('One or more characters');

        await findSelect(wrapper, 'Parser').setValue('adaltas');
        expect(wrapper.find('[data-region="ChipsInput"] input').attributes('placeholder')).toBe('Type, then press Enter');
    });

    it('disables the choices that depend on a changed format, and applies the format without them', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Value delimiter').setValue(';');
        await findSelect(wrapper, 'Encoding').setValue('windows-1252');
        await findSelect(wrapper, 'Format').setValue('json');

        expect(wrapper.text()).toContain('Apply the new format first.');
        for (const label of ['Parser', 'Value delimiter', 'Record delimiter', 'Quote character', 'Escape character', 'Comment lines', 'Headers', 'Uneven records'])
            expect(findSelect(wrapper, label).attributes('disabled')).toBeDefined();
        expect(findSelect(wrapper, 'Encoding').attributes('disabled')).toBeUndefined();

        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ dataFormatOptionId: 'json', encodingOptionId: 'windows-1252' }]]);
    });

    it('applies a changed parser', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Parser').setValue('papaparse');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ parserId: 'papaparse' }]]);
    });

    it('leaves out a choice the item does not have, and shows what its source fixed', () => {
        const wrapper = mountDialog({
            dataFormat: undefined,
            commentLines: undefined,
            encoding: undefined,
            escape: undefined,
            fixedSettings: [{ label: 'Format', value: 'Delimited text' }],
            headers: undefined,
            parser: undefined,
            quote: undefined,
            recordDelimiter: undefined,
            trimSpaces: undefined,
            unevenRecords: undefined,
            valueDelimiter: undefined
        });

        expect(wrapper.findAll('select')).toHaveLength(1); // The store alone.
        expect(wrapper.text()).toContain('Delimited text');
        expect(wrapper.text()).not.toContain('Record delimiter');
    });

    it('applies a chosen record delimiter', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Record delimiter').setValue('crlf');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ recordDelimiter: { optionId: 'crlf', otherText: '' } }]]);
    });

    it("always shows the typed record delimiter field, disabled until 'Other…' is chosen, and applies what is typed", async () => {
        const wrapper = mountDialog();
        const field = findField(wrapper, 'Your record delimiter');

        expect(field.attributes('disabled')).toBeDefined();

        await findSelect(wrapper, 'Record delimiter').setValue('other');
        expect(field.attributes('disabled')).toBeUndefined();
        expect(findApplyButton(wrapper).attributes('disabled')).toBeDefined(); // Nothing is typed yet.

        await field.setValue('||');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ recordDelimiter: { optionId: 'other', otherText: '||' } }]]);
    });

    it('applies a chosen quote character, a typed escape character and relaxed quotes', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Quote character').setValue('single');
        await findSelect(wrapper, 'Escape character').setValue('other');
        await findField(wrapper, 'Your escape character').setValue('~');
        await findCheckbox(wrapper, 'Allow stray quotes inside a value').setValue(true);
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ escape: { optionId: 'other', otherText: '~' }, hasRelaxedQuotes: true, quote: { optionId: 'single', otherText: '' } }]]);
    });

    it('shows why the parser cannot read with a typed character, and applies nothing until it can', async () => {
        const wrapper = mountDialog({ validateOtherCharacter: (text) => (text.length > 1 ? 'Too long for this parser' : undefined) });

        await findSelect(wrapper, 'Quote character').setValue('other');
        await findField(wrapper, 'Your quote character').setValue('<<');

        expect(wrapper.text()).toContain('Too long for this parser');
        expect(findField(wrapper, 'Your quote character').attributes('aria-invalid')).toBe('true');
        await wrapper.find('form').trigger('submit');
        expect(wrapper.emitted('apply')).toBeUndefined();

        await findField(wrapper, 'Your quote character').setValue('|');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.text()).not.toContain('Too long for this parser');
        expect(wrapper.emitted('apply')).toEqual([[{ quote: { optionId: 'other', otherText: '|' } }]]);
    });

    it('keeps the quote settings in place, disabled, for a parser that reads no quoted values', () => {
        const wrapper = mountDialog({ canUseSetting: (settingId) => settingId !== 'quotes' });

        expect(findSelect(wrapper, 'Quote character').attributes('disabled')).toBeDefined();
        expect(findSelect(wrapper, 'Escape character').attributes('disabled')).toBeDefined();
        expect(findCheckbox(wrapper, 'Allow stray quotes inside a value').attributes('disabled')).toBeDefined();
    });

    it('disables relaxed quotes alone for a parser that cannot relax them', () => {
        const wrapper = mountDialog({ canUseSetting: (settingId) => settingId !== 'relaxedQuotes' });

        expect(findSelect(wrapper, 'Quote character').attributes('disabled')).toBeUndefined();
        expect(findSelect(wrapper, 'Escape character').attributes('disabled')).toBeUndefined();
        expect(findCheckbox(wrapper, 'Allow stray quotes inside a value').attributes('disabled')).toBeDefined();
    });

    it('disables the escape character and relaxed quotes with no quote character, and applies neither', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Escape character').setValue('backslash');
        await findSelect(wrapper, 'Quote character').setValue('none');

        expect(findSelect(wrapper, 'Escape character').attributes('disabled')).toBeDefined();
        expect(findCheckbox(wrapper, 'Allow stray quotes inside a value').attributes('disabled')).toBeDefined();

        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ quote: { optionId: 'none', otherText: '' } }]]);
    });

    it('applies the lines to skip, a comment character, uneven records and the two skip settings', async () => {
        const wrapper = mountDialog();

        await findField(wrapper, 'Lines to skip').setValue('3');
        await findSelect(wrapper, 'Comment lines').setValue('hash');
        await findSelect(wrapper, 'Uneven records').setValue('skipBoth');
        await findCheckbox(wrapper, 'Skip empty lines').setValue(true);
        await findCheckbox(wrapper, 'Skip records with no values').setValue(true);
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([
            [{ commentLines: { optionId: 'hash', otherText: '' }, shouldSkipEmptyLines: true, shouldSkipEmptyRecords: true, skippedLineCount: 3, unevenRecordsOptionId: 'skipBoth' }]
        ]);
    });

    it('counts an empty or negative number of lines to skip as none', async () => {
        const wrapper = mountDialog({ skippedLineCount: 2 });

        await findField(wrapper, 'Lines to skip').setValue('');
        await wrapper.find('form').trigger('submit');
        await findField(wrapper, 'Lines to skip').setValue('-4');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ skippedLineCount: 0 }], [{ skippedLineCount: 0 }]]);
    });

    it('keeps each structure setting in place, disabled, for a parser that does not take it', () => {
        const wrapper = mountDialog({ canUseSetting: (settingId) => settingId === 'quotes' || settingId === 'commentCharacter' });

        expect(findSelect(wrapper, 'Comment lines').attributes('disabled')).toBeUndefined();
        expect(findField(wrapper, 'Lines to skip').attributes('disabled')).toBeDefined();
        expect(findSelect(wrapper, 'Uneven records').attributes('disabled')).toBeDefined();
        expect(findCheckbox(wrapper, 'Skip empty lines').attributes('disabled')).toBeDefined();
        expect(findCheckbox(wrapper, 'Skip records with no values').attributes('disabled')).toBeDefined();
        expect(findSelect(wrapper, 'Headers').attributes('disabled')).toBeUndefined();
    });

    it('applies the spaces to trim and the two limits', async () => {
        const wrapper = mountDialog();

        await findSelect(wrapper, 'Trim spaces').setValue('both');
        await findField(wrapper, 'Records to read').setValue('500');
        await findField(wrapper, 'Longest record').setValue('2000');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ maxRecordLength: 2000, recordLimit: 500, trimSpacesOptionId: 'both' }]]);
    });

    it('shows a limit of none as an empty field, and applies an emptied limit as none', async () => {
        const wrapper = mountDialog({ maxRecordLength: 0, recordLimit: 500 });

        expect(findField(wrapper, 'Longest record').element.value).toBe('');
        expect(findField(wrapper, 'Records to read').element.value).toBe('500');
        await findField(wrapper, 'Records to read').setValue('');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ recordLimit: 0 }]]);
    });

    it('keeps the record delimiter in place, disabled, for a parser that finds the line endings itself, and applies no change to it', async () => {
        const wrapper = mountDialog({ canUseSetting: (settingId) => settingId !== 'recordDelimiter' });

        expect(findSelect(wrapper, 'Record delimiter').attributes('disabled')).toBeDefined();
        expect(findSelect(wrapper, 'Value delimiter').attributes('disabled')).toBeUndefined();

        await findSelect(wrapper, 'Record delimiter').setValue('crlf');
        await findSelect(wrapper, 'Headers').setValue('yes');
        await wrapper.find('form').trigger('submit');

        expect(wrapper.emitted('apply')).toEqual([[{ headersOptionId: 'yes' }]]);
    });

    it('keeps each value setting and limit in place, disabled, for a parser that does not take it', () => {
        const wrapper = mountDialog({ canUseSetting: (settingId) => settingId === 'recordLimit' });

        expect(findSelect(wrapper, 'Trim spaces').attributes('disabled')).toBeDefined();
        expect(findField(wrapper, 'Records to read').attributes('disabled')).toBeUndefined();
        expect(findField(wrapper, 'Longest record').attributes('disabled')).toBeDefined();
    });

    it('puts the settings in named groups, and leaves out a group with nothing to show', () => {
        const findGroupNames = (wrapper: ReturnType<typeof mountDialog>): string[] =>
            wrapper.findAll('[role="group"][aria-labelledby]').map((group) => wrapper.find(`[id="${group.attributes('aria-labelledby') ?? ''}"]`).text());

        expect(findGroupNames(mountDialog())).toEqual(['Source', 'Delimiters', 'Structure', 'Values', 'Limits', 'Destination']);
        const sourceAndStoreOnly = {
            commentLines: undefined,
            escape: undefined,
            headers: undefined,
            quote: undefined,
            recordDelimiter: undefined,
            trimSpaces: undefined,
            unevenRecords: undefined,
            valueDelimiter: undefined
        };
        expect(findGroupNames(mountDialog(sourceAndStoreOnly))).toEqual(['Source', 'Destination']);
    });

    it('has the record delimiter before the headers, and no reader', () => {
        const wrapper = mountDialog();
        const labels = wrapper.findAll('label').map((label) => label.text());

        expect(labels.indexOf('Record delimiter')).toBeLessThan(labels.indexOf('Headers'));
        expect(labels.indexOf('Value delimiter')).toBeLessThan(labels.indexOf('Record delimiter'));
        expect(labels).not.toContain('Reader');
        expect(wrapper.text()).not.toContain('Tools');
    });

    it('opens the encoding comparison over itself on the encoding chosen, and takes the one chosen there with its other choices', async () => {
        const wrapper = mountDialog({}, ENCODING_COMPARISON_SLOT);

        await findSelect(wrapper, 'Headers').setValue('no');
        await findSelect(wrapper, 'Encoding').setValue('utf-8');
        await findButton(wrapper, '', 'Compare encodings…').trigger('click');
        expect(wrapper.find('[data-test="comparison"]').text()).toContain('utf-8');

        await findButton(wrapper, 'Choose windows-1252').trigger('click');
        expect(wrapper.find('[data-test="comparison"]').exists()).toBe(false);
        expect(findSelectValue(wrapper, 'Encoding')).toBe('windows-1252');
        expect(wrapper.emitted('close')).toBeUndefined();

        await wrapper.find('form').trigger('submit');
        expect(wrapper.emitted('apply')).toEqual([[{ encodingOptionId: 'windows-1252', headersOptionId: 'no' }]]);
    });

    it('stays open with its choices kept when the encoding comparison is closed', async () => {
        const wrapper = mountDialog({}, ENCODING_COMPARISON_SLOT);

        await findSelect(wrapper, 'Headers').setValue('no');
        await findButton(wrapper, '', 'Compare encodings…').trigger('click');
        await findButton(wrapper, 'Close comparison').trigger('click');

        expect(wrapper.find('[data-test="comparison"]').exists()).toBe(false);
        expect(findSelectValue(wrapper, 'Headers')).toBe('no');
        expect(wrapper.emitted('close')).toBeUndefined();
    });

    it('has no compare button when its caller supplies no comparison', () => {
        const wrapper = mountDialog();

        expect(wrapper.find('button[aria-label="Compare encodings…"]').exists()).toBe(false);
    });

    it('asks to preview again and to close, without applying', async () => {
        const wrapper = mountDialog({ previewAgainIsShown: true });

        await findButton(wrapper, 'Preview again').trigger('click');
        await findButton(wrapper, 'Cancel').trigger('click');

        expect(wrapper.emitted('previewAgain')).toHaveLength(1);
        expect(wrapper.emitted('close')).toHaveLength(1);
        expect(wrapper.emitted('apply')).toBeUndefined();
    });

    it('offers to preview again only when asked to', () => {
        const wrapper = mountDialog();

        expect(wrapper.findAll('button').some((button) => button.text() === 'Preview again')).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountDialog(overrides: Partial<DialogProperties> = {}, encodingComparisonSlot?: string): VueWrapper {
    const properties: DialogProperties = {
        canUseMultipleValueDelimiters: () => false,
        canUseSetting: () => true,
        commentLines: buildChoice('default', ['default', 'hash', 'other']),
        dataFormat: buildChoice('auto', ['auto', 'dtv', 'json']),
        encoding: buildChoice('auto', ['auto', 'utf-8', 'windows-1252']),
        escape: buildChoice('default', ['default', 'backslash', 'other']),
        formatOtherValueDelimiter: (text) => text,
        hasRelaxedQuotes: false,
        headers: buildChoice('auto', ['auto', 'yes', 'no']),
        maxRecordLength: 0,
        maxValueDelimiterByteLength: () => undefined,
        otherCommentText: '',
        otherEscapeText: '',
        otherQuoteText: '',
        otherRecordDelimiterText: '',
        otherValueDelimiterTexts: [],
        parser: buildChoice('rust', ['rust', 'papaparse']),
        quote: buildChoice('default', ['default', 'single', 'none', 'other']),
        recordDelimiter: buildChoice('auto', ['auto', 'lf', 'crlf', 'cr', 'other']),
        recordLimit: 0,
        shouldSkipEmptyLines: false,
        shouldSkipEmptyRecords: false,
        skippedLineCount: 0,
        store: buildChoice('duckdb', ['duckdb', 'sqlite']),
        trimSpaces: buildChoice('default', ['default', 'both', 'start', 'end']),
        unevenRecords: buildChoice('default', ['default', 'skipShorter', 'skipLonger', 'skipBoth']),
        validateOtherCharacter: () => undefined,
        validateOtherValueDelimiters: () => undefined,
        valueDelimiter: buildChoice(',', ['auto', ',', ';', 'other']),
        ...overrides
    };
    const slots = encodingComparisonSlot == null ? {} : { 'encoding-comparison': encodingComparisonSlot };
    const wrapper = mount(ReadingOptionsDialog, { attachTo: document.body, props: properties, slots });
    mountedWrappers.push(wrapper);
    return wrapper;
}

// Each option is labelled with its id, because the dialog shows the labels it is given and reads none of them.
function buildChoice(optionId: string, optionIds: string[]): ReadingOptionsChoice {
    return { optionId, options: optionIds.map((id) => ({ id, label: id })) };
}

function findSelect(wrapper: VueWrapper, label: string): DOMWrapper<HTMLSelectElement> {
    const labelWrapper = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    if (labelWrapper == null) throw new Error(`No select is labelled '${label}'.`);
    return wrapper.find<HTMLSelectElement>(`select[id="${labelWrapper.attributes('for') ?? ''}"]`);
}

function findField(wrapper: VueWrapper, label: string): DOMWrapper<HTMLInputElement> {
    const labelWrapper = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    if (labelWrapper == null) throw new Error(`No field is labelled '${label}'.`);
    return wrapper.find<HTMLInputElement>(`input[id="${labelWrapper.attributes('for') ?? ''}"]`);
}

function findCheckbox(wrapper: VueWrapper, label: string): DOMWrapper<HTMLInputElement> {
    const labelWrapper = wrapper.findAll('label').find((candidate) => candidate.text() === label);
    if (labelWrapper == null) throw new Error(`No checkbox is labelled '${label}'.`);
    return labelWrapper.find<HTMLInputElement>('input[type="checkbox"]');
}

function findSelectValue(wrapper: VueWrapper, label: string): string {
    return findSelect(wrapper, label).element.value;
}

// A button is found by its text, or by its accessible name when it is an icon alone.
function findButton(wrapper: VueWrapper, label: string, ariaLabel?: string): DOMWrapper<HTMLButtonElement> {
    const button = wrapper
        .findAll<HTMLButtonElement>('button')
        .find((candidate) => (ariaLabel == null ? candidate.text() === label : candidate.attributes('aria-label') === ariaLabel));
    if (button == null) throw new Error(`No button is labelled '${ariaLabel ?? label}'.`);
    return button;
}

function findApplyButton(wrapper: VueWrapper): DOMWrapper<HTMLButtonElement> {
    return findButton(wrapper, 'Apply');
}
