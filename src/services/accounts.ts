// ── DPUse Framework
import { AppError, buildFetchError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { getSessionToken } from '@/services/auth';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const ACCOUNTS_API_URL = 'https://api.dpuse.app/accounts';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Starts a sign-in to a connector for the signed-in user's account. The DPUse API answers with the 'state' to hand the
// provider. The provider hands it back to the API, which adds a connection only for a state it gave the account's user.
export async function startConnectorSignIn(accountId: string, connectorId: string): Promise<string> {
    const sessionToken = getSessionToken();
    if (sessionToken == null) throw new AppError('Sign in to DPUse before signing in to a connector.', 'dpuse-app.accounts.startConnectorSignIn');

    const response = await fetch(`${ACCOUNTS_API_URL}/${encodeURIComponent(accountId)}/sign-ins`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectorId })
    });
    if (!response.ok) throw await buildFetchError(response, 'Failed to start the sign-in.', 'dpuse-app.accounts.startConnectorSignIn');

    const { state } = (await response.json()) as { state: string };
    return state;
}
