<script setup lang="ts">
// ── External Dependencies & Registrations
import { PlusIcon } from '@lucide/vue';

import { t } from '@/state/locale';
import { TEXT } from './EmptyPlaceholder_.json';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

defineProps<{
    messageItemLabel: string;
    descriptionItemLabel: string; // The new item with its article, e.g. 'a new connection', because Spanish needs 'una nueva' or 'un nuevo' to match.
    actionItemLabel: string;
}>();
defineEmits<{ add: [] }>();
</script>

<template>
    <div class="mt-[7.5vh] text-center" data-region="EmptyPlaceholder">
        <!-- The icon has the size and the 1.5px lines of the pointer in 'SelectPlaceholder', which can show in the detail
             pane beside this one, so the two read as a pair. -->
        <svg class="mx-auto size-10 text-subtle" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path
                vector-effect="non-scaling-stroke"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.5"
                d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
            />
        </svg>
        <!-- A level-two heading, because the placeholder stands directly under the page's title, with no section heading
             between them. -->
        <h2 class="mt-3 text-sm font-semibold text-content">{{ t(TEXT, 'empty.title', { label: messageItemLabel }) }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t(TEXT, 'empty.text', { label: descriptionItemLabel }) }}</p>
        <!-- 'contain-inline-size' keeps the label's full width out of the width the scroll area grows to fit, so the
             button can only be as wide as the pane. -->
        <div class="mt-6 contain-inline-size">
            <!-- Add ─ The same action as the page's floating add pill, with its icon, but styled as a button in the page
                 because nothing floats here. Its label stays on one line, because a short label split over two lines
                 reads badly, and a label too long for the pane ends in an ellipsis. -->
            <RectangleButton class="inline-flex max-w-full items-center gap-x-1.5" variant="primary" @click="$emit('add')">
                <PlusIcon aria-hidden="true" class="-ml-0.5 size-5 flex-none" :stroke-width="1.5" />
                <span class="min-w-0 truncate">{{ t(TEXT, 'create.label', { label: actionItemLabel }) }}</span>
            </RectangleButton>
        </div>
    </div>
</template>
