// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';

// ── DPUse Framework
import { constructNodeError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { raiseAppFailure } from '@/state/errors';
import RenameNodeDialog from '@/features/studio/dataViews/selectItem/RenameNodeDialog.vue';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/state/errors', () => ({ raiseAppFailure: vi.fn() }));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const mountedWrappers: VueWrapper[] = [];

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('RenameNodeDialog', () => {
    beforeEach(() => {
        vi.mocked(raiseAppFailure).mockClear();
    });

    afterEach(() => {
        for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount();
    });

    it("opens on the current name, with a file's name selected apart from its extension", () => {
        const { wrapper } = mountDialog('people.csv', false);
        const input = wrapper.find('input').element as HTMLInputElement; // 'find' types the element as a plain 'Element'.

        expect(wrapper.text()).toContain('Rename File');
        expect(input.value).toBe('people.csv');
        expect(document.activeElement).toBe(input);
        expect([input.selectionStart, input.selectionEnd]).toEqual([0, 6]);
    });

    it("selects a folder's whole name, because a dot in it does not start an extension", () => {
        const { wrapper } = mountDialog('v1.2', true);
        const input = wrapper.find('input').element as HTMLInputElement; // 'find' types the element as a plain 'Element'.

        expect(wrapper.text()).toContain('Rename Folder');
        expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4]);
    });

    it('renames to the name given and says it is done', async () => {
        const { rename, wrapper } = mountDialog('people.csv', false);

        await wrapper.find('input').setValue(' staff.csv ');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(rename).toHaveBeenCalledExactlyOnceWith('staff.csv');
        expect(wrapper.emitted('rename')).toHaveLength(1);
    });

    it('closes without renaming when the name is unchanged', async () => {
        const { rename, wrapper } = mountDialog('people.csv', false);

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(rename).not.toHaveBeenCalled();
        expect(wrapper.emitted('close')).toHaveLength(1);
    });

    it('says when the name is taken, and stays open', async () => {
        const { wrapper } = mountDialog('people.csv', false, () => Promise.reject(constructNodeError('nameTaken', 'Taken.', 'test')));

        await wrapper.find('input').setValue('orders.csv');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(wrapper.text()).toContain('Something named “orders.csv” is already here.');
        expect(wrapper.emitted('rename')).toBeUndefined();
    });

    it('refuses a name that is not one part of a path, without renaming', async () => {
        const { rename, wrapper } = mountDialog('people.csv', false);

        await wrapper.find('input').setValue('..');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(rename).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter a name without / or \\, other than . or ..');
    });

    it('raises any other failure', async () => {
        const { wrapper } = mountDialog('people.csv', false, () => Promise.reject(new Error('Disk full.')));

        await wrapper.find('input').setValue('staff.csv');
        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(raiseAppFailure).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'Failed to rename.' }));
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function mountDialog(
    currentName: string,
    isFolder: boolean,
    renameNode: (name: string) => Promise<void> = (): Promise<void> => Promise.resolve()
): { rename: ReturnType<typeof vi.fn<(name: string) => Promise<void>>>; wrapper: VueWrapper } {
    const rename = vi.fn(renameNode);
    const wrapper = mount(RenameNodeDialog, { attachTo: document.body, props: { currentName, isFolder, rename } });
    mountedWrappers.push(wrapper);
    return { rename, wrapper };
}
