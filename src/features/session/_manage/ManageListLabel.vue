<script setup lang="ts">
// Names a group of items in the manage dialog's sidebar. It looks as a group label in the app's option lists does: dark and
// underlined. The label and its line start where the items' labels do, under the section's name.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { label } = defineProps<{ label: string }>();
</script>

<template>
    <h4 class="mr-2 mb-1 ml-11 truncate border-b border-separator pt-3 pr-2 pb-1 text-xs font-semibold text-emphasis first:pt-1">{{ label }}</h4>
</template>
