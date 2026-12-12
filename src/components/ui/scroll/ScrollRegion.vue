<script setup lang="ts">
// ── External Dependencies & Registrations
import { Maximize2Icon } from '@lucide/vue';
import { computed, inject, ref, useId, useTemplateRef } from 'vue';
import { useResizeObserver, useScroll } from '@vueuse/core';

// ── Local Framework
import { scrollRegionExpandTargetKey } from './scrollRegion';
import { t } from '@/state/locale';
import { TEXT } from './ScrollRegion_.json';

// ── Static Components
import Dialog from '@/components/ui/dialog/Dialog.vue';
import IconButton from '@/components/ui/action/IconButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Holds content that can be wider than its space, such as a table, and scrolls it sideways. The frame stays fixed, so
// the edges of the scroll area are always visible. A fade inside the frame shows that a side has more to scroll to.
// It is flat, matching the background, because a darker shadow reads as depth and distracts. The region takes keyboard
// focus while it can scroll, so it can be scrolled with the arrow keys, and is named for screen readers.
const { isExpandable, isLabelShown, label } = defineProps<{
    isExpandable?: boolean; // Offers a button that shows the content in a dialog as wide as the screen.
    isLabelShown?: boolean; // Shows the label as a title above the frame, where a table's own caption cannot go.
    label: string; // Names the region and its table for screen readers.
}>();

defineSlots<{
    default(properties: { labelId: string }): unknown; // 'labelId' names a table after the label, through 'aria-labelledby'.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const contentElement = useTemplateRef<HTMLDivElement>('content');
const dialogIsOpen = ref(false);
const expandTargetElement = inject(scrollRegionExpandTargetKey, null); // The heading row around the region, when it has one.
const labelId = useId();
const scrollElement = useTemplateRef<HTMLDivElement>('scroller');

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

const { arrivedState, measure } = useScroll(scrollElement);

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const expandButtonIsInHeading = computed(() => expandTargetElement?.value != null);
const scrollElementCanScroll = computed(() => !arrivedState.left || !arrivedState.right);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

useResizeObserver([scrollElement, contentElement], measure); // A narrower space or wider content hides more without a scroll.

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleExpand(): void {
    dialogIsOpen.value = true;
}

function handleCloseDialog(): void {
    dialogIsOpen.value = false;
}
</script>

<template>
    <!-- 'contain-inline-size' keeps a wide table from widening the document around it. Without it, a scroll area that
         grows to fit its content, such as 'ScrollArea', stretches the whole page to the table's width, so text beside it
         runs off screen. The region still fills its parent's width. -->
    <div class="contain-inline-size" data-region="ScrollRegion">
        <!-- Only as wide as the frame, so an expand button in this row sits at the frame's right edge. -->
        <div class="w-fit max-w-full">
            <div class="flex items-end justify-between gap-x-2" :class="{ 'mb-2': isLabelShown, 'mb-1': !isLabelShown && isExpandable && !expandButtonIsInHeading }">
                <!-- Label ─ Hidden from view, but still read, when something else on screen already names the content. A
                     hidden caption inside a table would do the same, but it stops Chromium merging the borders under the
                     header row. -->
                <div :id="labelId" :class="isLabelShown ? 'text-sm font-medium text-emphasis' : 'sr-only'">{{ label }}</div>

                <!-- Expand Button ─ Moved into the heading row around the region when there is one, so it sits beside the
                     heading that names the content. Disabled while all the content is in view, because a dialog would
                     show nothing more. -->
                <Teleport :disabled="!expandButtonIsInHeading" :to="expandTargetElement">
                    <IconButton
                        v-if="isExpandable"
                        :accessible-label="t(TEXT, 'expand.aria', { label })"
                        class="ml-auto flex-none"
                        data-region="ScrollRegionExpand"
                        :disabled="!scrollElementCanScroll"
                        size="sm"
                        @click="handleExpand"
                    >
                        <Maximize2Icon aria-hidden="true" :stroke-width="1.5" />
                    </IconButton>
                </Teleport>
            </div>

            <!-- Frame ─ Only as wide as its content, up to the space it has. -->
            <div class="relative w-fit max-w-full border border-separator">
                <!-- 'overscroll-x-none' stops a swipe that reaches either end from moving the page, for example going back a
                 page. -->
                <div
                    ref="scroller"
                    :aria-labelledby="labelId"
                    class="overflow-x-auto overscroll-x-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"
                    role="region"
                    :tabindex="scrollElementCanScroll ? 0 : undefined"
                >
                    <!-- A table keeps separate borders, and each cell draws only its right and bottom lines. Collapsed borders
                     are split between the two cells that share them, and WebKit rounds each half up, so on a high-density
                     screen such as an iPhone the inner lines come out thicker than the frame. The last column and last row
                     draw no outer line, because the frame draws it and the fades would cover it. -->
                    <div
                        ref="content"
                        class="w-fit [&_table]:border-separate [&_table]:border-spacing-0 [&_tbody>tr:last-child>*]:border-b-0 [&_tr>*]:border-t-0 [&_tr>*]:border-l-0 [&_tr>*:last-child]:border-r-0"
                    >
                        <slot :label-id="labelId" />
                    </div>
                </div>

                <!-- Fades ─ Inside the frame's borders, so the borders always show. Outside the scroller, so they stay at its
                 edges while the content moves under them. -->
                <div v-if="!arrivedState.left" aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r from-surface to-transparent" />
                <div v-if="!arrivedState.right" aria-hidden="true" class="pointer-events-none absolute inset-y-0 right-0 w-6 bg-linear-to-l from-surface to-transparent" />
            </div>
        </div>

        <!-- Dialog ─ The same content in a region of its own, so content wider than the screen still scrolls. The dialog
             stays mounted, so closing it returns focus to the expand button. Its body is there only while it is open, so
             the content is on the page once the rest of the time. -->
        <Dialog v-if="isExpandable" is-centred :is-open="dialogIsOpen" max-width="calc(100vw - 3rem)" sizing="reserved" :title="label" @close="handleCloseDialog">
            <div v-if="dialogIsOpen" class="min-h-0 flex-1 overflow-y-auto p-4">
                <ScrollRegion v-slot="{ labelId: dialogLabelId }" :label="label">
                    <slot :label-id="dialogLabelId" />
                </ScrollRegion>
            </div>
        </Dialog>
    </div>
</template>
