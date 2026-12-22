<script setup lang="ts">
// ── Static Components
import MousePointerClickRotatedIcon from '@/components/icons/MousePointerClickRotatedIcon.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

interface Properties {
    message: string;
}
const { message } = defineProps<Properties>();
</script>

<template>
    <!-- The pointer is rotated to point left, towards the list it asks the user to choose from. It is larger and paler
         than a control icon, because it marks an empty area rather than something to select, and its stroke is set so
         its lines are about 1.5px at this size. -->
    <div class="flex max-w-xs flex-col items-center gap-3 text-center text-sm text-muted" data-region="SelectPlaceholder">
        <MousePointerClickRotatedIcon class="size-10 flex-none text-subtle" :stroke-width="0.75" aria-hidden="true" />
        <p>{{ message }}</p>
    </div>
</template>
