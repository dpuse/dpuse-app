// What the stored events list, its chart and its detail share: an event as they show it, and the colour of each type.

// ── Local Framework
import type { TelemetryEventTypeId } from '../_telemetryQuery';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One stored event, ready to show.
export interface ActivityEvent {
    fields: { name: string; value: string }[]; // Every field the event has a value for.
    id: string;
    summaryText: string;
    timeText: string;
    toneId: ToneId;
    typeLabel: string;
}

// One day of the chart, with how many events of each tone were recorded in it.
export interface ActivityDay {
    counts: Record<ToneId, number>;
    id: string; // The day in the user's own time zone, as 'YYYY-MM-DD'.
    label: string;
    total: number;
}

// The days chosen in the chart, first to last. Both are the same for a single day.
export interface ActivityPeriod {
    endDayId: string;
    startDayId: string;
}

export type ToneId = 'action' | 'error' | 'page' | 'performance';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A type is always named in words too, so the colour is never the only way to tell them apart.
export const TYPE_TONE_IDS: Record<TelemetryEventTypeId, ToneId> = { error: 'error', interaction: 'action', page: 'page', performance: 'performance' };

// The colour of a tone's dot, swatch and bar. Only what went wrong takes a status colour, red. The other types are
// neither good nor bad, so they take colours from the chart palette that carry no meaning elsewhere in the app: blue,
// violet and slate. Never green, which means good, or grey, which reads as disabled.
export const TONE_MARK_CLASSES: Record<ToneId, string> = { action: 'bg-series-8', error: 'bg-danger-ring', page: 'bg-series-1', performance: 'bg-series-6' };

// Only an error's name is coloured and heavier, so errors stand out in a list that is mostly other types.
export const TONE_LABEL_CLASSES: Record<ToneId, string> = { action: '', error: 'font-medium text-danger-text', page: '', performance: '' };

export const TONE_IDS: ToneId[] = ['page', 'action', 'performance', 'error']; // In the order a day's bar stacks them, from its foot.
