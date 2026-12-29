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

// The median and the 75th and 95th percentiles of one web vital in one browser, by its short name, such as 'LCP'. Each
// part takes its 75th percentile and is null for a vital it does not belong to. The browser's names come from its
// latest measurement.
export interface WebVitalStatistics extends Record<WebVitalPartId, number | null> {
    browserId: string | null; // Empty for events recorded before browsers had an id.
    browserName: string | null;
    lastMeasuredAt: string;
    measurementCount: number;
    median: number;
    name: string;
    osName: string | null;
    percentile75: number;
    percentile95: number;
}

// Every user's figures for one web vital in production over the last 30 days, worked out by the API each night.
export type WebVitalBaselineStatistics = Omit<WebVitalStatistics, 'browserId' | 'browserName' | 'lastMeasuredAt' | 'osName'>;

// The user's own figures for each browser, and every user's for comparison. The baseline is null until the API's
// nightly job has first run.
export interface WebVitalReport {
    baseline: { measuredAt: string; webVitals: WebVitalBaselineStatistics[] } | null;
    webVitals: WebVitalStatistics[];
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

// A kind of activity the list shows on its own.
export type ActivityId = 'actions' | 'errors' | 'performance';

export type TelemetryEventTypeId = 'error' | 'interaction' | 'page' | 'performance'; // The types 'eventTracking' sends.

// How many events of one type DPUse has recorded for this user. A type with no events has no entry.
export interface TelemetryEventCount {
    count: number;
    typeId: TelemetryEventTypeId;
}

// Which events a list is of: the given types, recorded before the given time. The time is when the list was opened,
// so events recorded since cannot move the ones already counted.
export interface TelemetryEventFilter {
    before: string;
    typeIds: TelemetryEventTypeId[];
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// How many events of each type the filter covers, so a list knows its length before it reads any of them.
export async function retrieveTelemetryEventCounts(filter: TelemetryEventFilter): Promise<TelemetryEventCount[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/event-counts`, constructQueryInit({ ...filter }));
    if (!response.ok) throw await buildFetchError(response, 'Failed to count your activity.', 'dpuse-app._telemetryQuery.retrieveTelemetryEventCounts');

    return ((await response.json()) as { counts: TelemetryEventCount[] }).counts;
}

// A range of the events the filter covers, newest first: 'limit' events after passing over the newest 'offset'.
export async function retrieveTelemetryEvents(filter: TelemetryEventFilter, offset: number, limit: number): Promise<TelemetryEvent[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/query`, constructQueryInit({ ...filter, limit, offset }));
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve your activity.', 'dpuse-app._telemetryQuery.retrieveTelemetryEvents');

    return ((await response.json()) as { events: TelemetryEvent[] }).events;
}

// The median and the 75th and 95th percentiles of each web vital measured while this user used the app, with where
// its time went, over every event the API still keeps, with every user's figures beside them.
export async function retrieveWebVitalStatistics(): Promise<WebVitalReport> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/web-vitals`, constructQueryInit({}));
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve your web vitals.', 'dpuse-app._telemetryQuery.retrieveWebVitalStatistics');

    return (await response.json()) as WebVitalReport;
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
