// ── DPUse Framework
import { findNodeErrorId } from '@dpuse/dpuse-shared';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Told to the model as a tool's result when the browser must ask the user again before a Local Files folder can be read,
// so it can tell the user. The browser asks only after a click, which the chat cannot give, so the user allows access in
// Data Views. Undefined for any other failure. A Local Files path starts with the folder's name.
export function findAccessNeededError(error: unknown, path: string): string | undefined {
    if (findNodeErrorId(error) !== 'accessNeeded') return undefined;
    const folderName = path.split('/').find((part) => part !== '') ?? '';
    return `The browser needs the user's permission to read the folder '${folderName}' again. The user can allow it in Data Views: open the folder in a data view on this connection, then select Allow access.`;
}
