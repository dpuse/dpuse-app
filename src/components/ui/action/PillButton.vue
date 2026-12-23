<script setup lang="ts">
// ── External Dependencies & Registrations
import type { Component } from 'vue';

// ── Local Framework
import { PILL_CLASSES, PILL_FILL_CLASSES } from './action';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

interface Properties {
    icon: Component;
    iconIsLeading?: boolean;
    label: string;
}
const { icon, iconIsLeading, label } = defineProps<Properties>();
</script>

<template>
    <ActionWrapper
        class="absolute right-6 bottom-(--safe-bottom-offset) inline-flex h-10 items-center gap-x-1 shadow-md max-[20rem]:px-2.5"
        :class="[PILL_CLASSES, PILL_FILL_CLASSES, iconIsLeading ? 'pr-4 pl-3' : 'pr-3 pl-4']"
        data-region="PillButton"
    >
        <component :is="icon" v-if="iconIsLeading" class="size-5" :stroke-width="1.5" />
        <!-- Label ─ On a window under 320px the pill shows its icon alone, so it covers less of the content. The label
             stays for screen readers. -->
        <span class="text-sm max-[20rem]:sr-only">{{ label }}</span>
        <component :is="icon" v-if="!iconIsLeading" class="size-5" :stroke-width="1.5" />
    </ActionWrapper>
</template>
