// Changes to the files of a connection whose connector can write them, such as Browser Files. The connector's
// 'config.json' lists the actions it has, so each control shows only where its action is listed.

// ── DPUse Framework
import type { ConnectionConfig, ConnectionNodeConfig, ConnectorActionName, CreateFolderOptions } from '@dpuse/dpuse-shared';
import type { DropFolderOptions, DropObjectOptions, EngineWriteObjectContentOptions, LocalisedConfig } from '@dpuse/dpuse-shared';
import type { RenameNodeOptions, RenameNodeResult } from '@dpuse/dpuse-shared';

// ── Local Framework
import { constructItemPath } from '@/features/studio/dataViews/_state/dataViewSummary';
import { establishEngineWorker } from '@/services/engine';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type ConnectionLocalisedConfig = LocalisedConfig<ConnectionConfig>;

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function connectorHasAction(connection: ConnectionLocalisedConfig | undefined, actionName: ConnectorActionName): boolean {
    return connection?.connectorConfig.actionNames.includes(actionName) === true;
}

// A name is one part of a path, so it cannot hold a slash or be '.' or '..', which name folders in a path.
export function isValidNodeName(name: string): boolean {
    return name !== '' && name !== '.' && name !== '..' && !/[/\\]/u.test(name);
}

// A folder's path ends in its name. A file's 'name' leaves out its extension, so its path is built as the data view's is.
export function constructNodePath(connectionNodeConfig: ConnectionNodeConfig): string {
    return connectionNodeConfig.typeId === 'folder' ? `${connectionNodeConfig.folderPath}/${connectionNodeConfig.name}` : constructItemPath(connectionNodeConfig);
}

// The file is handed to the engine's worker without its bytes being copied. 'onProgress' is called with the bytes written
// so far. Named by 'requestId', so 'abortConnectionRequest' stops this write alone.
export async function writeConnectionFile(
    connection: ConnectionLocalisedConfig,
    path: string,
    file: Blob,
    canReplace: boolean,
    requestId: string,
    onProgress: (byteCount: number) => void
): Promise<void> {
    const options: EngineWriteObjectContentOptions = { canReplace, content: file, path, requestId };
    const { processRequest } = await establishEngineWorker();
    await processRequest('writeObjectContent', connection, options, (callbackData) => {
        if (callbackData.typeId === 'progress') onProgress(Number(callbackData.properties.byteCount));
    });
}

export async function abortConnectionRequest(connection: ConnectionLocalisedConfig, requestId: string): Promise<void> {
    const { processRequest } = await establishEngineWorker();
    await processRequest('abort', connection, { requestId });
}

export async function createConnectionFolder(connection: ConnectionLocalisedConfig, path: string): Promise<void> {
    const options: CreateFolderOptions = { path };
    const { processRequest } = await establishEngineWorker();
    await processRequest('createFolder', connection, options);
}

// Returns the node's new path.
export async function renameConnectionNode(connection: ConnectionLocalisedConfig, connectionNodeConfig: ConnectionNodeConfig, name: string): Promise<string> {
    const options: RenameNodeOptions = { name, path: constructNodePath(connectionNodeConfig) };
    const { processRequest } = await establishEngineWorker();
    const result = (await processRequest('renameNode', connection, options)) as RenameNodeResult;
    return result.path;
}

// A folder goes with everything in it.
export async function dropConnectionNode(connection: ConnectionLocalisedConfig, connectionNodeConfig: ConnectionNodeConfig): Promise<void> {
    const options: DropFolderOptions | DropObjectOptions = { path: constructNodePath(connectionNodeConfig) };
    const { processRequest } = await establishEngineWorker();
    await processRequest(connectionNodeConfig.typeId === 'folder' ? 'dropFolder' : 'dropObject', connection, options);
}
