<script setup lang="ts">
// Names a group of items in the manage dialog's sidebar. It looks as a group label in the app's option lists does:
// small and muted, with a line above it that divides its group from the one before. The first label has no line. The
// label starts where the items' labels do, under the section's name, and the line is as wide as an item's fill.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { label } = defineProps<{ label: string }>();
</script>

<template>
    <h4 class="mx-2 mt-2 truncate border-t border-separator pt-2 pr-2 pb-1 pl-9 text-xs font-medium text-muted first:mt-0 first:border-t-0 first:pt-1">{{ label }}</h4>
</template>
