// ── External Dependencies & Registrations
import type { CLSMetricWithAttribution, FCPMetricWithAttribution, INPMetricWithAttribution } from 'web-vitals/attribution';
import type { LCPMetricWithAttribution, Metric, TTFBMetricWithAttribution } from 'web-vitals/attribution';
import { onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals/attribution';

// ── Local Framework
import { trackEvent } from '@/observability/eventTracking';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function initialise(): void {
    onLCP(trackLCPMetric);
    onINP(trackINPMetric);
    onCLS(trackCLSMetric);
    onFCP(trackFCPMetric);
    onTTFB(trackTTFBMetric);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each metric sends only plain values from its attribution. The performance entries it also holds are large objects
// that do not survive being turned into JSON.
function trackWebVitalMetric(metric: Metric, data: Record<string, unknown>): void {
    trackEvent('performance', {
        name: metric.name,
        navigationType: metric.navigationType,
        perfDelta: metric.delta,
        perfRating: metric.rating,
        perfValue: metric.value,
        ...data
    });
}

// LCP is split into its four parts, so a slow value shows whether the time went on the server, an image or rendering.
function trackLCPMetric(metric: LCPMetricWithAttribution): void {
    const { elementRenderDelay, resourceLoadDelay, resourceLoadDuration, target, timeToFirstByte, url } = metric.attribution;
    trackWebVitalMetric(metric, {
        lcpElementRenderDelay: elementRenderDelay,
        lcpResourceLoadDelay: resourceLoadDelay,
        lcpResourceLoadDuration: resourceLoadDuration,
        lcpTarget: target,
        lcpTimeToFirstByte: timeToFirstByte,
        lcpURL: url
    });
}

// INP is split into the wait before the handlers ran, the handlers and the paint, and names the element and the script
// that took longest, so a slow interaction shows what to fix.
function trackINPMetric(metric: INPMetricWithAttribution): void {
    const { attribution } = metric;
    trackWebVitalMetric(metric, {
        inpInputDelay: attribution.inputDelay,
        inpInteractionTarget: attribution.interactionTarget,
        inpInteractionTime: attribution.interactionTime,
        inpInteractionType: attribution.interactionType,
        inpLoadState: attribution.loadState,
        inpLongestScriptDuration: attribution.longestScript?.intersectingDuration,
        inpLongestScriptSubpart: attribution.longestScript?.subpart,
        inpLongestScriptURL: attribution.longestScript?.entry.sourceURL,
        inpPresentationDelay: attribution.presentationDelay,
        inpProcessingDuration: attribution.processingDuration,
        inpTotalPaintDuration: attribution.totalPaintDuration,
        inpTotalScriptDuration: attribution.totalScriptDuration,
        inpTotalStyleAndLayoutDuration: attribution.totalStyleAndLayoutDuration,
        inpTotalUnattributedDuration: attribution.totalUnattributedDuration
    });
}

// CLS names the element that moved most and when, so a shift can be traced to the content that caused it.
function trackCLSMetric(metric: CLSMetricWithAttribution): void {
    const { largestShiftTarget, largestShiftTime, largestShiftValue, loadState } = metric.attribution;
    trackWebVitalMetric(metric, {
        clsLargestShiftTarget: largestShiftTarget,
        clsLargestShiftTime: largestShiftTime,
        clsLargestShiftValue: largestShiftValue,
        clsLoadState: loadState
    });
}

// FCP is split into the wait for the server and the time from its first byte to the first paint.
function trackFCPMetric(metric: FCPMetricWithAttribution): void {
    const { firstByteToFCP, loadState, timeToFirstByte } = metric.attribution;
    trackWebVitalMetric(metric, { fcpFirstByteToFCP: firstByteToFCP, fcpLoadState: loadState, fcpTimeToFirstByte: timeToFirstByte });
}

// TTFB is split into the steps of the request, so a slow value shows whether the time went on the network or the server.
function trackTTFBMetric(metric: TTFBMetricWithAttribution): void {
    const { cacheDuration, connectionDuration, dnsDuration, requestDuration, waitingDuration } = metric.attribution;
    trackWebVitalMetric(metric, {
        ttfbCacheDuration: cacheDuration,
        ttfbConnectionDuration: connectionDuration,
        ttfbDnsDuration: dnsDuration,
        ttfbRequestDuration: requestDuration,
        ttfbWaitingDuration: waitingDuration
    });
}
