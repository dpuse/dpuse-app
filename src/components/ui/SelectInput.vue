<script setup lang="ts">
// ── External Dependencies & Registrations
import { ChevronDownIcon } from '@lucide/vue';
import { computed, useId } from 'vue';

// ── Local Framework
import { groupSelectOptions } from './selectInput';

// ── Static Components
import OptionListTag from './OptionListTag.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SelectOption {
    closedLabel?: string; // Shown instead of the label once chosen, in a compact select, or a full-size one with 'hasClosedLabel', because a native select shows only its option's text.
    groupLabel?: string; // Options next to each other with the same group label are listed under it.
    hasSeparatorAfter?: boolean; // Draws a line after the option in the open list, e.g. to set a default apart. Seen only, not read out.
    id: string;
    isDisabled?: boolean;
    label: string;
    tag?: string; // A short note at the right end of the option in the open list, e.g. the tool that reads it. A browser that draws its own list shows it after the label.
    tagLoadStateId?: 'notLoaded' | 'loading' | 'loaded'; // Whether what the tag names is loaded, e.g. a tool. A mark for it is drawn before the tag, in 'OptionList' and in a select's open list alike. A browser that draws its own list shows the tag alone, because it shows only an option's text.
    tagTitle?: string; // The tag and its load state as one phrase, for the tag's tooltip and for screen readers, which cannot see the mark.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TONE_CLASSES = { info: 'border-info-border bg-info', warning: 'border-warning-border bg-warning' };
const TONE_DOT_CLASSES = { info: 'bg-muted', warning: 'bg-warning-mark' };

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const {
    description,
    disabled,
    hasClosedLabel,
    isBarCell,
    isCompact,
    isDefault,
    isValueHidden,
    label,
    labelHidden,
    options = [],
    tone
} = defineProps<{
    description?: string; // Read out after the value, for what the value alone does not say.
    disabled?: boolean;
    hasClosedLabel?: boolean; // Full-size only: shows the chosen option's 'closedLabel' in place of its label, for a label too long for the select. The open list and screen readers keep the whole label.
    isBarCell?: boolean; // Compact only: a cell in a bar that takes 'BAR_CLASSES'. As high as the bar, with square corners and its focus ring inside.
    isCompact?: boolean; // Sized and framed for a toolbar: no border until hovered, as wide as its value. Its text is the size of the data and of the open list, so the value reads the same closed and open.
    isDefault?: boolean; // The value is a default the user has not chosen, so it shows in muted italics. The option's text must say so too.
    isValueHidden?: boolean; // Compact only: shows just the icon and arrow, for a toolbar short of room. The value is still read out, and shows as a tooltip.
    label: string;
    labelHidden?: boolean;
    options?: SelectOption[];
    tone?: 'info' | 'warning'; // Marks the value: 'info' for a value the user chose over a default, 'warning' for a value in doubt. A full-size select is tinted, and a compact one has a dot on its icon. The value's text must say so too, because colour alone does not.
}>();

defineSlots<{
    icon?(): unknown; // Rendered before the value. In a compact select it is inside the hover fill and focus ring, and in a full-size one inside the border.
    'option-icon'?(properties: { option: SelectOption }): unknown; // Rendered before each option's label in the open list. Only browsers with 'base-select' show it, so the label must say everything.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const selectId = useId();
const descriptionId = useId();
const selectedOptionId = defineModel<string>({ default: '' });

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const optionGroups = computed(() => groupSelectOptions(options));

const selectedOption = computed(() => options.find((option) => option.id === selectedOptionId.value));
const selectedOptionLabel = computed(() => selectedOption.value?.closedLabel ?? selectedOption.value?.label ?? '');
const closedLabelIsShown = computed(() => !isCompact && hasClosedLabel && selectedOption.value?.closedLabel != null);
const toneClass = computed(() => (tone ? TONE_CLASSES[tone] : undefined));
</script>

<template>
    <div data-region="SelectInput">
        <!-- Label -->
        <label :for="selectId" :class="labelHidden ? 'sr-only' : 'mb-1 block text-xs font-medium text-muted'">{{ label }}</label>

        <!-- Select ─ The browser's own control, for its keyboard, screen reader and touch support. 'select-picker' drops
             its arrow for a chevron drawn over it, and styles the open list where the browser allows. 'items-center'
             centres the value, because a 'base-select' select is a flex box that otherwise puts it at the top.
             Compact ─ iOS Safari zooms into a form field whose text is under 16px, so 'main.css' sets every field to 16px
             there. A compact select shows its value in a span instead, and lies over it unseen, so a tap still opens
             the select and nothing zooms. The span also sizes it to its value. The span ignores the pointer, because an
             icon positioned inside it would otherwise sit above the select and take its hover and click.
             The select clips its own value, because a value wider than the span, such as one behind an icon alone,
             would otherwise reach over the control beside it and take its click.
             It takes the select's hover, focus ring and disabled look through 'peer-*'. The disabled look waits 200ms, so
             a read that finishes quickly does not blink the whole toolbar. -->
        <div class="relative">
            <select
                :id="selectId"
                v-model="selectedOptionId"
                :aria-describedby="description ? descriptionId : undefined"
                class="cursor-pointer select-picker disabled:cursor-default"
                :class="
                    isCompact
                        ? 'peer absolute inset-0 size-full overflow-hidden opacity-0'
                        : [
                              'h-9 w-full max-w-full min-w-0 items-center truncate rounded-md border pr-8 text-sm transition-colors disabled:opacity-50',
                              $slots.icon ? 'pl-9' : 'pl-2.5',
                              toneClass ?? 'border-boundary bg-surface',
                              isDefault ? 'text-muted italic' : 'text-content',
                              // A select always draws its option's whole label, so the label is made see-through and
                              // the closed label is drawn over it. The options keep their colour for the open list.
                              { 'text-transparent! [&_legend]:text-muted [&_option]:text-content': closedLabelIsShown }
                          ]
                "
                :disabled="disabled"
                :title="isCompact && isValueHidden ? `${label}: ${selectedOptionLabel}` : undefined"
            >
                <template v-for="optionGroup in optionGroups" :key="optionGroup.id">
                    <optgroup v-if="optionGroup.label" :label="optionGroup.label">
                        <!-- Group Label ─ A browser that draws the styled list shows this in place of the 'label'
                             attribute, so it can be given the group label's look. Any other browser shows the attribute. -->
                        <legend>{{ optionGroup.label }}</legend>
                        <option v-for="option in optionGroup.options" :key="option.id" :disabled="option.isDisabled" :value="option.id">
                            <slot name="option-icon" :option="option" />{{ option.label }}
                            <OptionListTag v-if="option.tag" class="ml-auto pl-4" is-in-select :option="option" />
                        </option>
                    </optgroup>
                    <template v-for="option in optionGroup.options" v-else :key="option.id">
                        <option :disabled="option.isDisabled" :value="option.id">
                            <slot name="option-icon" :option="option" />{{ option.label }}
                            <OptionListTag v-if="option.tag" class="ml-auto pl-4" is-in-select :option="option" />
                        </option>
                        <hr v-if="option.hasSeparatorAfter" />
                    </template>
                </template>
            </select>
            <span
                v-if="isCompact"
                aria-hidden="true"
                class="pointer-events-none flex max-w-full items-center gap-x-1 pr-7 text-sm leading-6.5 transition-[color,background-color,border-color,opacity] peer-focus-visible:outline-2 peer-focus-visible:outline-focus-ring peer-hover:peer-enabled:state-hover peer-disabled:opacity-50 peer-disabled:delay-200"
                :class="isBarCell ? 'h-10 pl-(--bar-cell-start,0.625rem) peer-focus-visible:-outline-offset-2' : 'h-7 rounded border border-transparent pl-2.5'"
            >
                <!-- A dot rather than a tint, so a row of compact selects stays quiet. It sits outside the layout, so a
                     select keeps its width when the dot appears. -->
                <span class="relative flex flex-none">
                    <slot name="icon" />
                    <span v-if="tone" aria-hidden="true" class="absolute -top-0.5 -right-0.5 size-2 rounded-full" :class="TONE_DOT_CLASSES[tone]" />
                </span>
                <!-- '-mr-0.5 pr-0.5' widens what 'truncate' clips but not the layout, because italic letters lean past
                     their measured width. -->
                <span v-if="!isValueHidden" class="-mr-0.5 truncate pr-0.5" :class="isDefault ? 'text-muted italic' : 'text-content'">{{ selectedOptionLabel }}</span>
            </span>
            <!-- Icon ─ A full-size select shows its own value, so the icon lies over its start, where the select
                 leaves room for it. It ignores the pointer, so a press on it still opens the select, and dims with
                 a disabled select. -->
            <span
                v-if="!isCompact && $slots.icon"
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 left-2.5 flex -translate-y-1/2"
                :class="{ 'opacity-50': disabled }"
            >
                <slot name="icon" />
            </span>
            <!-- Closed Label ─ Lies over the select's own see-through value, between the icon and the chevron. It ignores
                 the pointer, so a press on it still opens the select. Screen readers read the select's own value. -->
            <span
                v-if="closedLabelIsShown"
                aria-hidden="true"
                class="pointer-events-none absolute inset-y-0 right-8 flex items-center text-sm"
                :class="[$slots.icon ? 'left-[calc(--spacing(9)+1px)]' : 'left-[calc(--spacing(2.5)+1px)]', isDefault ? 'text-muted italic' : 'text-content', { 'opacity-50': disabled }]"
                data-closed-label
            >
                <span class="truncate">{{ selectedOptionLabel }}</span>
            </span>
            <ChevronDownIcon
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted"
                :class="isCompact ? 'right-2.5 size-3.5' : 'right-2.5 size-4'"
                :stroke-width="2"
            />
        </div>
        <span v-if="description" :id="descriptionId" class="sr-only">{{ description }}</span>
    </div>
</template>
