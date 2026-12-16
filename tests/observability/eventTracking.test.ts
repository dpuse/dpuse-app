// ── External Dependencies & Registrations
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import { trackEvent, trackEventImmediately } from '@/observability/eventTracking';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface SentBody {
    events: { browserId?: string }[];
    sessionToken?: string;
}

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const authMock = vi.hoisted(() => ({ sessionToken: undefined as string | undefined }));
vi.mock('@/services/auth', () => ({ getSessionToken: (): string | undefined => authMock.sessionToken }));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(new Response(null, { status: 204 })));
const isBeaconQueuedMock = vi.fn((_url: string, _body: string) => true);

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('eventTracking', () => {
    beforeEach(() => {
        authMock.sessionToken = undefined;
        fetchMock.mockClear();
        isBeaconQueuedMock.mockClear();
        vi.stubGlobal('fetch', fetchMock);
        Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: isBeaconQueuedMock });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('marks every event with one browser id, kept in local storage', async () => {
        await trackEventImmediately('page', {});
        await trackEventImmediately('interaction', {});

        const browserIds = [readFetchBody(0), readFetchBody(1)].map(({ events }) => events[0]?.browserId);
        expect(browserIds[0]).toMatch(/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/u);
        expect(browserIds[1]).toBe(browserIds[0]);
        expect(localStorage.getItem('dpuse-browserId')).toBe(browserIds[0]);
    });

    it('sends the session token with an event sent at once', async () => {
        authMock.sessionToken = 'a-session-token';

        await trackEventImmediately('error', {});

        expect(readFetchBody(0).sessionToken).toBe('a-session-token');
    });

    it('sends the session token with queued events, and none when signed out', () => {
        authMock.sessionToken = 'a-session-token';
        trackEvent('page', {});
        hideDocument();

        authMock.sessionToken = undefined;
        trackEvent('page', {});
        hideDocument();

        expect(readBeaconBody(0).sessionToken).toBe('a-session-token');
        expect(readBeaconBody(1)).not.toHaveProperty('sessionToken');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A hidden tab sends whatever is queued, which is the quickest way to make the module send.
function hideDocument(): void {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
}

function readBeaconBody(callIndex: number): SentBody {
    return JSON.parse(isBeaconQueuedMock.mock.calls[callIndex]?.[1] ?? '{}') as SentBody;
}

function readFetchBody(callIndex: number): SentBody {
    return JSON.parse(fetchMock.mock.calls[callIndex]?.[1]?.body as string) as SentBody;
}
