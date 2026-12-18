<script setup lang="ts">
// Shows the events of the given types that DPUse has recorded about the user's use of the app, newest first, a page at a
// time. Each event opens to show every field kept for it, so nothing recorded is hidden from the user.

// ── External Dependencies & Registrations
import { useAsyncState } from '@vueuse/core';
import { computed, ref, shallowRef } from 'vue';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { sessionIsAuthenticated } from '@/state/session';
import { TEXT } from './ActivityEventList_.json';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { dateLocaleId, localeId, t } from '@/state/locale';
import { retrieveTelemetryPage, type TelemetryEvent, type TelemetryEventTypeId } from '../_telemetryQuery';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface ActivityRow {
    fields: { name: string; value: string }[];
    id: string;
    summaryText: string;
    timeText: string;
    typeLabel: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TYPE_LABEL_KEYS: Partial<Record<string, keyof typeof TEXT>> = {
    error: 'error.label',
    interaction: 'interaction.label',
    page: 'page.label',
    performance: 'performance.label'
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { typeIds } = defineProps<{ typeIds: TelemetryEventTypeId[] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Events ─ Each page is added to the ones already shown. The events stay on screen while the next page is read.
const events = shallowRef<TelemetryEvent[]>([]);
const isLastPage = ref(true);
const retrievalFailure = shallowRef<AppFailure>();
const { executeImmediate: loadPage, isLoading: pageIsLoading } = useAsyncState(
    async (before?: string) => {
        const page = await retrieveTelemetryPage(typeIds, before);
        events.value = before == null ? page.events : [...events.value, ...page.events];
        isLastPage.value = page.isLastPage;
        retrievalFailure.value = undefined;
    },
    undefined,
    {
        onError: (error) => {
            retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your activity.', 'dpuse-app.ActivityEventList.loadPage', { cause: error }));
        },
        resetOnExecute: false
    }
);

const activityRows = computed<ActivityRow[]>(() =>
    events.value.map((event, index) => {
        const typeId = typeof event.typeId === 'string' ? event.typeId : '';
        const typeLabelKey = TYPE_LABEL_KEYS[typeId];
        return {
            fields: constructFields(event),
            id: `${event._time}-${String(index)}`, // Two events can share a time, so the position keeps the id unique.
            summaryText: constructSummaryText(event, typeId),
            timeText: new Intl.DateTimeFormat(dateLocaleId.value, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(event._time)),
            typeLabel: typeLabelKey == null ? typeId : t(TEXT, typeLabelKey)
        };
    })
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetry(): void {
    void loadPage(events.value.at(-1)?._time);
}

function handleShowMore(): void {
    void loadPage(events.value.at(-1)?._time);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Every field the event has a value for. Axiom's own fields, which start with '_', are left out except the time, which
// the row already shows.
function constructFields(event: TelemetryEvent): ActivityRow['fields'] {
    return Object.entries(event)
        .filter(([name, value]) => !name.startsWith('_') && value != null && value !== '')
        .map(([name, value]) => ({ name, value: typeof value === 'object' ? JSON.stringify(value) : String(value as boolean | number | string) }))
        .toSorted((field1, field2) => field1.name.localeCompare(field2.name));
}

function constructSummaryText(event: TelemetryEvent, typeId: string): string {
    switch (typeId) {
        case 'error': {
            const errors = event.errors;
            const message: unknown = Array.isArray(errors) ? (errors[0] as { message?: unknown } | undefined)?.message : undefined;
            return typeof message === 'string' ? message : '';
        }
        case 'performance': {
            const name = typeof event.name === 'string' ? event.name : '';
            const value = typeof event.perfValue === 'number' ? new Intl.NumberFormat(localeId.value, { maximumFractionDigits: 2 }).format(event.perfValue) : '';
            return t(TEXT, 'performance.text', { name, value });
        }
        default:
            return typeof event.url === 'string' ? event.url : '';
    }
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ActivityEventList">
        <p class="text-sm text-muted">{{ t(TEXT, sessionIsAuthenticated ? 'intro.signedIn.text' : 'intro.guest.text') }}</p>

        <BusyBar v-if="pageIsLoading && events.length === 0" />
        <ErrorNotice v-else-if="retrievalFailure && events.length === 0" :failures="[retrievalFailure]" @retry="handleRetry" />
        <p v-else-if="events.length === 0" class="text-sm">{{ t(TEXT, 'none.text') }}</p>

        <!-- Events ─ A native disclosure, so the keyboard and screen readers open each event with no extra code. -->
        <ul v-else class="flex flex-col gap-y-1">
            <li v-for="row in activityRows" :key="row.id">
                <details class="group rounded-md bg-zinc-50 dark:bg-zinc-300/10">
                    <summary class="flex cursor-pointer flex-col rounded-md px-2 py-1 text-sm hover:state-hover focus-visible:-outline-offset-2 active:state-press">
                        <span class="flex gap-x-3">
                            <span class="flex-none font-medium">{{ row.typeLabel }}</span>
                            <span class="min-w-0 flex-1 truncate text-right text-muted">{{ row.timeText }}</span>
                        </span>
                        <span v-if="row.summaryText" class="break-all text-muted">{{ row.summaryText }}</span>
                    </summary>
                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 px-2 pt-1 pb-2 font-mono text-xs">
                        <template v-for="field in row.fields" :key="field.name">
                            <dt class="text-muted">{{ field.name }}</dt>
                            <dd class="break-all">{{ field.value }}</dd>
                        </template>
                    </dl>
                </details>
            </li>
        </ul>

        <!-- Show More ─ A failure after the first page keeps the events on screen and offers the page again here. -->
        <p v-if="retrievalFailure && events.length > 0" class="text-sm text-muted">{{ t(TEXT, 'moreFailed.text') }}</p>
        <div v-if="!isLastPage || (retrievalFailure && events.length > 0)">
            <RectangleButton class="focus-visible:-outline-offset-2" :disabled="pageIsLoading" @click="handleShowMore">{{ t(TEXT, 'showMore.label') }}</RectangleButton>
        </div>
    </div>
</template>
