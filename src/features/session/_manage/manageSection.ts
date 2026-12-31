// What the manage dialog shares with its sections. The dialog owns the sidebar and the two panes, and each section, which
// is loaded on demand, fills its own part of the sidebar and the pane beside it.

// ── External Dependencies & Registrations
import { type Component, inject, type InjectionKey, onScopeDispose, provide, type Ref, shallowRef, watch } from 'vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type ManageSectionId = 'about' | 'account' | 'appearance' | 'data' | 'plugins';

export interface ManageCrumb {
    id: string;
    label: string;
}

// A section's place in the dialog: the page its sidebar item shows, then the item open at each level inside that page.
interface ManageTrail {
    levels: Ref<Partial<Record<number, { crumb: ManageCrumb; leave: () => void }>>>;
    page: () => ManageCrumb;
}

interface ManageContext {
    currentSection: Readonly<Ref<{ icon: Component; label: string } | undefined>>; // Named in the header over the section's details.
    isNarrow: Readonly<Ref<boolean>>; // The dialog has room for the sidebar or the details, not both.
    closeDetail: () => void;
    openDetail: () => void;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const manageContextKey: InjectionKey<ManageContext> = Symbol('manageContext');
export const manageTrailKey: InjectionKey<ManageTrail> = Symbol('manageTrail');

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// Starts a section's trail with the page its sidebar item shows. The section calls it once, and 'ManageHeader' draws
// the trail under the section's name.
export function provideManageTrail(page: () => ManageCrumb): void {
    provide(manageTrailKey, { levels: shallowRef({}), page });
}

// Adds the item a list inside a page has open to the section's trail, such as a plugin or a context's model. 'depth' is
// how far the list is below the page: 1 for a list on the page, 2 for a list inside an item of that one. 'leave' closes
// the item and anything open inside it, which is what selecting the crumb before it does. Outside a section, as in a
// unit test of the list alone, there is no trail and nothing happens.
export function useManageTrailLevel(depth: number, crumb: () => ManageCrumb | undefined, leave: () => void): void {
    const trail = inject(manageTrailKey, null);
    if (trail == null) return;
    watch(
        crumb,
        (newCrumb) => {
            trail.levels.value = { ...trail.levels.value, [depth]: newCrumb && { crumb: newCrumb, leave } };
        },
        { immediate: true }
    );
    onScopeDispose(() => {
        trail.levels.value = { ...trail.levels.value, [depth]: undefined };
    });
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The id of the sidebar element that holds a section's items.
export function constructSectionListId(sectionId: ManageSectionId): string {
    return `manage-list-${sectionId}`;
}
