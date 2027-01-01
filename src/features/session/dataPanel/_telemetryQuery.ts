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

// A kind of analysis worked out from the user's usage history.
export type ActivityId = 'performance';

export type TelemetryEventTypeId = 'error' | 'interaction' | 'page' | 'performance'; // The types 'eventTracking' sends.

// How many events of one type DPUse recorded for this user in one hour. An hour with no events of a type has no entry.
export interface TelemetryEventCount {
    _time: string; // The start of the hour.
    count: number;
    typeId: TelemetryEventTypeId;
}

// Which events a list is of: the given types, recorded in the given period. The period has no start when it reaches
// back as far as events are kept. Its end is not part of it.
export interface TelemetryEventFilter {
    endTime: string;
    startTime?: string;
    typeIds: TelemetryEventTypeId[];
}

// The errors this user met that are the same problem, with where its fix stands.
export interface ErrorGroup {
    count: number;
    errors: ErrorGroupError[]; // The latest of them: what the user met first, and its root cause last.
    firstOccurredAt: string;
    id: string;
    lastOccurredAt: string;
    statusId: ErrorGroupStatusId | null; // Null when the status is not known.
}

export interface ErrorGroupError {
    locator: string; // Empty for an error raised outside DPUse.
    message: string;
    name: string;
}

export type ErrorGroupStatusId = 'fixed' | 'noActionPlanned' | 'open' | 'recurred';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// How many events of each of the given types were recorded in each hour up to the given time, so a list knows its
// length before it reads any of them and a chart can show when they happened.
export async function retrieveTelemetryEventCounts(typeIds: TelemetryEventTypeId[], endTime: string): Promise<TelemetryEventCount[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/event-counts`, constructQueryInit({ endTime, typeIds }));
    if (!response.ok) throw await buildFetchError(response, 'Failed to count your activity.', 'dpuse-app._telemetryQuery.retrieveTelemetryEventCounts');

    return ((await response.json()) as { counts: TelemetryEventCount[] }).counts;
}

// A page of the events the filter covers, newest first. 'before' is the time of the oldest event already shown, and
// events at that time come again, because several can share it. The caller leaves out the ones it has.
export async function retrieveTelemetryEvents(filter: TelemetryEventFilter, before?: string): Promise<TelemetryEvent[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/query`, constructQueryInit({ ...filter, before }));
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

// The errors this user met in the last 30 days, one entry for each problem, latest first.
export async function retrieveErrorGroups(): Promise<ErrorGroup[]> {
    const response = await fetch(`https://${DPUSE_API_HOST}/telemetry/errors`, constructQueryInit({}));
    if (!response.ok) throw await buildFetchError(response, 'Failed to retrieve your issues.', 'dpuse-app._telemetryQuery.retrieveErrorGroups');

    return ((await response.json()) as { errorGroups: ErrorGroup[] }).errorGroups;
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
