<script setup lang="ts">
// One stored event in full: its type, its time and every field kept for it, so nothing recorded is hidden from the user.

// ── External Dependencies & Registrations
import { inject, ref } from 'vue';

// ── Local Framework
import { gridDetailIsSheetKey } from '@/components/ui/grid/gridDetail';
import { t } from '@/state/locale';
import { TEXT } from './ActivityEventDetail_.json';
import { type ActivityEvent, TONE_LABEL_CLASSES, TONE_MARK_CLASSES } from './activityEvent';

// ── Static Components
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { activityEvent } = defineProps<{ activityEvent: ActivityEvent }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A sheet's handle and close button float over the top of the detail, so the detail starts lower there to clear them.
const detailIsSheet = inject(gridDetailIsSheetKey, ref(false));
</script>

<template>
    <ScrollArea class="h-full" data-region="ActivityEventDetail" :scroll-area-padding-bottom="24" :scroll-area-padding-left="16">
        <div class="flex flex-col gap-y-3 text-sm" :class="detailIsSheet ? 'pt-9' : 'pt-4'">
            <div>
                <h3 class="flex items-center gap-x-2" :class="TONE_LABEL_CLASSES[activityEvent.toneId] || 'font-medium'">
                    <span aria-hidden="true" class="size-2 flex-none rounded-full" :class="TONE_MARK_CLASSES[activityEvent.toneId]" />
                    {{ activityEvent.typeLabel }}
                </h3>
                <p class="text-muted">{{ activityEvent.timeText }}</p>
            </div>

            <!-- Fields ─ Names and values have no spaces to wrap at, so they break anywhere. -->
            <h4 class="border-t border-separator pt-2 text-xs font-medium text-muted">{{ t(TEXT, 'fields.label') }}</h4>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-mono text-xs">
                <template v-for="field in activityEvent.fields" :key="field.name">
                    <dt class="text-muted">{{ field.name }}</dt>
                    <dd class="break-all">{{ field.value }}</dd>
                </template>
            </dl>
        </div>
    </ScrollArea>
</template>
