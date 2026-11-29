<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import { type AcceptableValue, ListboxContent, ListboxGroup, ListboxGroupLabel, ListboxItem, ListboxRoot } from 'reka-ui';

// ── Local Framework
import { groupSelectOptions } from './selectInput';
import type { SelectOption } from './SelectInput.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A list row, as in the rail and the compact lists: inset from both sides, tinted when selected, and a light grey on
// hover so a hovered row never looks like the selection. Its text is the page's own size, as a compact list row's is.
const OPTION_CLASSES =
    'mx-2 cursor-pointer rounded px-2 py-1 text-base select-none hover:state-hover-row focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:hover:bg-transparent data-[state=checked]:text-emphasis data-[state=checked]:state-selected data-[state=checked]:hover:state-selected-hover';

// An option's tag, at the right end of its label line. Small and pale, and darker on a hovered or selected row, because
// the paler grey is too faint over a row's fill.
const OPTION_TAG_CLASSES = 'flex-none text-xs text-subtle in-data-[state=checked]:text-muted in-[[role=option]:hover]:text-muted';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// A list of options that stays open, for choosing one while watching what each does. The option the arrow keys are on
// is the selected one, so the caller can show its effect at once. Enter confirms it.
const { label, options } = defineProps<{
    label: string; // Names the list for screen readers.
    options: SelectOption[];
}>();
defineSlots<{
    'option-note'?(properties: { option: SelectOption }): unknown; // Rendered under an option's label, e.g. what choosing it gives.
}>();
const emit = defineEmits<{ confirm: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const selectedOptionId = defineModel<string>({ required: true });

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const optionGroups = computed(() => groupSelectOptions(options));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Reka UI keeps the option the arrow keys are on apart from the selected one. Here they are the same option.
function handleHighlightOption(highlight: { value: AcceptableValue } | undefined): void {
    if (typeof highlight?.value === 'string') selectedOptionId.value = highlight.value;
}

function handleConfirm(): void {
    emit('confirm');
}
</script>

<template>
    <!-- Enter is caught on its way down ('capture'), because Reka UI stops it from reaching anything outside the list.
         'replace', because the default lets a second click on the selected option clear the selection. -->
    <ListboxRoot
        v-model="selectedOptionId"
        class="flex min-h-0 flex-col"
        data-region="OptionList"
        selection-behavior="replace"
        @highlight="handleHighlightOption"
        @keydown.enter.capture="handleConfirm"
    >
        <ListboxContent :aria-label="label" class="min-h-0 flex-1 overflow-y-auto py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-ring">
            <template v-for="optionGroup in optionGroups" :key="optionGroup.id">
                <ListboxGroup v-if="optionGroup.label">
                    <!-- Group Label ─ Darker than the options and underlined, as wide as a row's fill, because the options
                         are not indented under it and the label must still stand apart from them. -->
                    <ListboxGroupLabel class="mx-2 mb-1 border-b border-separator px-2 pt-3 pb-1 text-xs font-semibold text-emphasis">{{ optionGroup.label }}</ListboxGroupLabel>
                    <ListboxItem v-for="option in optionGroup.options" :key="option.id" :class="OPTION_CLASSES" :disabled="option.isDisabled" :value="option.id">
                        <span class="flex items-baseline justify-between gap-x-2">
                            <span class="min-w-0 truncate">{{ option.label }}</span>
                            <span v-if="option.tag" :class="OPTION_TAG_CLASSES">{{ option.tag }}</span>
                        </span>
                        <slot name="option-note" :option="option" />
                    </ListboxItem>
                </ListboxGroup>
                <template v-for="option in optionGroup.options" v-else :key="option.id">
                    <ListboxItem :class="OPTION_CLASSES" :disabled="option.isDisabled" :value="option.id">
                        <span class="flex items-baseline justify-between gap-x-2">
                            <span class="min-w-0 truncate">{{ option.label }}</span>
                            <span v-if="option.tag" :class="OPTION_TAG_CLASSES">{{ option.tag }}</span>
                        </span>
                        <slot name="option-note" :option="option" />
                    </ListboxItem>
                    <!-- Separator ─ As wide as a row's fill, so the line and the selected row share their edges. A group
                         after it is pulled up by the line's bottom margin, because the group's label brings its own
                         space above it and the two would otherwise add up. -->
                    <hr v-if="option.hasSeparatorAfter" aria-hidden="true" class="m-2 border-separator [&+[role=group]]:-mt-2" />
                </template>
            </template>
        </ListboxContent>
    </ListboxRoot>
</template>
