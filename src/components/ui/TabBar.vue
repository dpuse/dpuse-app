<script setup lang="ts" generic="T extends { id: string; label: string; ariaLabel?: string; isGroupStart?: boolean; to?: RouteLocationRaw; rightAligned?: boolean }">
// ── External Dependencies & Registrations
import type { RouteLocationRaw } from 'vue-router';

// ── Local Framework
import { TAB_CLASSES, TAB_LABEL_CLASSES, TAB_SELECTED_CLASSES, TAB_UNSELECTED_CLASSES } from '@/components/ui/action/action';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ScrollRow from '@/components/ui/scroll/ScrollRow.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const GROUP_START_CLASSES = 'ml-4 after:absolute after:top-1/2 after:-left-2 after:h-4 after:w-px after:-translate-y-1/2 after:bg-separator';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { activeId, isBorderless, items = [] } = defineProps<{
    activeId?: string;
    isBorderless?: boolean; // Leaves out the line under the bar, for a host that draws its own below more content.
    items?: T[];
}>();

defineSlots<{ default?(properties: { item: T }): unknown }>();

defineEmits<{ select: [item: T] }>();
</script>

<template>
    <!-- Links in a 'nav' rather than ARIA tabs, because each item opens its own URL. The caller names the 'nav' with
         'aria-label'. '-mt-1.5' pulls the bar up into the empty space at the bottom of the header above it. Each tab
         pads its label by 6px and draws its bar under the label only, so the tabs need no gap, and the first is pulled
         back to the page edge. A tab that starts a group draws a short line in a wider gap before it. The line is part
         of the tab, not an element of its own, because the row scrolls one child element at a time. -->
    <nav class="-mt-1.5 flex-none" data-region="TabBar">
        <ScrollRow :is-borderless="isBorderless" keep-active-item-in-view row-class="items-center">
            <ActionWrapper
                v-for="item in items"
                :key="item.id"
                :aria-current="activeId === item.id ? 'page' : undefined"
                :aria-label="item.ariaLabel"
                class="py-1.5 first:-ml-1.5"
                :class="[
                    TAB_CLASSES,
                    activeId === item.id ? TAB_SELECTED_CLASSES : TAB_UNSELECTED_CLASSES,
                    item.rightAligned ? 'ml-auto' : '',
                    item.isGroupStart ? GROUP_START_CLASSES : ''
                ]"
                :to="item.to"
                @click="$emit('select', item)"
            >
                <slot :item="item">
                    <div v-if="item.label" class="text-sm" :class="TAB_LABEL_CLASSES" :data-label="item.label">{{ item.label }}</div>
                </slot>
            </ActionWrapper>
        </ScrollRow>
    </nav>
</template>
