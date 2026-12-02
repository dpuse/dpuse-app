<script setup lang="ts">
// A bar split into coloured segments, each as wide as its share of the total, such as the kinds of value in a column or
// the parts of a duration. A segment with nothing to show takes no space, and every other keeps a minimum width, so a
// small share is still seen. The caller sets the bar's size and corners. The bar is hidden from screen readers, because
// its colours alone do not say what the segments are, so the caller names the counts in words.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { segments } = defineProps<{
    segments: { colorClass: string; count: number; id: string }[];
}>();
</script>

<template>
    <span aria-hidden="true" class="flex gap-px overflow-hidden" data-region="SegmentBar">
        <span
            v-for="segment in segments.filter(({ count }) => count > 0)"
            :key="segment.id"
            class="min-w-0.5 basis-0"
            :class="segment.colorClass"
            :style="{ flexGrow: segment.count }"
        />
    </span>
</template>
