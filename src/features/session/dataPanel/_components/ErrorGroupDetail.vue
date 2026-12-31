<script lang="ts">
// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A group of errors, ready to show.
export interface ErrorGroupItem {
    countText: string;
    errors: ErrorGroupError[];
    firstTimeText: string;
    id: string;
    label: string;
    lastTimeText: string;
    status: { color?: 'danger' | 'success' | 'warning'; label: string; text: string };
    summaryText: string;
}
</script>

<script setup lang="ts">
// One problem the user met: where its fix stands, how often it happened to them, and the errors behind the latest time.

// ── External Dependencies & Registrations
import { inject, ref } from 'vue';

// ── Local Framework
import type { ErrorGroupError } from '../_telemetryQuery';
import { gridDetailIsSheetKey } from '@/components/ui/grid/gridDetail';
import { t } from '@/state/locale';
import { TEXT } from './ErrorGroupDetail_.json';

// ── Static Components
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import Tag from '@/components/ui/Tag.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { errorGroupItem } = defineProps<{ errorGroupItem: ErrorGroupItem }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A sheet's handle and close button float over the top of the detail, so the detail starts lower there to clear them.
const detailIsSheet = inject(gridDetailIsSheetKey, ref(false));
</script>

<template>
    <ScrollArea class="h-full" data-region="ErrorGroupDetail" :scroll-area-padding-bottom="24" :scroll-area-padding-left="16">
        <div class="flex flex-col gap-y-3 text-sm" :class="detailIsSheet ? 'pt-9' : 'pt-4'">
            <h3 class="font-medium wrap-anywhere">{{ errorGroupItem.label }}</h3>
            <div class="flex flex-col items-start gap-y-1">
                <Tag :color="errorGroupItem.status.color" :text="errorGroupItem.status.label" />
                <p>{{ errorGroupItem.status.text }}</p>
            </div>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
                <dt class="text-muted">{{ t(TEXT, 'count.label') }}</dt>
                <dd>{{ errorGroupItem.countText }}</dd>
                <dt class="text-muted">{{ t(TEXT, 'firstTime.label') }}</dt>
                <dd>{{ errorGroupItem.firstTimeText }}</dd>
                <dt class="text-muted">{{ t(TEXT, 'lastTime.label') }}</dt>
                <dd>{{ errorGroupItem.lastTimeText }}</dd>
            </dl>

            <!-- Errors ─ An error is often caused by another, so each is listed with the one that caused it after it. An
                 error raised outside DPUse has no place in its code to show, so its name stands in. -->
            <h4 class="mt-2 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'errors.label') }}</h4>
            <p v-if="errorGroupItem.errors.length > 1" class="text-muted">{{ t(TEXT, 'errors.text') }}</p>
            <ol class="flex flex-col gap-y-2">
                <li v-for="(error, index) in errorGroupItem.errors" :key="index" class="flex flex-col">
                    <span class="wrap-anywhere">{{ error.message }}</span>
                    <span class="font-mono text-xs break-all text-muted">{{ error.locator === '' ? error.name : error.locator }}</span>
                </li>
            </ol>
        </div>
    </ScrollArea>
</template>
