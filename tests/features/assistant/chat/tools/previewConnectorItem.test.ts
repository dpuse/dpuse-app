// ── External Dependencies & Registrations
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import { constructNodeError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { executePreviewConnectorItem } from '@/features/assistant/chat/tools/previewConnectorItem';
import { raiseFailure } from '@/state/errors';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/services/engine', () => ({ establishEngineWorker: vi.fn(() => Promise.resolve({ processRequest: processRequestSpy })) }));
vi.mock('@/services/storeUse', () => ({ holdStore: vi.fn(), isStoreConnection: vi.fn(() => false) }));
vi.mock('@/state/configs', () => ({ findConnectionLocalisedConfig: vi.fn((id: string) => (id === CONNECTION_ID ? { connectorConfig: { actionNames: [] }, id } : undefined)) }));
vi.mock('@/state/errors', () => ({ raiseFailure: vi.fn((error: Error) => ({ error })) }));

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const CONNECTION_ID = 'dpuse-connector-local-files';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const processRequestSpy = vi.fn<(action: string, connection: unknown, options: unknown) => Promise<unknown>>();

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('executePreviewConnectorItem', () => {
    beforeEach(() => {
        processRequestSpy.mockReset();
        vi.mocked(raiseFailure).mockClear();
    });

    // The chat cannot give the click the browser needs before it asks the user, so the model is told where the user can.
    it('tells the model the user must allow access in Data Views when the browser must ask about a folder again', async () => {
        processRequestSpy.mockRejectedValueOnce(constructNodeError('accessNeeded', "Allow DPUse to read 'sales' again.", 'test'));

        const result = await executePreviewConnectorItem({ connectionId: CONNECTION_ID, path: '/sales/2026/orders.csv' });

        expect(result).toEqual({
            error: "The browser needs the user's permission to read the folder 'sales' again. The user can allow it in Data Views: open the folder in a data view on this connection, then select Allow access."
        });
        expect(raiseFailure).not.toHaveBeenCalled();
    });

    it('returns the failure message, and reports it, for any other failure', async () => {
        processRequestSpy.mockRejectedValueOnce(new Error('Engine failed.'));

        const result = await executePreviewConnectorItem({ connectionId: CONNECTION_ID, path: '/sales/orders.csv' });

        expect(result).toEqual({ error: "Failed to preview '/sales/orders.csv'." });
        expect(raiseFailure).toHaveBeenCalledOnce();
    });
});
