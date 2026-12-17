// The split state 'MasterDetailPanel' publishes, held apart from it rather than inside it because '<script setup>' cannot
// export a value and the descendants that read it are not its own children.

// ── External Dependencies & Registrations
import { useLocalStorage } from '@vueuse/core';
import type { InjectionKey, Ref } from 'vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface GridDetailWidth {
    canChange: Ref<boolean>; // The panel has room for the two widths to differ.
    isOffered: Ref<boolean>; // The detail takes one of the two widths and is showing beside the master pane.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Below this the panel has room for one pane at a time, so selecting an item replaces the list rather than filling a
// pane beside it. Measured on the panel itself, never on the viewport: the panel sits inside an app pane the splitter
// resizes, which changes its width without the viewport moving and so is invisible to a media query.
export const GRID_DETAIL_SPLIT_THRESHOLD_PX = 768;

// The two widths of a detail that is a document, as the library pane has. A wider detail would only add margin beside
// the document's lines. Either takes at most half the panel, so the master pane keeps the other half.
export const GRID_DETAIL_NARROW_WIDTH_PX = 400;
export const GRID_DETAIL_WIDE_WIDTH_PX = 640;

// The widest a master pane that is a list grows beside its detail, from the 'master-list' theme token, which a dialog
// that lays out its own list uses too.
export const GRID_DETAIL_MASTER_LIST_WIDTH = 'var(--container-master-list)';

// Which of its two widths a detail takes. One choice for every panel, so a detail is the same width on every screen.
export const gridDetailIsWide: Ref<boolean> = useLocalStorage('dpuse-detailIsWide', true);

// Whether the list and the detail are showing side by side. Provided by 'MasterDetailPanel' for the descendants whose own
// layout turns on the same fact — a detail header offers no way back while the list it would return to is still on
// screen — and those sit several components below the slot, too far down to reach with a prop. Absent where no panel is
// above, which is the standalone case, and the fallback there is 'not split': that keeps the way back rather than
// stranding the user in a panel with no exit.
export const gridDetailIsSplitKey: InjectionKey<Ref<boolean>> = Symbol('gridDetailIsSplit');

// Whether the detail is a sheet over the foot of a narrow screen, whose handle and close button float over the top of
// the detail. A detail header starts lower there, so its actions sit clear of the close button. Absent, and so 'not a
// sheet', wherever no panel is above.
export const gridDetailIsSheetKey: InjectionKey<Ref<boolean>> = Symbol('gridDetailIsSheet');

// The detail's two widths, for the detail header that holds the button to switch between them. Absent wherever no panel
// is above, where there is no width to switch.
export const gridDetailWidthKey: InjectionKey<GridDetailWidth> = Symbol('gridDetailWidth');
