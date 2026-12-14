// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import type { ConnectionConfig, ConnectionNodeConfig, ConnectorActionName, EngineCallbackData, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { abortConnectionRequest, connectorHasAction, constructNodePath, createConnectionFolder } from '@/features/studio/dataViews/selectItem/_fileActions';
import { dropConnectionNode, isValidNodeName, renameConnectionNode, writeConnectionFile } from '@/features/studio/dataViews/selectItem/_fileActions';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/services/engine', () => ({ establishEngineWorker: vi.fn(() => Promise.resolve({ processRequest: processRequestSpy })) }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONNECTION = buildConnection(['createFolder', 'dropFolder', 'dropObject', 'listNodes', 'renameNode', 'writeObjectContent']);
const FILE_NODE = buildNode({ extension: 'csv', folderPath: '/sales', label: '2026.csv', name: '2026', typeId: 'object' });
const FOLDER_NODE = buildNode({ extension: undefined, folderPath: '/sales', label: 'archive', name: 'archive', typeId: 'folder' });

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const processRequestSpy = vi.fn<(id: string, config: unknown, options: unknown, callback?: (callbackData: EngineCallbackData) => void) => Promise<unknown>>();

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('file actions', () => {
    beforeEach(() => {
        processRequestSpy.mockReset();
        processRequestSpy.mockResolvedValue(undefined);
    });

    describe('connectorHasAction', () => {
        it("says whether the connection's connector lists the action", () => {
            expect(connectorHasAction(CONNECTION, 'writeObjectContent')).toBe(true);
            expect(connectorHasAction(buildConnection(['listNodes']), 'writeObjectContent')).toBe(false);
            expect(connectorHasAction(undefined, 'writeObjectContent')).toBe(false);
        });
    });

    describe('isValidNodeName', () => {
        it.each(['people.csv', 'Sales 2026', '.hidden'])("accepts '%s'", (name) => {
            expect(isValidNodeName(name)).toBe(true);
        });

        it.each(['', '.', '..', 'a/b', String.raw`a\b`])("rejects '%s', which is not one part of a path", (name) => {
            expect(isValidNodeName(name)).toBe(false);
        });
    });

    describe('constructNodePath', () => {
        it("adds a file's extension to its name, and takes a folder's name as it is", () => {
            expect(constructNodePath(FILE_NODE)).toBe('/sales/2026.csv');
            expect(constructNodePath(FOLDER_NODE)).toBe('/sales/archive');
        });
    });

    describe('writeConnectionFile', () => {
        it('hands the engine the file, its path and its request id, and passes on the bytes written', async () => {
            const file = new File(['a,b\n'], 'people.csv');
            const onProgress = vi.fn<(byteCount: number) => void>();
            processRequestSpy.mockImplementation((_id, _config, _options, callback) => {
                callback?.({ properties: { recordCount: 1 }, typeId: 'other' });
                callback?.({ properties: { byteCount: 4 }, typeId: 'progress' });
                return Promise.resolve();
            });

            await writeConnectionFile(CONNECTION, '/people.csv', file, false, 'request-1', onProgress);

            expect(processRequestSpy).toHaveBeenCalledWith('writeObjectContent', CONNECTION, { canReplace: false, content: file, path: '/people.csv', requestId: 'request-1' }, expect.any(Function));
            expect(onProgress).toHaveBeenCalledExactlyOnceWith(4);
        });

        it('passes on a failure', async () => {
            processRequestSpy.mockRejectedValue(new Error('Disk full.'));

            await expect(writeConnectionFile(CONNECTION, '/people.csv', new File([], 'people.csv'), true, 'request-1', vi.fn())).rejects.toThrow('Disk full.');
        });
    });

    describe('abortConnectionRequest', () => {
        it('stops the request with the id given', async () => {
            await abortConnectionRequest(CONNECTION, 'request-1');

            expect(processRequestSpy).toHaveBeenCalledWith('abort', CONNECTION, { requestId: 'request-1' });
        });
    });

    describe('createConnectionFolder', () => {
        it('creates the folder at the path given', async () => {
            await createConnectionFolder(CONNECTION, '/sales/2027');

            expect(processRequestSpy).toHaveBeenCalledWith('createFolder', CONNECTION, { path: '/sales/2027' });
        });
    });

    describe('renameConnectionNode', () => {
        it("renames the node at its path and returns the connector's new path", async () => {
            processRequestSpy.mockResolvedValue({ path: '/sales/2025.csv' });

            expect(await renameConnectionNode(CONNECTION, FILE_NODE, '2025.csv')).toBe('/sales/2025.csv');
            expect(processRequestSpy).toHaveBeenCalledWith('renameNode', CONNECTION, { name: '2025.csv', path: '/sales/2026.csv' });
        });
    });

    describe('dropConnectionNode', () => {
        it('drops a file as an object and a folder as a folder', async () => {
            await dropConnectionNode(CONNECTION, FILE_NODE);
            await dropConnectionNode(CONNECTION, FOLDER_NODE);

            expect(processRequestSpy).toHaveBeenNthCalledWith(1, 'dropObject', CONNECTION, { path: '/sales/2026.csv' });
            expect(processRequestSpy).toHaveBeenNthCalledWith(2, 'dropFolder', CONNECTION, { path: '/sales/archive' });
        });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Only the connector's action names are read, so the rest of the connection is left out.
function buildConnection(actionNames: ConnectorActionName[]): LocalisedConfig<ConnectionConfig> {
    return { connectorConfig: { actionNames }, id: 'dpuse-connector-opfs' } as unknown as LocalisedConfig<ConnectionConfig>;
}

function buildNode(overrides: Pick<ConnectionNodeConfig, 'extension' | 'folderPath' | 'label' | 'name' | 'typeId'>): ConnectionNodeConfig {
    return {
        childCount: undefined,
        description: '',
        icon: null,
        iconDark: null,
        id: `${overrides.folderPath}/${overrides.label}`,
        lastModifiedAt: undefined,
        mimeType: undefined,
        size: undefined,
        ...overrides
    };
}
