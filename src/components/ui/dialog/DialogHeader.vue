<script setup lang="ts">
// ── External Dependencies & Registrations
import type { Component } from 'vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { icon, title } = defineProps<{
    icon?: Component; // Drawn before the title, e.g. the icon of the control that opened the dialog.
    title: string;
}>();
</script>

<template>
    <div class="flex items-center justify-start gap-x-2 border-b border-separator p-4 text-lg font-light" data-region="DialogHeader">
        <component :is="icon" v-if="icon" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
        {{ title }}
    </div>
</template>
