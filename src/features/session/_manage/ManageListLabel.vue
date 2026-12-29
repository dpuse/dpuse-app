<script setup lang="ts">
// Names a group of items in the manage dialog's sidebar. It looks as a group label in the app's option lists does:
// small and semibold, with a line above it that divides its group from the one before. The first label has no
// line. The label and its line start where the items' labels do, under the section's name, so the groups read as part of the
// section. The line ends where an item's fill does.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { label } = defineProps<{ label: string }>();
</script>

<template>
    <h4 class="mt-2 mr-2 ml-11 truncate border-t border-separator pt-2 pr-2 pb-1 group-label first:mt-0 first:border-t-0 first:pt-1">{{ label }}</h4>
</template>
