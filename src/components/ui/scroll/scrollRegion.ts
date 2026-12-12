// ── External Dependencies & Registrations
import type { InjectionKey, ShallowRef } from 'vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The place a heading row gives a scroll region for its expand button, so the button sits beside the heading that names
// the content. A region with no such heading around it keeps the button in a row of its own.
export const scrollRegionExpandTargetKey: InjectionKey<Readonly<ShallowRef<HTMLElement | null>>> = Symbol('scrollRegionExpandTarget');
