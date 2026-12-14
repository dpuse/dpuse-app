// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── DPUse Framework
import { constructNodeError } from '@dpuse/dpuse-shared';

// ── Local Framework
import AddFilesDialog from '@/features/studio/dataViews/selectItem/AddFilesDialog.vue';
import { raiseAppFailure } from '@/state/errors';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type WriteFile = (file: File, canReplace: boolean, requestId: string, onProgress: (byteCount: number) => void) => Promise<void>;

// A write the test finishes when it chooses, with the progress callback the dialog handed it.
interface HeldWrite {
    finish: () => void;
    onProgress: (byteCount: number) => void;
    requestId: string;
}

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The browser's file chooser cannot be driven in tests, so the dialog's chooser hands over the files a test gives it, as
// an array, which the dialog reads as it reads a 'FileList'.
vi.mock('@vueuse/core', async (importOriginal) => ({
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Vitest's documented pattern for typing 'importOriginal'.
    ...(await importOriginal<typeof import('@vueuse/core')>()),
    useFileDialog: (): { onChange: (handler: (files: File[] | null) => void) => void; open: () => void } => ({
        onChange: (handler: (files: File[] | null) => void): void => {
            fileChooser.handler = handler;
        },
        open: (): void => {
            fileChooser.openCount++;
        }
    })
}));
vi.mock('@/state/errors', () => ({ raiseAppFailure: vi.fn() }));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const fileChooser: { handler: ((files: File[] | null) => void) | undefined; openCount: number } = { handler: undefined, openCount: 0 };
const mountedWrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('AddFilesDialog', () => {
    beforeEach(() => {
        fileChooser.handler = undefined;
        fileChooser.openCount = 0;
        vi.mocked(raiseAppFailure).mockClear();
    });

    afterEach(() => {
        for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount();
    });

    it('says which folder the files go into', () => {
        const { wrapper } = mountDialog();

        expect(wrapper.text()).toContain('Files you add go into sales.');
    });

    it('writes each chosen file in turn, then shows it added and says the folder changed', async () => {
        const { wrapper, writeFile } = mountDialog();
        await findButton(wrapper, 'Choose files').trigger('click');
        expect(fileChooser.openCount).toBe(1);

        chooseFiles([new File(['a'], 'one.csv'), new File(['b'], 'two.csv')]);
        await flushPromises();

        expect(writeFile.mock.calls.map(([file, canReplace]) => [file.name, canReplace])).toEqual([
            ['one.csv', false],
            ['two.csv', false]
        ]);
        expect(readStatuses(wrapper)).toEqual([
            ['one.csv', 'Added'],
            ['two.csv', 'Added']
        ]);
        expect(wrapper.emitted('change')).toHaveLength(2);
    });

    it('shows how much of a file is written while it is written', async () => {
        const heldWrites: HeldWrite[] = [];
        const { wrapper } = mountDialog({ writeFile: holdWrites(heldWrites) });

        chooseFiles([new File(['0123456789'], 'big.csv'), new File(['a'], 'next.csv')]);
        await flushPromises();
        heldWrites[0]?.onProgress(5);
        await flushPromises();

        expect(readStatuses(wrapper)).toEqual([
            ['big.csv', 'Adding… 50%'],
            ['next.csv', 'Waiting']
        ]);
        expect(wrapper.find('[role="progressbar"]').attributes()).toMatchObject({ 'aria-label': 'big.csv', 'aria-valuenow': '50' });
    });

    it('asks before replacing a file of the same name, and writes it again over that file once the user agrees', async () => {
        const writeFile = vi.fn<WriteFile>((_file, canReplace) => (canReplace ? Promise.resolve() : Promise.reject(constructNodeError('nameTaken', 'Taken.', 'test'))));
        const { wrapper } = mountDialog({ writeFile });

        chooseFiles([new File(['a'], 'people.csv')]);
        await flushPromises();
        const question = findQuestion();
        expect(question.textContent).toContain('“people.csv” is already in sales.');

        await clickQuestionButton(question, 'Replace');

        expect(writeFile.mock.calls.map(([, canReplace]) => canReplace)).toEqual([false, true]);
        expect(readStatuses(wrapper)).toEqual([['people.csv', 'Added']]);
    });

    it('skips a file of the same name when the user says so, and goes on to the next', async () => {
        const writeFile = vi.fn<WriteFile>((file) => (file.name === 'people.csv' ? Promise.reject(constructNodeError('nameTaken', 'Taken.', 'test')) : Promise.resolve()));
        const { wrapper } = mountDialog({ writeFile });

        chooseFiles([new File(['a'], 'people.csv'), new File(['b'], 'places.csv')]);
        await flushPromises();
        await clickQuestionButton(findQuestion(), 'Skip');

        expect(readStatuses(wrapper)).toEqual([
            ['people.csv', 'Skipped'],
            ['places.csv', 'Added']
        ]);
    });

    it('shows a file that could not be written and raises the failure', async () => {
        const { wrapper } = mountDialog({ writeFile: vi.fn<WriteFile>(() => Promise.reject(new Error('Disk full.'))) });

        chooseFiles([new File(['a'], 'people.csv')]);
        await flushPromises();

        expect(readStatuses(wrapper)).toEqual([['people.csv', "Couldn't add"]]);
        expect(raiseAppFailure).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'Failed to add the file.' }));
    });

    it('stops the file being written when the dialog closes, and writes no more', async () => {
        const heldWrites: HeldWrite[] = [];
        const writeFile = holdWrites(heldWrites);
        const { abortWrite, wrapper } = mountDialog({ writeFile });
        chooseFiles([new File(['a'], 'one.csv'), new File(['b'], 'two.csv')]);
        await flushPromises();

        wrapper.unmount();
        heldWrites[0]?.finish();
        await flushPromises();

        expect(abortWrite).toHaveBeenCalledExactlyOnceWith(heldWrites[0]?.requestId);
        expect(writeFile).toHaveBeenCalledOnce();
    });

    describe('new folder', () => {
        it('creates a folder with the name given and says the folder changed', async () => {
            const { createFolder, wrapper } = mountDialog();

            await openFolderForm(wrapper, ' archive ');
            await wrapper.find('form').trigger('submit');
            await flushPromises();

            expect(createFolder).toHaveBeenCalledExactlyOnceWith('archive');
            expect(wrapper.emitted('change')).toHaveLength(1);
            expect(wrapper.find('form').exists()).toBe(false);
        });

        it('says when the name is taken, and keeps the form open', async () => {
            const { wrapper } = mountDialog({ createFolder: vi.fn(() => Promise.reject(constructNodeError('nameTaken', 'Taken.', 'test'))) });

            await openFolderForm(wrapper, 'archive');
            await wrapper.find('form').trigger('submit');
            await flushPromises();

            expect(wrapper.find('form').text()).toContain('Something named “archive” is already here.');
        });

        it('refuses a name that is not one part of a path, without creating anything', async () => {
            const { createFolder, wrapper } = mountDialog();

            await openFolderForm(wrapper, 'a/b');
            await wrapper.find('form').trigger('submit');
            await flushPromises();

            expect(createFolder).not.toHaveBeenCalled();
            expect(wrapper.find('form').text()).toContain('Enter a name without / or \\, other than . or ..');
        });

        it('is not offered when the connector cannot create folders', () => {
            const { wrapper } = mountDialog({ canCreateFolder: false });

            expect(wrapper.findAll('button').some((button) => button.text() === 'New folder')).toBe(false);
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountDialog(
    overrides: { canCreateFolder?: boolean; createFolder?: (name: string) => Promise<void>; writeFile?: WriteFile } = {}
): { abortWrite: ReturnType<typeof vi.fn>; createFolder: ReturnType<typeof vi.fn>; wrapper: VueWrapper; writeFile: ReturnType<typeof vi.fn<WriteFile>> } {
    const abortWrite = vi.fn(() => Promise.resolve());
    const createFolder = vi.fn(overrides.createFolder ?? ((): Promise<void> => Promise.resolve()));
    const writeFile = vi.fn<WriteFile>(overrides.writeFile ?? ((): Promise<void> => Promise.resolve()));
    const wrapper = mount(AddFilesDialog, {
        attachTo: document.body,
        props: { abortWrite, canCreateFolder: overrides.canCreateFolder ?? true, createFolder, folderLabel: 'sales', writeFile }
    });
    mountedWrappers.push(wrapper);
    return { abortWrite, createFolder, wrapper, writeFile };
}

// Each write waits for the test to finish it, so the dialog can be seen part-way.
function holdWrites(heldWrites: HeldWrite[]): ReturnType<typeof vi.fn<WriteFile>> {
    return vi.fn<WriteFile>(
        (_file, _canReplace, requestId, onProgress) =>
            new Promise<void>((resolve) => {
                heldWrites.push({ finish: resolve, onProgress, requestId });
            })
    );
}

function chooseFiles(files: File[]): void {
    fileChooser.handler?.(files);
}

function findButton(wrapper: VueWrapper, label: string): DOMWrapper<Element> {
    const button = wrapper.findAll('button').find((candidate) => candidate.text() === label);
    if (!button) throw new Error(`No '${label}' button.`);
    return button;
}

async function openFolderForm(wrapper: VueWrapper, name: string): Promise<void> {
    await findButton(wrapper, 'New folder').trigger('click');
    await flushPromises();
    await wrapper.find('form input').setValue(name);
}

// Each file's name and the state it shows, in the order they were added.
function readStatuses(wrapper: VueWrapper): string[][] {
    return wrapper.findAll('li').map((item) => item.findAll('span').map((span) => span.text()));
}

// The question the dialog asks, which is rendered beside it rather than inside it.
function findQuestion(): HTMLDialogElement {
    const question = document.querySelector<HTMLDialogElement>('dialog[role="alertdialog"][open]');
    if (!question) throw new Error('No question is open.');
    return question;
}

async function clickQuestionButton(question: HTMLDialogElement, label: string): Promise<void> {
    const button = [...question.querySelectorAll('button')].find((candidate) => candidate.textContent.trim() === label);
    if (!button) throw new Error(`No '${label}' button.`);
    button.click();
    await flushPromises();
}
