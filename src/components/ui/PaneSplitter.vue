<script setup lang="ts">
// Vertical divider between two app panes. The model value is the left pane's width as a percentage of the row holding
// both panes, which is the nearest ancestor marked 'data-pane-row'. The splitter itself sits inside the pane on its
// right, so it is within a landmark. It can be dragged with the pointer, nudged with the arrow keys, or double-clicked
// to toggle between an even split and a wider left pane. Arrow buttons either side of the grip step it between preset
// widths.

// ── External Dependencies & Registrations
import { onClickOutside } from '@vueuse/core';
import { ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue';
import { computed, onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from 'vue';

import { t } from '@/state/locale';
import { TEXT } from './PaneSplitter_.json';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Half pills butting onto the bar, so with it they read as one pill and the pointer never crosses a gap that would end
// hover. Shown on hover, or while the splitter has focus, which pressing it gives, so a tap reveals them on touch
// screens. Hidden buttons ignore the pointer, so they cannot be pressed unseen. 44px on touch is Apple's minimum
// target. The background is translucent, so the content behind shows through.
const ARROW_BUTTON_CLASS = [
    'pointer-events-none absolute top-1/2 flex size-7 -translate-y-1/2 items-center justify-center border border-separator',
    'bg-surface/70 text-content opacity-0 transition-opacity pointer-coarse:size-11',
    'group-focus-within/splitter:pointer-events-auto group-focus-within/splitter:opacity-100',
    'group-hover/splitter:pointer-events-auto group-hover/splitter:opacity-100',
    'hover:state-hover disabled:*:opacity-50 disabled:hover:bg-none'
].join(' ');
const BALANCED_PERCENT = 50; // Even split — the default, and one half of the double-click toggle.
const EXPANDED_PERCENT = 75; // Left pane favoured — the other half of the double-click toggle.
const GRIP_DOT_COUNT = 3;
const KEYBOARD_STEP_PERCENT = 1;
const KEYBOARD_STEP_PERCENT_LARGE = 10;
const MAXIMUM_PERCENT = 80;
const MINIMUM_PERCENT = 20;
const PRESET_PERCENTS = [25, 50, 75]; // Ascending — the arrow buttons step through these.
const PRESET_TOLERANCE_PERCENT = 0.5; // A drag rarely lands exactly on a preset; this close counts as on it.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Model
const splitterLeftPanePercent = defineModel<number>({ default: BALANCED_PERCENT });

// ── Template
const paneSplitterElement = useTemplateRef<HTMLDivElement>('paneSplitter');
const separatorElement = useTemplateRef<HTMLDivElement>('separator');

// ── Drag ─ Only meaningful while a drag is in progress. Refs rather than plain variables because the lint rules forbid
// reassigning a top-level variable from inside a function.
const previousBodyUserSelect = ref(''); // Text selection is switched off page-wide while dragging; this restores it.
const previousBodyWebkitUserSelect = ref(''); // Safari, including every iPad browser, only honours the prefixed form.
const splitterContainerRect = shallowRef<DOMRect>(); // The row holding both panes, measured once as the drag starts.
const splitterIsDragging = ref(false);

// ── Focus ─ A press or an arrow button focuses the splitter from code, which a browser treats as keyboard focus. The
// keyboard's own fill is strong, and would be left on the bar after every drag, so focus given by the pointer is told
// apart here and keeps the light grey.
const splitterIsPointerFocused = ref(false);

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const nextPresetPercent = computed(() => PRESET_PERCENTS.find((percent) => percent > splitterLeftPanePercent.value + PRESET_TOLERANCE_PERCENT));
const previousPresetPercent = computed(() => PRESET_PERCENTS.findLast((percent) => percent < splitterLeftPanePercent.value - PRESET_TOLERANCE_PERCENT));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

onMounted(() => {
    // A caller can hand over a percentage from outside its own control — 'App.vue' restores the last split from local
    // storage, which a stale key or a hand edit can put out of range. The bounds are defined here, so the correction
    // belongs here too: every other way the value moves is already clamped, and this closes the one way in that is not.
    splitterLeftPanePercent.value = clampPercent(splitterLeftPanePercent.value);
});

onUnmounted(() => {
    // Safety net only. A drag holds the pointer, so nothing should be able to remove the splitter before it ends, but
    // if that ever happened the page would be left unselectable.
    endDrag();
});

// iPad Safari keeps focus when plain content or empty space is tapped, which would leave the arrows showing.
onClickOutside(paneSplitterElement, () => {
    const focusedElement = document.activeElement;
    if (focusedElement instanceof HTMLElement && paneSplitterElement.value?.contains(focusedElement) === true) focusedElement.blur();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleDoubleClick(): void {
    splitterLeftPanePercent.value = splitterLeftPanePercent.value === BALANCED_PERCENT ? EXPANDED_PERCENT : BALANCED_PERCENT;
}

function handleBlur(): void {
    splitterIsPointerFocused.value = false;
}

function handleKeyDown(event: KeyboardEvent): void {
    splitterIsPointerFocused.value = false; // The user has moved to the keyboard, so the bar shows keyboard focus.
    const step = event.shiftKey ? KEYBOARD_STEP_PERCENT_LARGE : KEYBOARD_STEP_PERCENT;
    let nextPercent: number;
    switch (event.key) {
        case 'ArrowLeft':
            nextPercent = splitterLeftPanePercent.value - step;
            break;
        case 'ArrowRight':
            nextPercent = splitterLeftPanePercent.value + step;
            break;
        case 'End':
            nextPercent = MAXIMUM_PERCENT;
            break;
        case 'Home':
            nextPercent = MINIMUM_PERCENT;
            break;
        default:
            return;
    }
    event.preventDefault();
    splitterLeftPanePercent.value = clampPercent(nextPercent);
}

function handleMoveLeft(): void {
    if (previousPresetPercent.value !== undefined) moveToPreset(previousPresetPercent.value);
}

function handleMoveRight(): void {
    if (nextPresetPercent.value !== undefined) moveToPreset(nextPresetPercent.value);
}

function handlePointerCancel(): void {
    endDrag();
}

function handlePointerDown(event: PointerEvent): void {
    const splitter = event.currentTarget as HTMLElement;
    // Stops the browser starting a drag of its own. It decides from where the press began, and once the panes have
    // moved that spot can be over a link in the pane beside the splitter, whose drag would cancel this one.
    event.preventDefault();
    // The pane percentage is relative to the row holding both panes, which is inset from the viewport by the safe areas.
    splitterContainerRect.value = (splitter.closest('[data-pane-row]') ?? splitter).getBoundingClientRect();
    previousBodyUserSelect.value = document.body.style.userSelect;
    previousBodyWebkitUserSelect.value = document.body.style.getPropertyValue('-webkit-user-select');
    document.body.style.userSelect = 'none';
    document.body.style.setProperty('-webkit-user-select', 'none');
    splitterIsDragging.value = true;
    splitter.setPointerCapture(event.pointerId);
    splitterIsPointerFocused.value = true;
    splitter.focus({ preventScroll: true }); // Focus reveals the arrows; a tap on a touch screen does not reliably give it.
}

function handlePointerMove(event: PointerEvent): void {
    const containerRect = splitterContainerRect.value;
    if (containerRect === undefined || !splitterIsDragging.value) return;
    const percent = ((event.clientX - containerRect.left) / containerRect.width) * 100;
    splitterLeftPanePercent.value = clampPercent(percent);
}

function handlePointerUp(): void {
    endDrag();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function clampPercent(percent: number): number {
    return Math.min(Math.max(percent, MINIMUM_PERCENT), MAXIMUM_PERCENT);
}

function endDrag(): void {
    if (!splitterIsDragging.value) return;

    splitterIsDragging.value = false;
    splitterContainerRect.value = undefined;
    document.body.style.userSelect = previousBodyUserSelect.value;
    document.body.style.setProperty('-webkit-user-select', previousBodyWebkitUserSelect.value);
}

function moveToPreset(percent: number): void {
    splitterLeftPanePercent.value = percent;
    // The bar moves out from under the pointer, losing hover; focus keeps the arrows showing for the next press. Focus
    // already inside means a keyboard user is on an arrow, and it stays there so they can press it again.
    if (paneSplitterElement.value?.contains(document.activeElement) === true) return;
    splitterIsPointerFocused.value = true;
    separatorElement.value?.focus({ preventScroll: true });
}
</script>

<template>
    <!-- The arrows sit beside the separator rather than inside it, so they are not nested in another control and
         pressing one does not start a drag. -->
    <div ref="paneSplitter" class="group/splitter relative z-10 flex w-(--pane-splitter-width) flex-none self-stretch" data-region="PaneSplitter">
        <!--
          An ARIA window splitter: 'separator' plus a tab stop, which is what makes arrow keys expected here.
          'select-none' stops a touch press-and-hold selecting text before the drag starts; the page-wide switch only
          takes over once 'pointerdown' fires.
          -->
        <div
            ref="separator"
            :aria-label="t(TEXT, 'splitter.aria')"
            :aria-valuemax="MAXIMUM_PERCENT"
            :aria-valuemin="MINIMUM_PERCENT"
            :aria-valuenow="Math.round(splitterLeftPanePercent)"
            :class="[
                'group relative flex-1 cursor-col-resize touch-none border-x border-separator transition-colors select-none',
                // The handle is a few pixels wide, so it shows keyboard focus by filling with the focus ring's colour
                // rather than by being ringed. Focus given by the pointer keeps the light grey of hover.
                // 'outline-hidden' rather than 'outline-none': in Tailwind v4 the former keeps an outline in
                // forced-colors mode, where this background change is not rendered and would otherwise leave no
                // indicator at all.
                'hover:bg-separator focus-visible:outline-hidden',
                splitterIsPointerFocused ? 'focus-visible:bg-separator' : 'focus-visible:bg-focus-ring',
                splitterIsDragging && 'bg-separator'
            ]"
            aria-orientation="vertical"
            role="separator"
            tabIndex="0"
            @blur="handleBlur"
            @dblclick="handleDoubleClick"
            @keydown="handleKeyDown"
            @pointercancel="handlePointerCancel"
            @pointerdown="handlePointerDown"
            @pointermove="handlePointerMove"
            @pointerup="handlePointerUp"
        >
            <!-- Widens the grab area equally over both panes without affecting layout. The root's z-index keeps it
                 above them. A splitter's width on each side, so the target is three times what is drawn — a size chosen
                 for the pointer rather than tied to the divider, which is why it repeats the value instead of sharing
                 it. On touch screens a fingertip needs more, so it fills the 16px gutter each side, close to Apple's
                 44pt minimum. -->
            <div class="absolute -inset-x-(--pane-splitter-width) inset-y-0 pointer-coarse:-inset-x-4" />

            <div class="pointer-events-none absolute top-1/2 left-1/2 flex -translate-1/2 flex-col gap-0.75">
                <span
                    v-for="dot in GRIP_DOT_COUNT"
                    :key="dot"
                    :class="[
                        'size-0.75 rounded-full transition-colors',
                        splitterIsDragging ? 'bg-subtle' : 'bg-boundary-hover group-hover:bg-subtle',
                        !splitterIsDragging && (splitterIsPointerFocused ? 'group-focus-visible:bg-subtle' : 'group-focus-visible:bg-surface')
                    ]"
                />
            </div>
        </div>

        <!-- Either side of the grip, pointing the way each one moves the bar. -->
        <button
            :aria-label="t(TEXT, 'moveLeft.aria')"
            :class="[ARROW_BUTTON_CLASS, 'right-full rounded-l-full border-r-0']"
            :disabled="previousPresetPercent === undefined"
            type="button"
            @click="handleMoveLeft"
            @mousedown.prevent
        >
            <ChevronLeftIcon class="size-4 pointer-coarse:size-5" :stroke-width="1.75" />
        </button>
        <button
            :aria-label="t(TEXT, 'moveRight.aria')"
            :class="[ARROW_BUTTON_CLASS, 'left-full rounded-r-full border-l-0']"
            :disabled="nextPresetPercent === undefined"
            type="button"
            @click="handleMoveRight"
            @mousedown.prevent
        >
            <ChevronRightIcon class="size-4 pointer-coarse:size-5" :stroke-width="1.75" />
        </button>
    </div>
</template>
