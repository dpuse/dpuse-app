// ── DPUse Framework
import { buildFetchError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { getSessionToken } from '@/services/auth';
import { DPUSE_API_HOST, getBrowserId } from '@/observability/eventTracking';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One event as Axiom keeps it. Axiom returns every field of the result for every event, with null where an event has
// no value.
export interface TelemetryEvent {
    _time: string;
    errors?: unknown;
    name?: unknown;
    perfValue?: unknown;
    typeId?: unknown;
    url?: unknown;
    [field: string]: unknown;
}

// The median, 75th percentile and maximum of one web vital in one browser, by its short name, such as 'LCP'. Each part
// takes its 75th percentile and is null for a vital it does not belong to. The worst fields describe the worst
// measurement and are empty when the browser could not tell. The browser's names come from its latest measurement.
export interface WebVitalStatistics extends Record<WebVitalPartId, number | null> {
    browserId: string | null; // Empty for events recorded before browsers had an id.
    browserName: string | null;
    lastMeasuredAt: string;
    maximum: number;
    measurementCount: number;
    median: number;
    name: string;
    osName: string | null;
    percentile75: number;
    worstScriptURL: string | null;
    worstTarget: string | null;
}

// The fields 'performanceTracking' sends to say where a vital's time went.
export type WebVitalPartId =
    | 'fcpFirstByteToFCP'
    | 'fcpTimeToFirstByte'
    | 'inpInputDelay'
    | 'inpPresentationDelay'
    | 'inpProcessingDuration'
    | 'lcpElementRenderDelay'
    | 'lcpResourceLoadDelay'
    | 'lcpResourceLoadDuration'
    | 'lcpTimeToFirstByte'
    | 'ttfbCacheDuration'
    | 'ttfbConnectionDuration'
    | 'ttfbDnsDuration'
    | 'ttfbRequestDuration'
    | 'ttfbWaitingDuration';

export interface TelemetryPage {
    events: TelemetryEvent[];
    isLastPage: boolean;
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A page of the events DPUse has recorded for this user, newest first. 'before' is the time of the oldest event
// already shown.
export async function retrieveTelemetryPage(before?: string): Promise<TelemetryPage> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/query`, constructQueryInit({ before }));
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve your activity.', 'dpuse-app._telemetryQuery.retrieveTelemetryPage');

    return (await response.json()) as TelemetryPage;
}

// The median, 75th percentile and maximum of each web vital measured while this user used the app, with where its
// time went, over every event the API still keeps.
export async function retrieveWebVitalStatistics(): Promise<WebVitalStatistics[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/web-vitals`, constructQueryInit({}));
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve your web vitals.', 'dpuse-app._telemetryQuery.retrieveWebVitalStatistics');

    const { webVitals } = (await response.json()) as { webVitals: WebVitalStatistics[] };
    return webVitals;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The API knows a signed-in user from their session token and a guest from this browser's id.
function constructQueryInit(query: Record<string, unknown>): RequestInit {
    const sessionToken = getSessionToken();
    return {
        method: 'POST',
        headers: { ...(sessionToken != null && { Authorization: `Bearer ${sessionToken}` }), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...query, browserId: getBrowserId(), environment: import.meta.env.MODE })
    };
}
