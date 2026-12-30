<script setup lang="ts">
// ── External Dependencies & Registrations
import { useTemplateRef } from 'vue';
import { LayoutListIcon, SearchIcon, XIcon } from '@lucide/vue';

import { t } from '@/state/locale';
import { TEXT } from './LibrarySearchInput_.json';

// ── Local Framework
import { librarySearchPreviewsAreShown, useLibrary } from '@/features/library/_library';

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

// Focus returns to the field, as it does after a clear, so the user can go on typing or move through the results.
function handleTogglePreviews(): void {
    librarySearchPreviewsAreShown.value = !librarySearchPreviewsAreShown.value;
    inputElement.value?.focus();
}

// Focus returns to the field, because an empty field disables the button, and a disabled button cannot keep focus.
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
        <SearchIcon aria-hidden="true" class="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted" :stroke-width="1.75" />

        <!-- 32px tall with the look of 'ComboboxInput', so the app's search fields match. The right padding keeps the
             query clear of the two buttons inside the field. The focus ring is drawn 1px in, so it stays inside the
             34px row and clear of the search button above the field.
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
            class="h-8 w-full min-w-0 rounded-md border border-separator bg-surface pr-15 pl-7.5 text-sm text-content placeholder:text-subtle focus-visible:-outline-offset-1 [&::-webkit-search-cancel-button]:appearance-none"
            enterkeyhint="search"
            :placeholder="t(TEXT, 'search.placeholder')"
            role="combobox"
            type="search"
            @keydown.down.prevent="emit('moveResult', 1)"
            @keydown.enter="emit('openResult')"
            @keydown.escape="emit('close')"
            @keydown.up.prevent="emit('moveResult', -1)"
        />

        <!-- Field Buttons ─ Inside the field's right end, in the order the website's search has them. Each is 24px,
             and its focus ring sits on its edge, so the ring stays inside the field. Escape closes the search from
             either button, as it does from the field. On a touch screen each button's press area is widened to about
             35 by 40px, because 24px is small for a fingertip. The area grows away from the other button, up to the
             field's top edge, so it never covers the search button above, and down to the line under the toolbar. -->
        <div class="absolute inset-y-0 right-1 flex items-center gap-x-0.5">
            <!-- Preview Button ─ Shows the content of each result's section under it, as the detailed list of the
                 website's search does. The choice is remembered. -->
            <IconButton
                :accessible-label="t(TEXT, 'previews.aria')"
                class="relative rounded! p-1! focus-visible:outline-offset-0 pointer-coarse:after:absolute pointer-coarse:after:-top-1 pointer-coarse:after:-right-px pointer-coarse:after:-bottom-3 pointer-coarse:after:-left-2.5"
                data-region="LibrarySearchPreviewToggle"
                :is-pressed="librarySearchPreviewsAreShown"
                size="sm"
                @click="handleTogglePreviews"
                @keydown.escape="emit('close')"
            >
                <LayoutListIcon class="size-4!" :stroke-width="1.75" />
            </IconButton>

            <!-- Clear Button ─ Disabled while the field is empty rather than hidden, so the buttons never move. -->
            <IconButton
                :accessible-label="t(TEXT, 'clear.aria')"
                class="relative p-1.25! focus-visible:outline-offset-0 pointer-coarse:after:absolute pointer-coarse:after:-top-1 pointer-coarse:after:-right-2.5 pointer-coarse:after:-bottom-3 pointer-coarse:after:-left-px"
                :disabled="query.length === 0"
                shape="round"
                size="sm"
                @click="handleClear"
                @keydown.escape="emit('close')"
            >
                <XIcon class="size-3.5!" :stroke-width="2" />
            </IconButton>
        </div>
    </div>
</template>
