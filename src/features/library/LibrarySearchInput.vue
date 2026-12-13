<script setup lang="ts">
// ── External Dependencies & Registrations
import { useTemplateRef } from 'vue';
import { SearchIcon, XIcon } from '@lucide/vue';

import { t } from '@/state/locale';
import { TEXT } from './LibrarySearchInput_.json';

// ── Local Framework
import { useLibrary } from '@/features/library/_library';

// ── Static Components
import IconButton from '@/components/ui/action/IconButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { resultsAreListed, resultsElementId, selectedResultElementId } = defineProps<{
    resultsAreListed: boolean;
    resultsElementId: string; // The id of the list of results, which the field controls.
    selectedResultElementId: string | undefined; // The id of the selected result, which Enter opens.
}>();

const emit = defineEmits<{ close: []; moveResult: [step: -1 | 1]; openResult: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { query } = useLibrary();

const inputElement = useTemplateRef<HTMLInputElement>('inputElement');

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Focus returns to the field rather than being dropped on the button that has just disappeared.
function handleClear(): void {
    query.value = '';
    inputElement.value?.focus();
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The field is opened from a button in the library's header, which then puts the cursor in it.
defineExpose({
    focus: (): void => {
        inputElement.value?.focus();
    }
});
</script>

<template>
    <div class="relative" data-region="LibrarySearchInput">
        <!-- Leading, and decorative: the magnifier says what the field is, which the field's own label already says to
             anyone not reading the screen. An icon at the other end would read as a submit, and there is nothing to
             submit — results follow the query as it is typed. -->
        <SearchIcon aria-hidden="true" class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-subtle" :stroke-width="1.75" />

        <!-- 34px tall, as the trail's row above it is, so the rows of the library's toolbar keep one height.
             An 'input' rather than a textarea: one line of value, announced as one. The field is the combobox of the
             list of results: the arrow keys move the selected result and Enter opens it, while the cursor stays here.
             'prevent' stops the arrow keys also moving the cursor to the start or end of the query.
             The webkit pseudo-element is the clear control 'type="search"' brings with it, suppressed so it does not
             sit beside the button below rather than instead of it. -->
        <input
            ref="inputElement"
            v-model="query"
            :aria-activedescendant="selectedResultElementId"
            aria-autocomplete="list"
            :aria-controls="resultsAreListed ? resultsElementId : undefined"
            :aria-expanded="resultsAreListed"
            :aria-label="t(TEXT, 'search.aria')"
            class="w-full rounded-lg border border-boundary bg-surface py-1.5 pr-8 pl-9 text-sm text-muted placeholder:text-subtle focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-focus-ring [&::-webkit-search-cancel-button]:appearance-none"
            enterkeyhint="search"
            :placeholder="t(TEXT, 'search.placeholder')"
            role="combobox"
            type="search"
            @keydown.down.prevent="emit('moveResult', 1)"
            @keydown.enter="emit('openResult')"
            @keydown.escape="emit('close')"
            @keydown.up.prevent="emit('moveResult', -1)"
        />

        <IconButton
            v-if="query.length > 0"
            :accessible-label="t(TEXT, 'clear.aria')"
            class="absolute top-1/2 right-1.5 -translate-y-1/2"
            shape="round"
            size="sm"
            @click="handleClear"
        >
            <XIcon class="size-3.5!" :stroke-width="2" />
        </IconButton>
    </div>
</template>
