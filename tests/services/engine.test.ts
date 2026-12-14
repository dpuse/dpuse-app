// ── External Dependencies & Registrations
import { describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import type { ConnectionConfig, EngineConfig, EngineWorker } from '@dpuse/dpuse-shared';

// ── Local Framework
import { establishEngineWorker } from '@/services/engine';
import { getSessionToken } from '@/services/auth';
import { hasReportedAppError } from '@/observability/errorTracking';
import { configStatus, engineConfig } from '@/state/configs';

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));
vi.mock('@/services/auth', () => ({ getSessionToken: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('establishEngineWorker', () => {
    // The engine is imported from the engine host by URL, which a test cannot fetch, so the load fails as it would offline.
    it('reports the failure once and passes it to every caller that was waiting for the engine', async () => {
        engineConfig.value = { version: '1.0.0' } as unknown as EngineConfig;
        configStatus.value = { typeId: 'ready' };
        vi.mocked(hasReportedAppError).mockClear();

        const results = await Promise.allSettled([establishEngineWorker(), establishEngineWorker()]);

        expect(results.map((result) => (result.status === 'rejected' ? (result.reason as Error).message : result.status))).toStrictEqual([
            'Failed to load engine v1.0.0.',
            'Failed to load engine v1.0.0.'
        ]);
        expect(vi.mocked(hasReportedAppError).mock.calls.map((call) => call[0].message)).toStrictEqual(['Failed to load engine v1.0.0.']);
    });

    // Runs after the failed load, because a loaded engine stays for the life of the page.
    it("adds the signed-in user's session token to each request, and none for a guest", async () => {
        const processRequest = vi.fn<EngineWorker['processRequest']>().mockResolvedValue(undefined);
        const engineRuntime = { invokeWorker: (): EngineWorker => ({ initialise: vi.fn<EngineWorker['initialise']>().mockResolvedValue(), processRequest }) };
        vi.doMock('https://engine-eu.dpuse.app/engine_v1.0.1/dpuse-engine.es.js', () => ({ engineRuntime }));
        engineConfig.value = { version: '1.0.1' } as unknown as EngineConfig;
        const connectionConfig = { id: 'connection' } as unknown as ConnectionConfig;

        const engineWorker = await establishEngineWorker();
        await engineWorker.processRequest('listNodes', connectionConfig, { requestId: 'guest' });
        vi.mocked(getSessionToken).mockReturnValue('session-token');
        await engineWorker.processRequest('listNodes', connectionConfig, { requestId: 'signedIn' });

        expect(processRequest.mock.calls.map((call) => call[2])).toStrictEqual([{ requestId: 'guest' }, { requestId: 'signedIn', sessionAccessToken: 'session-token' }]);
    });
});
