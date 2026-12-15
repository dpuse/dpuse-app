// Folders on the user's computer that the Local Files connector reads. The browser can forget the user's permission to
// read one, e.g. once the tab is closed. The app asks for it again, because the connector runs in the engine's worker,
// where the browser cannot ask the user.

// ── DPUse Framework
import { addLocalFolder, findLocalFolder, findNodeErrorId, type LocalFolderAccess, pickLocalFolder, requestLocalFolderAccess } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const LOCAL_FILES_CONNECTOR_ID = 'dpuse-connector-local-files';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The name of the folder the browser must ask about again before the path can be read, or undefined for any other
// failure. A path starts with the folder's name, e.g. '/sales/2026.csv'.
export function findAccessNeededFolderName(error: unknown, path: string): string | undefined {
    return findNodeErrorId(error) === 'accessNeeded' ? (path.split('/').find((part) => part !== '') ?? '') : undefined;
}

// Opens the browser's folder picker, which only opens straight after a click, and adds the folder chosen. Returns the
// name it is listed under, or undefined when the user closes the picker without choosing.
export async function addPickedLocalFolder(): Promise<string | undefined> {
    try {
        return await addLocalFolder(await pickLocalFolder());
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return undefined;
        throw error;
    }
}

// Asks the browser, which asks the user, so it must run straight after a click. A folder no longer in the list needs
// nothing, so it counts as granted and the list is read again without it.
export async function requestLocalFolderAccessByName(name: string): Promise<LocalFolderAccess> {
    const localFolder = await findLocalFolder(name);
    return localFolder == null ? 'granted' : requestLocalFolderAccess(localFolder.handle);
}
