// ── External Dependencies & Registrations
import type * as VueUse from '@vueuse/core';
import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import { useMonitorSocket } from '@/observability/monitorSocket';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface WebSocketOptions {
    autoReconnect: { retries: (retried: number) => boolean };
    protocols?: string[];
}

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The socket is replaced, so a test can read what each connection would have offered the server.
const webSocket = vi.hoisted(() => ({ offered: [] as string[][], options: undefined as WebSocketOptions | undefined }));
vi.mock('@vueuse/core', async (importOriginal) => ({
    ...(await importOriginal<typeof VueUse>()),
    useWebSocket: (_url: unknown, options: WebSocketOptions): unknown => {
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
        const socket = buildSocket({ protocols: () => ['dpuse-auth', session.token] });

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

    // A session that has expired is refused every time, so retrying it only loads the server.
    it('stops its timed retries once it can no longer reconnect', () => {
        const session = { isValid: true };
        buildSocket({ canReconnect: () => session.isValid });
        expect(webSocket.options?.autoReconnect.retries(3)).toBe(true);

        session.isValid = false;
        expect(webSocket.options?.autoReconnect.retries(4)).toBe(false);
    });

    it('keeps the retry limit it is given while it can reconnect', () => {
        buildSocket({ retries: 2 });
        expect(webSocket.options?.autoReconnect.retries(1)).toBe(true);
        expect(webSocket.options?.autoReconnect.retries(2)).toBe(false);

        buildSocket({ retries: (retried) => retried === 0 });
        expect(webSocket.options?.autoReconnect.retries(0)).toBe(true);
        expect(webSocket.options?.autoReconnect.retries(1)).toBe(false);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildSocket(overrides: Partial<Parameters<typeof useMonitorSocket>[0]> = {}): ReturnType<typeof useMonitorSocket> {
    return useMonitorSocket({ isLogged: false, label: 'Test', onMessage: vi.fn(), onMessageFailed: vi.fn(), retries: -1, url: 'wss://example.com', ...overrides });
}
