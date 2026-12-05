<script setup lang="ts">
// ── External Dependencies & Registrations
import { type RouteLocationRaw, RouterLink } from 'vue-router';

// ── Local Framework
import type { ButtonType } from './action';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

interface Properties {
    disabled?: boolean; // Only applies to buttons and not passed through to RouterLinks (anchors). Currently no RouterLinks require it.
    to?: RouteLocationRaw;
    type?: ButtonType;
}
const { disabled, to, type = 'button' } = defineProps<Properties>();
defineSlots<{ default?: () => unknown }>();
</script>

<template>
    <RouterLink
        v-if="to"
        class="transition-[background-color,border-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50"
        data-region="ActionWrapper"
        :to
    >
        <slot />
    </RouterLink>
    <button
        v-else
        class="transition-[background-color,border-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:opacity-50"
        data-region="ActionWrapper"
        :disabled
        :type
    >
        <slot />
    </button>
</template>
