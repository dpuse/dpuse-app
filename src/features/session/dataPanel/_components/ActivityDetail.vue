<script setup lang="ts">
// One kind of the user's activity: the events recorded for it, and for performance the average of each web vital first.

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ActivityDetail_.json';
import type { ActivityId, TelemetryEventTypeId } from '../_telemetryQuery';

// ── Static Components
import ActivityEventList from './ActivityEventList.vue';
import WebVitalSummary from './WebVitalSummary.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const EVENT_TYPE_IDS: Record<ActivityId, TelemetryEventTypeId[]> = {
    actions: ['interaction', 'page'],
    errors: ['error'],
    performance: ['performance']
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { activityId } = defineProps<{ activityId: ActivityId }>();
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ActivityDetail">
        <template v-if="activityId === 'performance'">
            <WebVitalSummary />
            <h3 class="border-b border-separator pb-1 text-sm font-semibold text-emphasis">{{ t(TEXT, 'measurements.label') }}</h3>
        </template>
        <ActivityEventList :type-ids="EVENT_TYPE_IDS[activityId]" />
    </div>
</template>
