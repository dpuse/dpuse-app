// ── External Dependencies & Registrations
import { ref } from 'vue';
import { useEventListener, useIntervalFn, useLocalStorage } from '@vueuse/core';

// ── Local Framework
import { getSessionToken } from '@/services/auth';
import { version } from '~/package.json';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type EventTypeId = 'error' | 'interaction' | 'page' | 'performance';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const DPUSE_API_HOST = 'api.dpuse.app';
const BROWSER_ID_KEY = 'dpuse-browserId';
const FLUSH_INTERVAL_INITIAL_MS = 5000;
const FLUSH_INTERVAL_SUBSEQUENT_MS = 30_000;

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A random id kept by this browser, so the events it sends signed out can be shown back to it, and to the account it
// signs in to later. It is created on the first visit and lasts until the site's data is cleared.
const browserId = useLocalStorage(BROWSER_ID_KEY, crypto.randomUUID());
const flushInterval = ref(FLUSH_INTERVAL_INITIAL_MS);
const state: { currentSessionId: string | undefined; currentUserId: string | undefined } = {
    currentSessionId: undefined,
    currentUserId: undefined
};
const pendingEvents: Record<string, unknown>[] = [];

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

// This module is an app-lifetime singleton: the flush timer and visibility listener are registered once at import
// and shared by every consumer, not tied to any one component's lifecycle, so they intentionally live at the top level.
//
// The first flush is 5 seconds after load and later ones every 30 seconds. 'useIntervalFn' restarts on the new
// interval.
useIntervalFn(() => {
    flushEvents();
    flushInterval.value = FLUSH_INTERVAL_SUBSEQUENT_MS;
}, flushInterval);
// A hidden tab may never come back, so whatever is queued is sent while it still can be.
useEventListener(document, 'visibilitychange', () => {
    if (document.hidden) flushEvents();
});

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// This browser's id, which lets a guest read back the events sent from it.
export function getBrowserId(): string {
    return browserId.value;
}

export function forgetUser(): void {
    state.currentUserId = undefined;
    state.currentSessionId = undefined;
}

export function identifyUser(userId: string, sessionId: string, _emailAddress?: string): void {
    state.currentUserId = userId;
    state.currentSessionId = sessionId;
}

// Queues the event for the next periodic/visibilitychange flush. Use for anything that doesn't need delivery confirmed.
export function trackEvent(typeId: EventTypeId, data: Record<string, unknown>): void {
    pendingEvents.push(buildEvent(typeId, data));
}

// TODO: Outbox, so no report is lost to an unload or a network failure. Save each event to IndexedDB before sending it,
// delete it once the API answers 'ok', and resend whatever is left on the next app start, as Sentry's
// 'makeBrowserOfflineTransport' does. Cap the outbox so an unreachable API cannot fill the browser's storage.
//
// Sends immediately, bypassing the batch queue, and reports whether delivery succeeded. Use when the caller needs to
// confirm the event actually reached the server (e.g. to inform the user).
// eslint-disable-next-line unicorn/consistent-boolean-name -- primarily performs the send; the boolean is a secondary delivery-confirmation result.
export async function trackEventImmediately(typeId: EventTypeId, data: Record<string, unknown>): Promise<boolean> {
    try {
        const response = await fetch(`https://${DPUSE_API_HOST}/telemetry`, {
            method: 'POST',
            keepalive: true,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ events: [buildEvent(typeId, data)], sessionToken: getSessionToken(), userAgentString: navigator.userAgent })
        });
        return response.ok;
    } catch {
        return false;
    }
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildEvent(typeId: EventTypeId, data: Record<string, unknown>): Record<string, unknown> {
    return {
        typeId,
        asAt: Date.now(),
        appVersion: version,
        browserId: browserId.value,
        environment: import.meta.env.MODE, // Dev and prod share one Axiom dataset, so this keeps local runs out of real-user figures.
        sessionId: state.currentSessionId,
        userId: state.currentUserId,
        spanId: undefined,
        referrer: document.referrer,
        url: location.href,
        ...data
    };
}

function flushEvents(): void {
    if (pendingEvents.length === 0) return;
    const events = [...pendingEvents];
    pendingEvents.length = 0;
    // The session token goes in the body because a beacon cannot carry an 'Authorization' header. The API reads the
    // user id from it, so an event is filed under an account only when that account's user sent it.
    const body = JSON.stringify({ events, sessionToken: getSessionToken(), userAgentString: navigator.userAgent });
    const isQueued = navigator.sendBeacon(`https://${DPUSE_API_HOST}/telemetry`, body);
    if (!isQueued) pendingEvents.unshift(...events); // The browser refused the beacon, so the events wait for the next flush.
}
