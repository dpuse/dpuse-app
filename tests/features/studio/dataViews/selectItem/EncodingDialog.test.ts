// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { type Ref, ref } from 'vue';

// ── Local Framework
import EncodingDialog from '@/features/studio/dataViews/selectItem/EncodingDialog.vue';
import type { EncodingPreview } from '@/features/studio/dataViews/selectItem/EncodingDialog.vue';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import Table from '@/components/ui/table/Table.vue';
import TextViewer from '@/components/ui/text/TextViewer.vue';
import { viewportIsWide } from '@/state/device';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A read the test finishes when it chooses, to put reads in a given order.
interface HeldRead {
    finish: (preview: EncodingPreview) => void;
    promise: Promise<EncodingPreview>;
}

// What the dialog hands the table.
interface TableProperties {
    columnDefinitions: { header: unknown }[];
    dataSource: { getRows: (start: number, end: number) => Promise<{ rows: unknown[] }>; rowCount: number };
}

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Every media query reads false in tests, so the viewport width is a ref each test can set.
vi.mock('@/state/device', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@/state/device')>()),
    viewportIsWide: ref(true)
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const REPLACEMENT_CHARACTER = '\u{FFFD}'; // What a decoder puts in place of a byte it can't read.

const OPTIONS: SelectOption[] = [
    { hasSeparatorAfter: true, id: 'auto', label: 'Auto' },
    { groupLabel: 'Western', id: 'windows-1252', label: 'windows-1252' },
    { groupLabel: 'Cyrillic', id: 'windows-1251', label: 'windows-1251' }
];

const PREVIEWS: Record<string, EncodingPreview> = {
    auto: { columnLabels: ['Имя'], replacementCharacterCount: 0, rows: [{ 0: 'Анна' }], text: 'Имя\n' },
    'windows-1251': { columnLabels: ['Имя'], replacementCharacterCount: 1, rows: [{ 0: 'Анна' }], text: `Имя${REPLACEMENT_CHARACTER}\n` },
    'windows-1252': { columnLabels: ['Èìÿ'], replacementCharacterCount: 3, rows: [{ 0: 'Àííà' }], text: 'Èìÿ\n' }
};

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const viewportIsWideMock = viewportIsWide as unknown as Ref<boolean>; // Writable, because the mock replaces it with a plain ref.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('EncodingDialog', () => {
    beforeEach(() => {
        viewportIsWideMock.value = true;
    });

    it('opens on the encoding in use and shows the text as it reads it', async () => {
        const { readPreview, wrapper } = mountDialog('windows-1252');
        await flushPromises();

        expect(wrapper.find('dialog').element.hasAttribute('open')).toBe(true);
        expect(findOption(wrapper, 'windows-1252').attributes('aria-selected')).toBe('true');
        expect(readPreview).toHaveBeenCalledExactlyOnceWith('windows-1252');
        expect(readText(wrapper)).toBe('Èìÿ\n');
    });

    it('reads the text again with each encoding selected, and says how cleanly it read', async () => {
        const { readPreview, wrapper } = mountDialog('auto');
        await flushPromises();
        expect(readStatus(wrapper)).toBe('Auto No unreadable characters');

        await selectOption(wrapper, 'windows-1251');
        expect(readPreview).toHaveBeenLastCalledWith('windows-1251');
        expect(readText(wrapper)).toBe('Имя�\n');
        expect(readStatus(wrapper)).toBe('windows-1251 1 unreadable character');

        await selectOption(wrapper, 'windows-1252');
        expect(readStatus(wrapper)).toBe('windows-1252 3 unreadable characters');
    });

    it('shows the records on the table tab, with the names and values as the selected encoding reads them', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();
        await findTab(wrapper, 'Table').trigger('click');
        expect(readTableLabels(wrapper)).toEqual(['Имя']);
        expect(await readTableRows(wrapper)).toEqual([{ 0: 'Анна' }]);

        await selectOption(wrapper, 'windows-1252');

        expect(readTableLabels(wrapper)).toEqual(['Èìÿ']);
        expect(await readTableRows(wrapper)).toEqual([{ 0: 'Àííà' }]);
    });

    it('shows the text alone on a narrow screen, where a table would get a few narrow columns', async () => {
        viewportIsWideMock.value = false;
        const { wrapper } = mountDialog('auto', () => Promise.resolve({ columnLabels: ['Name'], replacementCharacterCount: 0, rows: [{ 0: 'Zoë' }], text: 'Name\nZoë\n' }));
        await flushPromises();

        expect(wrapper.findComponent(Table).exists()).toBe(false);
        expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
        expect(wrapper.find('[role="tabpanel"]').exists()).toBe(false);
        expect(readText(wrapper)).toBe('Name\nZoë\n');
    });

    it('shows the text alone for an item that is not a table, with the table tab disabled', async () => {
        const { wrapper } = mountDialog('auto', () => Promise.resolve({ columnLabels: [], replacementCharacterCount: 0, rows: [], text: '# Title\n' }));
        await flushPromises();

        expect(findTab(wrapper, 'Table').attributes('disabled')).toBeDefined();
        expect(findTab(wrapper, 'Text').attributes('aria-selected')).toBe('true');
        expect(wrapper.findComponent(Table).exists()).toBe(false);
        expect(readText(wrapper)).toBe('# Title\n');
    });

    it('shows the text or the table, one at a time, and opens on the text', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();
        expect(findTab(wrapper, 'Text').attributes('aria-selected')).toBe('true');
        expect(wrapper.findComponent(TextViewer).exists()).toBe(true);
        expect(wrapper.findComponent(Table).exists()).toBe(false);

        await findTab(wrapper, 'Table').trigger('click');

        expect(findTab(wrapper, 'Table').attributes('aria-selected')).toBe('true');
        expect(wrapper.get('[role="tabpanel"]').attributes('aria-labelledby')).toBe(findTab(wrapper, 'Table').attributes('id'));
        expect(wrapper.findComponent(Table).exists()).toBe(true);
        expect(wrapper.findComponent(TextViewer).exists()).toBe(false);
    });

    it('moves between the tabs with the arrow keys, Home and End, and takes focus along', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();

        await findTab(wrapper, 'Text').trigger('keydown', { key: 'ArrowLeft' });
        expect(findTab(wrapper, 'Table').attributes('aria-selected')).toBe('true');
        expect(document.activeElement).toBe(findTab(wrapper, 'Table').element);

        await findTab(wrapper, 'Table').trigger('keydown', { key: 'End' });
        expect(findTab(wrapper, 'Text').attributes('aria-selected')).toBe('true');
        expect(findTab(wrapper, 'Text').attributes('tabindex')).toBe('0');
        expect(findTab(wrapper, 'Table').attributes('tabindex')).toBe('-1');
    });

    // The table comes back by itself once an encoding that reads as a table is selected again.
    it('falls back to the text while the selected encoding gives no table', async () => {
        const { wrapper } = mountDialog('auto', (optionId) => (optionId === 'windows-1252' ? Promise.reject(new Error('No decoder.')) : Promise.resolve(PREVIEWS[optionId])));
        await flushPromises();
        await findTab(wrapper, 'Table').trigger('click');

        await selectOption(wrapper, 'windows-1252');
        expect(wrapper.findComponent(Table).exists()).toBe(false);
        expect(findTab(wrapper, 'Table').attributes('disabled')).toBeDefined();

        await selectOption(wrapper, 'windows-1251');
        expect(wrapper.findComponent(Table).exists()).toBe(true);
    });

    it('names its tabs for screen readers', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();

        expect(wrapper.get('[role="tablist"]').attributes('aria-label')).toBe('View the preview as');
    });

    it('keeps the last text on show while the next encoding is read', async () => {
        const heldRead = holdRead();
        const { wrapper } = mountDialog('auto', (optionId) => (optionId === 'auto' ? Promise.resolve(PREVIEWS.auto) : heldRead.promise));
        await flushPromises();

        await selectOption(wrapper, 'windows-1252');
        expect(readText(wrapper)).toBe('Имя\n');

        heldRead.finish(PREVIEWS['windows-1252']);
        await flushPromises();
        expect(readText(wrapper)).toBe('Èìÿ\n');
    });

    it('ignores a slow read that finishes after a later one', async () => {
        const slowRead = holdRead();
        const { wrapper } = mountDialog('auto', (optionId) => (optionId === 'windows-1252' ? slowRead.promise : Promise.resolve(PREVIEWS[optionId])));
        await flushPromises();

        await selectOption(wrapper, 'windows-1252');
        await selectOption(wrapper, 'windows-1251');
        slowRead.finish(PREVIEWS['windows-1252']);
        await flushPromises();

        expect(readText(wrapper)).toBe('Имя�\n');
    });

    it('says when an encoding could not be read, clears the text and will not use it', async () => {
        const { wrapper } = mountDialog('auto', (optionId) => (optionId === 'windows-1252' ? Promise.reject(new Error('No decoder.')) : Promise.resolve(PREVIEWS[optionId])));
        await flushPromises();

        await selectOption(wrapper, 'windows-1252');

        expect(readStatus(wrapper)).toBe('windows-1252 The text could not be read with this encoding.');
        expect(readText(wrapper)).toBeUndefined();
        expect(findButton(wrapper, 'Use encoding').attributes('disabled')).toBeDefined();

        findOption(wrapper, 'windows-1252').element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));
        expect(wrapper.emitted('choose')).toBeUndefined();

        await selectOption(wrapper, 'windows-1251');
        expect(findButton(wrapper, 'Use encoding').attributes('disabled')).toBeUndefined();
    });

    it('shows a sample of the text under each encoding asked to show one, read once each', async () => {
        const { readPreview, wrapper } = mountDialog('auto', undefined, ['windows-1251', 'windows-1252']);
        await flushPromises();

        expect(readSample(wrapper, 'windows-1251')).toBe(`Имя${REPLACEMENT_CHARACTER}`);
        expect(readSample(wrapper, 'windows-1252')).toBe('Èìÿ');
        expect(readSample(wrapper, 'Auto')).toBeUndefined();

        await selectOption(wrapper, 'windows-1252'); // Already read for its sample, so it is not read again.
        expect(readPreview.mock.calls.map(([optionId]) => optionId)).toEqual(['auto', 'windows-1251', 'windows-1252']);
        expect(readText(wrapper)).toBe('Èìÿ\n');
    });

    it('takes the sample from around the first character that is not ASCII, on its own line and cut to fit', async () => {
        const text = `id,name\n1,plain\n2,abcdefghij Zoë ${'x'.repeat(60)}\n3,Ünal\n`;
        const { wrapper } = mountDialog('auto', () => Promise.resolve({ columnLabels: [], replacementCharacterCount: 0, rows: [], text }), ['windows-1252']);
        await flushPromises();

        const sample = readSample(wrapper, 'windows-1252');

        expect(sample?.startsWith('hij Zoë x')).toBe(true); // The six characters before the 'ë' lead in.
        expect(sample).toHaveLength(40);
        expect(sample).not.toContain('\n');
    });

    it('shows no sample for text that is all ASCII, or for an encoding that could not be read', async () => {
        const { wrapper } = mountDialog(
            'auto',
            (optionId) =>
                optionId === 'windows-1252'
                    ? Promise.reject(new Error('No decoder.'))
                    : Promise.resolve({ columnLabels: [], replacementCharacterCount: 0, rows: [], text: 'a,b\n' }),
            ['windows-1251', 'windows-1252']
        );
        await flushPromises();

        expect(readSample(wrapper, 'windows-1251')).toBeUndefined();
        expect(readSample(wrapper, 'windows-1252')).toBeUndefined();
    });

    it('keeps a sample out of what a screen reader hears as the option', async () => {
        const { wrapper } = mountDialog('auto', undefined, ['windows-1252']);
        await flushPromises();

        expect(findOption(wrapper, 'windows-1252').find('[aria-hidden="true"]').text()).toBe('Èìÿ');
    });

    it('shows an encoding’s tag beside its name, such as the tool that reads it', async () => {
        const options = OPTIONS.map((option) => (option.id === 'windows-1251' ? { ...option, tag: 'iconv' } : option));
        const wrapper = mount(EncodingDialog, {
            attachTo: document.body,
            global: { stubs: { Table: true } },
            props: { initialOptionId: 'auto', options, readPreview: (optionId: string) => Promise.resolve(PREVIEWS[optionId]) }
        });
        await flushPromises();

        expect(findOption(wrapper, 'windows-1251').find('span > span + span').text()).toBe('iconv');
        expect(findOption(wrapper, 'windows-1252').find('span > span + span').exists()).toBe(false);
    });

    it('hands back the selected encoding on "Use encoding", and on Enter in the list', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();
        await selectOption(wrapper, 'windows-1251');

        await findButton(wrapper, 'Use encoding').trigger('click');
        findOption(wrapper, 'windows-1251').element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));

        expect(wrapper.emitted('choose')).toEqual([['windows-1251'], ['windows-1251']]);
    });

    // Using the encoding the item is already read with would change nothing.
    it('uses an encoding only once the selection has changed, by the button or by Enter in the list', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();

        expect(findButton(wrapper, 'Use encoding').attributes('disabled')).toBeDefined();
        expect(findButton(wrapper, 'Use encoding').attributes('title')).toBe('Select another encoding to use it.');
        findOption(wrapper, 'Auto').element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter' }));
        expect(wrapper.emitted('choose')).toBeUndefined();

        await selectOption(wrapper, 'windows-1251');
        expect(findButton(wrapper, 'Use encoding').attributes('disabled')).toBeUndefined();

        await selectOption(wrapper, 'Auto');
        expect(findButton(wrapper, 'Use encoding').attributes('disabled')).toBeDefined();
    });

    it('closes without choosing on Cancel and on the ✕', async () => {
        const { wrapper } = mountDialog('auto');
        await flushPromises();
        await selectOption(wrapper, 'windows-1251');

        await findButton(wrapper, 'Cancel').trigger('click');
        await wrapper.get('[data-region="CloseButton"]').trigger('click');

        expect(wrapper.emitted('close')).toHaveLength(2);
        expect(wrapper.emitted('choose')).toBeUndefined();
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountDialog(
    initialOptionId: string,
    read: (optionId: string) => Promise<EncodingPreview> = (optionId) => Promise.resolve(PREVIEWS[optionId]),
    sampledOptionIds: string[] = []
): { readPreview: ReturnType<typeof vi.fn<(optionId: string) => Promise<EncodingPreview>>>; wrapper: VueWrapper } {
    const readPreview = vi.fn(read);
    const wrapper = mount(EncodingDialog, {
        attachTo: document.body,
        global: { stubs: { Table: true } },
        props: { initialOptionId, options: OPTIONS, readPreview, sampledOptionIds }
    }); // The table has its own tests, so only what it is handed is read.
    return { readPreview, wrapper };
}

function holdRead(): HeldRead {
    const { promise, resolve } = Promise.withResolvers<EncodingPreview>();
    return { finish: resolve, promise };
}

function findOption(wrapper: VueWrapper, label: string): DOMWrapper<Element> {
    const option = wrapper.findAll('[role="option"]').find((candidate) => candidate.find('span > span').text() === label); // The label alone, without a mark beside it or a sample under it.
    if (!option) throw new Error(`No '${label}' option.`);
    return option;
}

// The sample under an option's label. Undefined when it shows none.
function readSample(wrapper: VueWrapper, label: string): string | undefined {
    const sample = findOption(wrapper, label).find('bdi');
    return sample.exists() ? sample.text() : undefined;
}

function findButton(wrapper: VueWrapper, label: string): DOMWrapper<Element> {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === label);
    if (!button) throw new Error(`No '${label}' button.`);
    return button;
}

async function selectOption(wrapper: VueWrapper, label: string): Promise<void> {
    await findOption(wrapper, label).trigger('click');
    await flushPromises();
}

// The text handed to the viewer, which has its own tests.
function findTab(wrapper: VueWrapper, label: string): DOMWrapper<Element> {
    const tab = wrapper.findAll('[role="tab"]').find((candidate) => candidate.attributes('aria-label') === label); // Icon buttons, named by their label.
    if (!tab) throw new Error(`No '${label}' tab.`);
    return tab;
}

function readText(wrapper: VueWrapper): string | undefined {
    return wrapper.findComponent(TextViewer).props('text');
}

function readTableLabels(wrapper: VueWrapper): unknown[] {
    return readTableProperties(wrapper).columnDefinitions.map(({ header }) => header);
}

async function readTableRows(wrapper: VueWrapper): Promise<unknown[]> {
    const { dataSource } = readTableProperties(wrapper);
    const { rows } = await dataSource.getRows(0, dataSource.rowCount);
    return rows;
}

// Found by name, because the table is a generic component, whose props the test utilities cannot type.
function readTableProperties(wrapper: VueWrapper): TableProperties {
    return wrapper.findComponent({ name: 'Table' }).props() as TableProperties;
}

// The line above the text: the encoding, then how cleanly it read.
function readStatus(wrapper: VueWrapper): string {
    return wrapper.find('[aria-live="polite"]').text().replaceAll(/\s+/gu, ' ');
}
