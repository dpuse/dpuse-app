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
            <!-- Group Label ─ The line is above it, so it sits on the measurements it names. '-mb-3' takes back most
                 of the column's gap for the same reason. -->
            <h3 class="-mb-3 border-t border-separator pt-2 text-xs font-medium text-muted">{{ t(TEXT, 'measurements.label') }}</h3>
        </template>
        <ActivityEventList :type-ids="EVENT_TYPE_IDS[activityId]" />
    </div>
</template>
