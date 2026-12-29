<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import { type AcceptableValue, ListboxContent, ListboxGroup, ListboxGroupLabel, ListboxItem, ListboxRoot } from 'reka-ui';

// ── Local Framework
import { groupSelectOptions } from './selectInput';
import type { SelectOption } from './SelectInput.vue';

// ── Static Components
import OptionListTag from './OptionListTag.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A list row, as in the rail and the compact lists: inset from both sides, tinted when selected, and a light grey on
// hover so a hovered row never looks like the selection. Its text is 14px, as a table's is, on the 24px line of the
// page's own text, so a row keeps its height. 'scroll-mt-7' stops a row the arrow keys bring into view 28px short of the
// list's top, clear of the group label that stays there.
const OPTION_CLASSES =
    'mx-2 cursor-pointer scroll-mt-7 rounded-md px-2 py-1 text-sm/6 select-none hover:state-hover-row focus-visible:-outline-offset-2 data-disabled:cursor-default data-disabled:opacity-50 data-disabled:hover:bg-transparent data-[state=checked]:text-emphasis data-[state=checked]:state-selected data-[state=checked]:hover:state-selected-hover';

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
        <ListboxContent
            :aria-label="label"
            class="scroll-fade-y min-h-0 flex-1 overflow-y-auto overscroll-y-none py-2 [--scroll-fade-inset:--spacing(2)] focus-visible:-outline-offset-2"
        >
            <template v-for="optionGroup in optionGroups" :key="optionGroup.id">
                <!-- Group ─ It ends with a space and a line, as wide as a row's fill, that divide it from the group after,
                     so each label sits directly on its own options. The last group has no line, because the list's
                     edge already ends it. The group has no box of its own ('contents'), so its label is held by the
                     list and not by the group: a label that has reached the top stays there until the next group's
                     label takes its place. A label held by its own group would be pushed up and out of the list as
                     the group ended, and that movement draws the eye. -->
                <ListboxGroup
                    v-if="optionGroup.label"
                    class="contents stuck-line-scope [--stuck-line-offset:--spacing(7)] after:mx-2 after:mt-2 after:block after:border-t after:border-separator last:after:hidden"
                >
                    <!-- Group Label ─ Small, muted and medium weight, so the options lead and the label only names their
                         group. It stays at the top of the list once its options scroll under it, so a long list always
                         says which group is in view. '-top-2' holds it against the list's edge, because a browser would
                         otherwise stop it inside the list's padding. It is filled with the list's ground, so it hides
                         the label it takes over from, and drawn over the list's top fade, which would otherwise wash
                         it out. 'stuck-line' fades it in over the label held before it, and draws a line under it
                         only while it is held at the top, to mark the edge the options pass under. -->
                    <ListboxGroupLabel class="stuck-line sticky -top-2 z-2 mx-2 bg-(--scroll-fade-color,var(--surface)) px-2 pt-2 pb-1 text-xs font-medium text-muted">{{
                        optionGroup.label
                    }}</ListboxGroupLabel>
                    <ListboxItem v-for="option in optionGroup.options" :key="option.id" :class="OPTION_CLASSES" :disabled="option.isDisabled" :value="option.id">
                        <span class="flex items-baseline justify-between gap-x-2">
                            <span class="min-w-0 truncate">{{ option.label }}</span>
                            <OptionListTag v-if="option.tag" :option="option" />
                        </span>
                        <slot name="option-note" :option="option" />
                    </ListboxItem>
                </ListboxGroup>
                <template v-for="option in optionGroup.options" v-else :key="option.id">
                    <ListboxItem :class="OPTION_CLASSES" :disabled="option.isDisabled" :value="option.id">
                        <span class="flex items-baseline justify-between gap-x-2">
                            <span class="min-w-0 truncate">{{ option.label }}</span>
                            <OptionListTag v-if="option.tag" :option="option" />
                        </span>
                        <slot name="option-note" :option="option" />
                    </ListboxItem>
                    <!-- Separator ─ As wide as a row's fill, so the line and the selected row share their edges. A group
                         after it has no bottom margin to clear, because the group's label brings its own space above
                         it and the two would otherwise add up. -->
                    <hr v-if="option.hasSeparatorAfter" aria-hidden="true" class="m-2 border-separator [&:has(+[role=group])]:mb-0" />
                </template>
            </template>
        </ListboxContent>
    </ListboxRoot>
</template>
