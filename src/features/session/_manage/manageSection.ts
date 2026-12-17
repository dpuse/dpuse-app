// What the manage dialog shares with its sections. The dialog owns the sidebar and the two panes, and each section, which
// is loaded on demand, fills its own part of the sidebar and the pane beside it.

// ── External Dependencies & Registrations
import type { InjectionKey, Ref } from 'vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type ManageSectionId = 'account' | 'data' | 'plugins';

interface ManageContext {
    isNarrow: Readonly<Ref<boolean>>; // The dialog has room for the sidebar or the details, not both.
    closeDetail: () => void;
    openDetail: () => void;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const manageContextKey: InjectionKey<ManageContext> = Symbol('manageContext');

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The id of the sidebar element that holds a section's items.
export function constructSectionListId(sectionId: ManageSectionId): string {
    return `manage-list-${sectionId}`;
}
