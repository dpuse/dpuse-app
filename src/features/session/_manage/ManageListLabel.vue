<script setup lang="ts">
// Names a group of items in the manage dialog's sidebar.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { label } = defineProps<{ label: string }>();
</script>

<template>
    <h4 class="truncate pt-3 pr-4 pb-1 pl-11 text-xs font-medium text-muted first:pt-1">{{ label }}</h4>
</template>
