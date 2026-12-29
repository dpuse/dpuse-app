// The appearance the styled button types share. Held beside them rather than inside any one of them, because
// '<script setup>' cannot export a value and two of the three need the same class strings.

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type ButtonShape = 'round' | 'square'; // 'square' for navigation and labelled tiles; 'round' for actions.
export type ButtonSize = 'lg' | 'sm';
export type ButtonType = 'button' | 'submit';
export type ButtonVariant = 'destructive' | 'ghost' | 'guarded' | 'help' | 'neutral' | 'outline' | 'primary';

// ── Data ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Fills, keyed by variant. 'positive' is absent deliberately: it had no call sites, and a variant nothing uses is a
// promise the design has not had to keep. The coloured variants ('destructive', 'guarded', 'primary') have a border,
// and in dark mode 'destructive' and 'guarded' have a stronger fill, so they stand out. The near-black page hides the 10% tint that the status colours
// give tags and alerts.
export const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    destructive:
        'bg-danger hover:bg-danger-hover active:bg-danger-active text-danger-text inset-ring inset-ring-danger-border dark:bg-danger-hover dark:hover:bg-danger-active dark:active:bg-danger-press',
    // 'active:scale' only here: a ghost button has no fill to darken on press, so the shrink is the whole of its
    // feedback. The filled variants say the same thing with 'active:bg-*' and would read as jittery with both.
    ghost: 'bg-transparent hover:state-hover active:scale-[92%] active:state-press dark:text-content',
    guarded:
        'bg-warning hover:bg-warning-hover active:bg-warning-active text-warning-text inset-ring inset-ring-warning-border dark:bg-warning-hover dark:hover:bg-warning-active dark:active:bg-warning-press',
    // A button inside a help guide. The surface colour at rest, so it stands out from the guide's violet fill, and a
    // deeper violet than that fill on hover and press.
    help: 'bg-surface inset-ring inset-ring-help-border hover:bg-help-hover active:bg-help-press dark:text-content',
    neutral: 'bg-zinc-100 hover:state-hover active:state-press text-emphasis dark:bg-zinc-300/20 dark:text-content',
    outline: 'bg-transparent inset-ring inset-ring-separator hover:state-hover active:state-press dark:text-content',
    // The page's own main action where it sits in the page, so it takes the floating pill's colours, which follow the
    // studio option, and never differs from a pill beside it.
    primary: 'bg-pill hover:bg-pill-hover active:state-press text-selected-text inset-ring inset-ring-pill-border'
};

// Press feedback for icon buttons, selected or not. The press shows at once and fades on release, so even a quick tap,
// which ends before a fade-in could finish, leaves something to see. 'touch-manipulation' drops the wait for a possible
// double-tap zoom.
export const PRESS_CLASSES = 'touch-manipulation duration-200 active:scale-[92%] active:duration-0';

// Hover and press for an icon button that is not selected.
export const UNSELECTED_CLASSES = 'hover:state-hover active:state-press';

// An icon button the user chose from a set, or the place they are, e.g. the current account section. The same tint as
// every other selection: selected cards, table rows, rail options and list rows.
export const SELECTED_CLASSES = 'state-selected hover:state-selected-hover';

// An on/off toggle that is on, e.g. bold in a text editor. Grey, not the tint of a selected icon button, because it is
// not a choice from a set, and darker than hover, because the fill alone tells the two apart.
export const TOGGLED_CLASSES = 'bg-black/12 hover:bg-black/16 active:bg-black/22 dark:bg-white/14 dark:hover:bg-white/18 dark:active:bg-white/26';

// An underline tab, as text or as an icon alone. Only the selected tab has a bar under it, in the studio option's
// colour, as in most design systems, because a bar under every tab leaves the selected one hard to pick out. Its text
// or icon is darker and its label a weight heavier, because the bar alone is a small mark. On hover an unselected tab
// shows a grey bar and its text darkens, as in most design systems. The grey bar is the text colour at 45%, so it is
// never stronger than the selected bar. A tab has no hover background, because a background and a bar are two marks
// for one thing, and a background has no frame to sit in on a row with no line above it. The bar is drawn under the
// label only, not the tab's 6px of padding at each side, so it lines up with the text and the bars of two tabs side
// by side sit 12px apart. It is drawn over the tab's bottom border, which is clear and is matched by a top border, so
// the label stays centred. A disabled tab shows no hover.
export const TAB_CLASSES = 'relative border-y-2 border-transparent px-1.5 before:absolute before:inset-x-1.5 before:-bottom-0.5 before:h-0.5 focus-visible:-outline-offset-2';
export const TAB_SELECTED_CLASSES = 'font-medium text-emphasis before:bg-option-mark';
export const TAB_UNSELECTED_CLASSES = 'text-muted not-disabled:hover:text-content not-disabled:hover:before:bg-content/45';

// A text tab's label. Heavier text is wider, so selecting a tab would move every tab after it. The label, given again
// in 'data-label', is also drawn unseen at the selected weight with no height, so every tab is always as wide as it is
// when selected. Hidden content is left out of the tab's name, so a screen reader reads the label once.
export const TAB_LABEL_CLASSES = 'inline-flex flex-col after:invisible after:h-0 after:overflow-hidden after:font-medium after:content-[attr(data-label)]';

// The selected option inside a grey pill track: a raised white segment, as in a segmented control. The track is
// already grey, so a grey fill would barely show there.
export const SEGMENT_SELECTED_CLASSES = 'bg-white shadow-xs inset-ring inset-ring-black/8 hover:state-hover active:state-press dark:bg-white/14 dark:inset-ring-white/8';

// The group that holds a row of 'SegmentButton's at the end of a bar, so the row reads as one control that picks one of
// its views. The segments stand the full height of the bar and the last one meets the bar's edge. One line before the
// group divides the views from the commands, which act on the view on screen.
export const SEGMENT_GROUP_CLASSES = 'flex flex-none items-stretch self-stretch border-l border-separator';

// A grey command bar whose commands are cells: each stands the full height of the bar with no gap between them, so a
// hover fill is never squeezed into the bar's height. The bar has no padding of its own. Its first cell takes the
// page's 16px before its icon instead, so the icon lines up with the page and the fill still reaches the bar's edge.
// The first cell may sit inside a wrapper with no box of its own ('contents').
export const BAR_CLASSES = '[&>:first-child:not(.contents)]:[--bar-cell-start:1rem] [&>.contents:first-child>:first-child]:[--bar-cell-start:1rem]';

// One command in a bar that takes 'BAR_CLASSES'. 10px of padding each side, so an icon alone is 40px square. The focus
// ring is drawn inside, because the bar clips a ring outside its edge.
export const BAR_CELL_CLASSES = 'flex flex-none items-center self-stretch pr-2.5 pl-(--bar-cell-start,0.625rem) focus-visible:-outline-offset-2';

// The blue pill of a page's floating primary action — open, select, add. Fill kept apart so a host can swap it.
export const PILL_CLASSES = 'rounded-full border border-pill-border text-selected-text';
export const PILL_FILL_CLASSES = 'bg-pill hover:bg-pill-hover';

// Icon buttons size by padding around a glyph rather than by a fixed box, so a button is always its icon plus the same
// margin whatever the icon is. The glyph size is set here too, or every call site would have to state it and they
// would drift — four different glyph sizes across five buttons is where this started.
// 'lg' holds identity icons (the studio options, the pane toggles' logos), which are cropped to their artwork, so they
// are drawn smaller than a stock Lucide glyph and padded more, keeping the button 40px. 'sm' holds Lucide controls,
// whose padding is built in.
export const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
    lg: 'p-2.25 [&_svg]:size-5.5',
    sm: 'p-1.75 [&_svg]:size-5'
};
