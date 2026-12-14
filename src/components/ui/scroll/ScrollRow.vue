<script setup lang="ts">
// ── External Dependencies & Registrations
import { ChevronLeftIcon, ChevronRightIcon } from '@lucide/vue';
import { onMounted, onUpdated, ref, shallowRef, useTemplateRef } from 'vue';
import { useEventListener, useResizeObserver } from '@vueuse/core';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ScrollRow_.json';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The width of an arrow button in pixels: 20px of padding plus a 20px icon. Update it if the button's classes change.
// The arrows use it to stop an item clear of the arrow. The row also uses it as scroll padding, so an item reached with
// the keyboard stops clear of the arrow too.
const ARROW_BUTTON_WIDTH = 40;

// The part of an arrow button that hides what is under it, in pixels: the 20px icon and 4px of padding at the edge.
// The rest of the button is a fade that you can still see through, so an item under only the fade counts as visible.
const ARROW_COVER_WIDTH = 24;

// Marks the active item, or an element inside it.
const ACTIVE_ITEM_SELECTOR = '[aria-selected="true"], [aria-current="step"]';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const {
    arrowAlignClass = 'items-center py-2',
    isBorderless,
    itemSelector,
    keepActiveItemInView,
    rowClass,
    rowTag = 'div'
} = defineProps<{
    arrowAlignClass?: string; // Where the arrow sits in the row's height. Centred by default; e.g. 'items-start pt-1' for two-line items.
    isBorderless?: boolean; // Leaves out the bottom line, for a host that draws its own below more content.
    itemSelector?: string; // Finds the items inside the row's children, for items grouped in their own elements. The row's children are the items by default.
    keepActiveItemInView?: boolean; // Scrolls the active item into view when the row first shows and whenever it changes.
    rowClass?: string; // Extra classes for the row, such as the gap between items.
    rowTag?: 'div' | 'ol'; // 'ol' for items in a set order, such as steps. Each item must then be an 'li'.
}>();

defineSlots<{
    // The items. Each one must be its own element, or one that 'itemSelector' finds, because the arrows scroll one item
    // at a time. Mark the active item,
    // or an element inside it, with 'aria-selected="true"' or 'aria-current="step"' so 'keepActiveItemInView' can find it.
    default(): unknown;
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const revealedActiveItem = shallowRef<HTMLElement>(); // The active item last scrolled into view, so it only scrolls again when it changes.
const revealedRowScrollWidth = ref(0); // The row's content width when the active item was last scrolled into view, so it scrolls again when the items move.
const rowCanScrollLeft = ref(false);
const rowCanScrollRight = ref(false);
const rowElement = useTemplateRef<HTMLElement>('row');

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

onMounted(() => {
    updateScrollState();
    revealActiveItem('instant');
    // Web fonts can finish loading after the row first shows, which changes the width of the items, so check again then.
    void document.fonts.ready.then(() => {
        updateScrollState();
        revealedActiveItem.value = undefined;
        revealActiveItem('instant');
    });
});

// The items can change without the row changing size, for example when an item is added, the language changes or a
// different item becomes active. This runs after the change is on screen.
onUpdated(() => {
    updateScrollState();
    revealMovedActiveItem('smooth');
});

// A resize can switch the items between their long and short labels, which moves the active item.
useResizeObserver(rowElement, () => {
    updateScrollState();
    revealMovedActiveItem('instant');
});

// The row listens for clicks and focus on the items inside it, which are the real buttons and links. The listeners are
// added here because a click listener on the row itself in the template is flagged as a control with no keyboard
// support. Focus covers the keyboard: tabbing to an item scrolls it into view too.
useEventListener(rowElement, ['click', 'focusin'], handleRevealItem);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// An item that is clicked or reached with the keyboard scrolls into view if it is not fully in view.
function handleRevealItem(event: Event): void {
    const row = rowElement.value;
    if (!row || !(event.target instanceof Node)) return;
    const target = event.target;
    const item = listItems(row).find((child) => child.contains(target));
    if (item) revealItem(row, item);
}

function handleScroll(): void {
    updateScrollState();
}

function handleScrollRow(direction: 'left' | 'right'): void {
    const row = rowElement.value;
    if (!row) return;
    const item = findHiddenItem(row, direction);
    if (item) revealItem(row, item);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Finds the nearest item on the given side that is partly or completely hidden. An item counts as hidden when any of
// its text or icons is under the solid part of the arrow button or past the edge of the row.
function findHiddenItem(row: HTMLElement, direction: 'left' | 'right'): HTMLElement | undefined {
    const rowBox = row.getBoundingClientRect();
    const items = listItems(row);

    // Each check allows 1px, because item positions can be fractions of a pixel.
    if (direction === 'right') {
        const visibleRight = rowBox.right - ARROW_COVER_WIDTH;
        return items.find((item) => measureItemContent(item).right > visibleRight + 1);
    }
    const visibleLeft = rowBox.left + ARROW_COVER_WIDTH;
    return items.findLast((item) => measureItemContent(item).left < visibleLeft - 1);
}

// Measures the left and right edges of an item's text and icons. Empty padding is left out, so an item whose empty
// edge is under an arrow button still counts as visible. Text and icons that are not on screen are left out too:
// hidden ones measure as an empty box at the page's left edge, and screen-reader-only ('sr-only') text measures at its
// full unclipped width, running far past the item. Either would make an item that is in view look hidden.
function measureItemContent(item: HTMLElement): { left: number; right: number } {
    const boxes: DOMRect[] = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(item, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
        node instanceof Element && node.classList.contains('sr-only') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    );
    let node = walker.nextNode();
    while (node) {
        let box: DOMRect | undefined;
        if (node instanceof Text && node.data.trim() !== '') {
            range.selectNodeContents(node);
            box = range.getBoundingClientRect();
        } else if (node instanceof SVGSVGElement) {
            box = node.getBoundingClientRect();
        }
        if (box && (box.width > 0 || box.height > 0)) boxes.push(box);
        node = walker.nextNode();
    }
    return boxes.length === 0
        ? item.getBoundingClientRect() // An item with no visible text or icons is measured as a whole.
        : { left: Math.min(...boxes.map((box) => box.left)), right: Math.max(...boxes.map((box) => box.right)) };
}

function listItems(row: HTMLElement): HTMLElement[] {
    return itemSelector == null ? ([...row.children] as HTMLElement[]) : [...row.querySelectorAll<HTMLElement>(itemSelector)];
}

// Scrolls just far enough for the item to be fully in view. Where an arrow button is showing, the item stops clear of
// the whole button, including its fade.
// Scrolls the active item into view if it has changed since it was last scrolled into view.
function revealActiveItem(behavior: ScrollBehavior): void {
    const row = rowElement.value;
    if (!keepActiveItemInView || !row) return;
    const activeItem = listItems(row).find((item) => item.matches(ACTIVE_ITEM_SELECTOR) || item.querySelector(ACTIVE_ITEM_SELECTOR) !== null);
    if (!activeItem || activeItem === revealedActiveItem.value) return;
    revealedActiveItem.value = activeItem;
    revealedRowScrollWidth.value = row.scrollWidth;
    revealItem(row, activeItem, behavior);
}

// Scrolls the active item into view again when the items have changed width since it was last scrolled into view, for
// example when an earlier item's label grows once its data loads after a page reload. A change that leaves the widths
// alone keeps wherever the user has scrolled to.
function revealMovedActiveItem(behavior: ScrollBehavior): void {
    const row = rowElement.value;
    if (row && row.scrollWidth !== revealedRowScrollWidth.value) revealedActiveItem.value = undefined;
    revealActiveItem(behavior);
}

function revealItem(row: HTMLElement, item: HTMLElement, behavior: ScrollBehavior = 'smooth'): void {
    const itemBox = item.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const visibleLeft = rowBox.left + (rowCanScrollLeft.value ? ARROW_BUTTON_WIDTH : 0);
    const visibleRight = rowBox.right - (rowCanScrollRight.value ? ARROW_BUTTON_WIDTH : 0);

    // Each check allows 1px, because item positions can be fractions of a pixel.
    if (itemBox.left < visibleLeft - 1) scrollRowTo(row, row.scrollLeft + itemBox.left - visibleLeft, behavior);
    else if (itemBox.right > visibleRight + 1) scrollRowTo(row, row.scrollLeft + itemBox.right - visibleRight, behavior);
}

// Clamped to the row's ends, because clearing the arrow for the first or last item asks for a position past the end.
// Desktop browsers clamp that themselves, but iOS Safari scrolls into the bounce area and stays there until touched.
function scrollRowTo(row: HTMLElement, left: number, behavior: ScrollBehavior): void {
    row.scrollTo({ behavior, left: Math.min(Math.max(left, 0), row.scrollWidth - row.clientWidth) });
}

function updateScrollState(): void {
    const row = rowElement.value;
    if (!row) return;
    // An arrow shows only when the row can scroll that way and an item is hidden on that side. Otherwise a click could
    // move the row by only a few pixels, which looks like nothing happened.
    // The right check allows 1px, because the row's scroll position can be a fraction of a pixel short of the end.
    rowCanScrollLeft.value = row.scrollLeft > 0 && findHiddenItem(row, 'left') !== undefined;
    rowCanScrollRight.value = row.scrollLeft + row.clientWidth < row.scrollWidth - 1 && findHiddenItem(row, 'right') !== undefined;
}
</script>

<template>
    <div class="relative flex" data-region="ScrollRow">
        <!-- 'overscroll-x-none' stops a swipe that reaches either end from moving the page, for example going back a page.
             The scrollbar is hidden because the arrow buttons replace it. People can still swipe to scroll. -->
        <component
            :is="rowTag"
            ref="row"
            class="flex min-w-0 flex-1 scrollbar-none overflow-x-auto overscroll-x-none px-page focus-visible:-outline-offset-2"
            :class="[rowClass, { 'border-b border-separator': !isBorderless }]"
            :style="{ scrollPaddingInline: `${ARROW_BUTTON_WIDTH}px` }"
            @scroll="handleScroll"
        >
            <slot />
        </component>

        <!-- 'bottom-px' leaves out the row's 1px bottom border, if it has one, so each arrow is centred on the items. -->
        <button
            v-if="rowCanScrollLeft"
            :aria-label="t(TEXT, 'scrollLeft.aria')"
            class="absolute top-0 left-0 flex bg-linear-to-r from-surface to-transparent pr-4 pl-1"
            :class="[arrowAlignClass, isBorderless ? 'bottom-0' : 'bottom-px']"
            type="button"
            @click="handleScrollRow('left')"
        >
            <ChevronLeftIcon class="size-5 rounded-full text-content hover:state-hover" :stroke-width="1.5" />
        </button>

        <button
            v-if="rowCanScrollRight"
            :aria-label="t(TEXT, 'scrollRight.aria')"
            class="absolute top-0 right-0 flex bg-linear-to-l from-surface to-transparent pr-1 pl-4"
            :class="[arrowAlignClass, isBorderless ? 'bottom-0' : 'bottom-px']"
            type="button"
            @click="handleScrollRow('right')"
        >
            <ChevronRightIcon class="size-5 rounded-full text-content hover:state-hover" :stroke-width="1.5" />
        </button>
    </div>
</template>
