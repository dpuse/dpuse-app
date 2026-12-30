<script setup lang="ts" generic="T extends string">
// The legend under an event chart. It is the filter too: selecting an item leaves its events out of the chart and the
// list, or brings them back. An item left out keeps its place and its count, with a line through it.

// ── Local Framework
import type { EventLegendItem } from './activityEvent';
import { t } from '@/state/locale';
import { TEXT } from './EventLegend_.json';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { items } = defineProps<{ items: EventLegendItem<T>[] }>();

const emit = defineEmits<{ toggle: [itemId: T] }>();
</script>

<template>
    <!-- The negative margins cancel the items' padding, so the first dot lines up with the chart's edge and the hover
         fill adds no height. -->
    <div :aria-label="t(TEXT, 'legend.aria')" class="-mx-1.5 -my-0.5 flex flex-wrap gap-x-2 text-sm" data-region="EventLegend" role="group">
        <button
            v-for="item in items"
            :key="item.id"
            :aria-pressed="item.isSelected"
            class="flex items-center gap-x-1.5 rounded-md px-1.5 py-0.5 hover:state-hover active:state-press"
            :data-item="item.id"
            type="button"
            @click="emit('toggle', item.id)"
        >
            <span aria-hidden="true" class="size-2 flex-none rounded-full" :class="item.markClasses" />
            <span :class="{ 'line-through': !item.isSelected }"
                >{{ item.label }}{{ ' ' }}<span class="text-muted tabular-nums">{{ item.countText }}</span></span
            >
        </button>
    </div>
</template>
