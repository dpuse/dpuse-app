// ── External Dependencies & Registrations
import type * as VueUse from '@vueuse/core';
import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import { useMonitorSocket } from '@/observability/monitorSocket';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The socket is replaced, so a test can read what each connection would have offered the server.
const webSocket = vi.hoisted(() => ({ offered: [] as string[][], options: undefined as { protocols?: string[] } | undefined }));
vi.mock('@vueuse/core', async (importOriginal) => ({
    ...(await importOriginal<typeof VueUse>()),
    useWebSocket: (_url: unknown, options: { protocols?: string[] }): unknown => {
        webSocket.options = options;
        const open = (): void => {
            webSocket.offered.push([...(options.protocols ?? [])]);
        };
        return { close: vi.fn(), open, status: ref('CLOSED'), ws: ref() };
    }
}));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('useMonitorSocket', () => {
    beforeEach(() => {
        webSocket.offered.length = 0;
    });

    // VueUse keeps the one array it is given, so a token that changes between connections must be written into it.
    it('offers the subprotocols as they are when each connection is opened', () => {
        const session = { token: 'first-token' };
        const socket = buildSocket(() => ['dpuse-auth', session.token]);

        socket.open();
        session.token = 'second-token';
        socket.open();

        expect(webSocket.offered).toEqual([
            ['dpuse-auth', 'first-token'],
            ['dpuse-auth', 'second-token']
        ]);
    });

    it('offers no subprotocols when none are given', () => {
        buildSocket().open();
        expect(webSocket.offered).toEqual([[]]);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildSocket(protocols?: () => string[]): ReturnType<typeof useMonitorSocket> {
    return useMonitorSocket({ isLogged: false, label: 'Test', onMessage: vi.fn(), onMessageFailed: vi.fn(), protocols, retries: -1, url: 'wss://example.com' });
}
