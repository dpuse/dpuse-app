// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import { addLocalFolder, constructNodeError, findLocalFolder, type LocalFolder, pickLocalFolder, requestLocalFolderAccess } from '@dpuse/dpuse-shared';

// ── Local Framework
import { addPickedLocalFolder, findAccessNeededFolderName, requestLocalFolderAccessByName } from '@/features/studio/dataViews/selectItem/_localFolders';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The folder list and the browser's picker and prompt have their own tests in dpuse-shared, so here they only record what
// the app hands them.
vi.mock('@dpuse/dpuse-shared', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    addLocalFolder: vi.fn(),
    findLocalFolder: vi.fn(),
    pickLocalFolder: vi.fn(),
    requestLocalFolderAccess: vi.fn()
}));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const HANDLE = { kind: 'directory', name: 'sales' } as unknown as FileSystemDirectoryHandle;

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('local folders', () => {
    afterEach(() => {
        vi.resetAllMocks();
    });

    describe('findAccessNeededFolderName', () => {
        it('names the folder a path starts in when the browser must ask about it again', () => {
            const error = constructNodeError('accessNeeded', "Allow DPUse to read 'sales' again.", 'test');

            expect(findAccessNeededFolderName(error, '/sales/2026')).toBe('sales');
        });

        it('finds nothing for any other failure', () => {
            expect(findAccessNeededFolderName(new Error('Failed.'), '/sales')).toBeUndefined();
            expect(findAccessNeededFolderName(constructNodeError('nameTaken', 'Taken.', 'test'), '/sales')).toBeUndefined();
        });
    });

    describe('addPickedLocalFolder', () => {
        it('adds the folder the user picks and returns the name it is listed under', async () => {
            vi.mocked(pickLocalFolder).mockResolvedValue(HANDLE);
            vi.mocked(addLocalFolder).mockResolvedValue('sales (2)');

            await expect(addPickedLocalFolder()).resolves.toBe('sales (2)');
            expect(addLocalFolder).toHaveBeenCalledWith(HANDLE);
        });

        it('adds nothing when the user closes the picker', async () => {
            vi.mocked(pickLocalFolder).mockRejectedValue(new DOMException('The user aborted a request.', 'AbortError'));

            await expect(addPickedLocalFolder()).resolves.toBeUndefined();
            expect(addLocalFolder).not.toHaveBeenCalled();
        });

        it('passes on any other failure', async () => {
            vi.mocked(pickLocalFolder).mockRejectedValue(new DOMException('The folder is blocked.', 'SecurityError'));

            await expect(addPickedLocalFolder()).rejects.toThrow('The folder is blocked.');
        });
    });

    describe('requestLocalFolderAccessByName', () => {
        it("asks the browser for the folder's access and returns its answer", async () => {
            vi.mocked(findLocalFolder).mockResolvedValue({ handle: HANDLE, name: 'sales' } satisfies LocalFolder);
            vi.mocked(requestLocalFolderAccess).mockResolvedValue('denied');

            await expect(requestLocalFolderAccessByName('sales')).resolves.toBe('denied');
            expect(findLocalFolder).toHaveBeenCalledWith('sales');
            expect(requestLocalFolderAccess).toHaveBeenCalledWith(HANDLE);
        });

        it('counts a folder no longer in the list as granted, without asking', async () => {
            vi.mocked(findLocalFolder).mockResolvedValue(undefined);

            await expect(requestLocalFolderAccessByName('sales')).resolves.toBe('granted');
            expect(requestLocalFolderAccess).not.toHaveBeenCalled();
        });
    });
});
