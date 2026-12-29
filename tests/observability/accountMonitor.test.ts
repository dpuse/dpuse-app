// ── External Dependencies & Registrations
import { ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import { connectionAccountConfigs } from '@/state/configs';
import type { useMonitorSocket } from '@/observability/monitorSocket';
import { accountId, expiresAt } from '@/state/session';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

vi.mock('@/observability/errorTracking', () => import('~/tests/support/errorTracking'));

// The socket is replaced, so each test reads the answers the account monitor gave it.
const socketOptions = vi.hoisted(() => ({ current: undefined as Parameters<typeof useMonitorSocket>[0] | undefined }));
vi.mock('@/observability/monitorSocket', () => ({
    useMonitorSocket: (options: Parameters<typeof useMonitorSocket>[0]): unknown => {
        socketOptions.current = options;
        return { close: vi.fn(), online: ref(true), open: vi.fn() };
    }
}));

await import('@/observability/accountMonitor');

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('accountMonitor', () => {
    afterEach(() => {
        accountId.value = undefined;
        connectionAccountConfigs.value = [];
        expiresAt.value = undefined;
    });

    it('reconnects while the session is valid', () => {
        accountId.value = 'account-1';
        expiresAt.value = Date.now() + 60_000;

        expect(socketOptions.current?.canReconnect?.()).toBe(true);
    });

    // The API refuses an expired session token, so a reconnection could only fail.
    it('does not reconnect once the session has expired', () => {
        accountId.value = 'account-1';
        expiresAt.value = Date.now() - 1;

        expect(socketOptions.current?.canReconnect?.()).toBe(false);
    });

    it('does not reconnect when signed out', () => {
        expect(socketOptions.current?.canReconnect?.()).toBe(false);
    });

    it("keeps each connection's ids, and nothing else the account sends with it", () => {
        const connection = { connectorId: 'dpuse-connector-dropbox', externalAccountId: 'dbid:1', id: 'connection-1' };

        socketOptions.current?.onMessage({ config: { connections: [{ ...connection, extra: 'dropped' }] } });

        expect(connectionAccountConfigs.value).toStrictEqual([connection]);
    });
});
