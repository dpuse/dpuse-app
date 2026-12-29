<script setup lang="ts">
// One kind of the user's activity, made sense of: for performance, the figures for each web vital. A kind with nothing
// worked out for it yet shows nothing. The events themselves are listed apart, under the service that stores them.

// ── Local Framework
import type { ActivityId } from '../_telemetryQuery';

// ── Static Components
import WebVitalSummary from './WebVitalSummary.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { activityId } = defineProps<{ activityId: ActivityId }>();
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ActivityDetail">
        <WebVitalSummary v-if="activityId === 'performance'" />
    </div>
</template>
