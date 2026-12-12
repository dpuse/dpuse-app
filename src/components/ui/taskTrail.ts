// ── External Dependencies & Registrations
import type { Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface TaskTrailContent {
    back?: { label: string; select: () => void }; // Replaces every crumb but the last with one button back, e.g. while a narrow screen shows a preview in place of its list.
    emptyText?: string; // Shown pale and in italics while there are no crumbs, so an empty row does not look like a missing one.
    items: TaskTrailItem[];
    label: string; // Names the row for screen readers.
    lastItemLeadsBack?: boolean; // The last crumb is a place above the item on screen, not the item itself, so as a link it is blue as the others are.
    tooltip?: string;
}

// A crumb goes somewhere when it has 'to' or 'select'. Otherwise it is text.
export interface TaskTrailItem {
    id: string;
    label: string;
    configIcon?: { icon: string | null | undefined; iconDark?: string | null | undefined }; // A config's own icon.
    icon?: Component; // An icon for a crumb with no config icon.
    iconClass?: string; // Tints 'icon', e.g. an item's kind in neutral grey.
    iconStrokeWidth?: number; // Defaults to 1.5.
    isLabelHidden?: boolean; // Shows only the icon. The label becomes the tooltip.
    select?: () => void;
    to?: RouteLocationRaw;
}
