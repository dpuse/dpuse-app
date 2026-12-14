// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import { getSessionToken } from '@/services/auth';
import { startConnectorSignIn } from '@/services/accounts';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/services/auth', () => ({ getSessionToken: vi.fn() }));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('startConnectorSignIn', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("asks the API for a state with the user's session token and returns it", async () => {
        const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ state: 'a-state' }));
        vi.stubGlobal('fetch', fetchMock);
        vi.mocked(getSessionToken).mockReturnValue('session-token');

        const state = await startConnectorSignIn('account 1', 'dpuse-connector-dropbox');

        expect(state).toBe('a-state');
        expect(fetchMock).toHaveBeenCalledWith('https://api.dpuse.app/accounts/account%201/sign-ins', {
            method: 'POST',
            headers: { Authorization: 'Bearer session-token', 'Content-Type': 'application/json' },
            body: JSON.stringify({ connectorId: 'dpuse-connector-dropbox' })
        });
    });

    it('asks the API for nothing when the user is signed out', async () => {
        const fetchMock = vi.fn<typeof fetch>();
        vi.stubGlobal('fetch', fetchMock);
        vi.mocked(getSessionToken).mockReturnValue(undefined);

        await expect(startConnectorSignIn('account-1', 'dpuse-connector-dropbox')).rejects.toThrow('Sign in to DPUse before signing in to a connector.');
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('fails with the status when the API refuses', async () => {
        vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response('Forbidden', { status: 403 })));
        vi.mocked(getSessionToken).mockReturnValue('session-token');

        await expect(startConnectorSignIn('account-1', 'dpuse-connector-dropbox')).rejects.toThrow("Failed to start the sign-in. Response status '403");
    });
});
