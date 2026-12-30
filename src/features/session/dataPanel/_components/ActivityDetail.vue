<script setup lang="ts">
// One analysis of the user's usage history: for performance, the figures for each web vital. The events themselves are
// listed apart, in the usage history.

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
