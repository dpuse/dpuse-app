// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { DPUSE_API_HOST } from '@/observability/eventTracking';
import { getSessionToken } from '@/services/auth';
import { raiseAppFailure } from '@/state/errors';
import { useMonitorSocket } from '@/observability/monitorSocket';
import { accountConfigStatus, type ConnectionAccountConfig, connectionAccountConfigs } from '@/state/configs';
import { accountId, expiresAt } from '@/state/session';
import { announceErrorGroupStatus, clearFixedErrorGroups, type ErrorGroupStatusChange } from '@/state/errorGroups';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type AccountMessage = AccountConfigMessage | ErrorGroupStatusMessage;

// The account's config, sent as the socket opens and whenever it changes. A deleted account's message has none.
interface AccountConfigMessage {
    config?: { connections?: ConnectionAccountConfig[] };
    typeId: 'delete' | 'init' | 'update';
}

// Sent when DPUse changes the status of an error this user met.
interface ErrorGroupStatusMessage extends ErrorGroupStatusChange {
    typeId: 'errorGroupStatus';
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const AUTH_PROTOCOL = 'dpuse-auth'; // The subprotocol the API expects ahead of the session token, and names in its answer.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const socket = useMonitorSocket<AccountMessage>({
    // Signed out, there is no account socket to restore. With an expired session, the API refuses the session token.
    canReconnect: () => accountId.value != null && expiresAt.value != null && Date.now() < expiresAt.value,
    isLogged: true,
    label: 'Account',
    onDisconnected: () => {
        accountConfigStatus.value = { typeId: 'pending' }; // Data from a previous connection can't be trusted as current until the next one has proven itself.
    },
    onMessage: (message) => {
        if (message.typeId === 'errorGroupStatus') {
            announceErrorGroupStatus({ id: message.id, statusId: message.statusId });
            return;
        }
        connectionAccountConfigs.value = (message.config?.connections ?? []).map(({ connectorId, externalAccountId, id }) => ({ connectorId, externalAccountId, id }));
        accountConfigStatus.value = { typeId: 'ready' };
    },
    // Raised at app level because no screen shows the account's connections on their own. The failed status stops
    // screens treating a list that may be out of date as current.
    onMessageFailed: (error) => {
        const appError = new AppError('Failed to read an account update from DPUse.', 'dpuse-app.accountMonitor.onMessageFailed', { data: { typeId: 'handled' }, cause: error });
        accountConfigStatus.value = { typeId: 'failed', failure: raiseAppFailure(appError, { capability: 'account' }) };
    },
    // The API opens an account's socket only for the account's owner. A browser cannot set headers on a WebSocket, so
    // the session token is offered as a subprotocol, after the name the API answers with.
    protocols: () => {
        const sessionToken = getSessionToken();
        return sessionToken == null ? [] : [AUTH_PROTOCOL, sessionToken];
    },
    retries: -1,
    url: () => `wss://${DPUSE_API_HOST}/accounts/${String(accountId.value)}/websocket`
});

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function initialise(): void {
    socket.open();
}

// Sign-out closes the socket on purpose, so a tab being looked at again does not reopen it. The fixed errors were met
// by the user signing out, so the next user is not told of them.
export function terminate(): void {
    socket.close();
    clearFixedErrorGroups();
}
