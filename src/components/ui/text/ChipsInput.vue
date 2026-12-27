<script setup lang="ts">
// ── External Dependencies & Registrations
import { XIcon } from '@lucide/vue';
import { useAttrs, useId, useTemplateRef } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './ChipsInput_.json';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

defineOptions({ inheritAttrs: false });

// A text field that holds several short texts, each as a chip with its own remove button. Typing and pressing Enter
// adds the next one. It looks like 'TextInput', so the two can stand in for each other.
const {
    disabled,
    errors = [],
    formatChip = (chip: string): string => chip,
    id,
    label,
    labelHidden,
    placeholder
} = defineProps<{
    disabled?: boolean;
    errors?: string[];
    formatChip?: (chip: string) => string; // What a chip shows in place of its text, such as a name for a space, which cannot be seen.
    id?: string;
    label?: string;
    labelHidden?: boolean;
    placeholder?: string;
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const attributes = useAttrs();
const chipsInputId = id ?? useId();
const inputElement = useTemplateRef<HTMLInputElement>('input');

// ── Models ─ The text being typed is a model too, so its owner can count it before it becomes a chip, such as to save
// what was typed when the user goes straight to a Save button.
const chips = defineModel<string[]>({ default: () => [] });
const pendingText = defineModel<string>('pendingText', { default: '' });

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Enter adds the typed text as a chip, and does not submit the form the field is in. With nothing typed it is left
// alone, so it submits the form as it does in any other field.
function handleEnter(event: KeyboardEvent): void {
    if (pendingText.value === '') return;
    event.preventDefault();
    commitPendingText();
}

// Backspace in an empty field removes the last chip, as it would remove the last character of one long text.
function handleBackspace(): void {
    if (pendingText.value !== '' || chips.value.length === 0) return;
    chips.value = chips.value.slice(0, -1);
}

function handleBlur(): void {
    commitPendingText();
}

function handleRemoveChip(chip: string): void {
    chips.value = chips.value.filter((otherChip) => otherChip !== chip);
    inputElement.value?.focus(); // The button that held focus is gone, and focus would otherwise fall back to the page.
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The text is kept as typed, spaces included, because a space can be the whole of what the user means. A text already
// held is not added again.
function commitPendingText(): void {
    const text = pendingText.value;
    if (text === '') return;
    if (!chips.value.includes(text)) chips.value = [...chips.value, text];
    pendingText.value = '';
}
</script>

<template>
    <div :class="attributes.class" data-region="ChipsInput" :style="attributes.style as string">
        <!-- Label -->
        <label v-if="label" :class="labelHidden ? 'sr-only' : 'mb-1 block text-xs font-medium text-muted'" :for="chipsInputId">{{ label }}</label>

        <!-- Box ─ Looks like one text field, and takes the field's focus ring on its own border, because the field
             inside it has no border to show one on. The field fills the room the chips leave, so a press there goes
             to it. -->
        <div
            class="flex min-h-8.5 w-full flex-wrap items-center gap-1 rounded border bg-surface px-1.5 py-1 text-sm text-content transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-focus-ring"
            :class="[errors.length > 0 ? 'border-danger-ring' : 'border-boundary', { 'opacity-50': disabled }]"
        >
            <!-- Chips ─ A list, so a screen reader says how many there are. -->
            <ul v-if="chips.length > 0" class="contents">
                <li v-for="chip in chips" :key="chip" class="flex h-6 max-w-full items-center rounded bg-surface-muted pl-1.5 text-xs font-medium text-content">
                    <span class="truncate whitespace-pre">{{ formatChip(chip) }}</span>
                    <button
                        :aria-label="t(TEXT, 'remove.aria', { label: formatChip(chip) })"
                        class="flex size-6 flex-none items-center justify-center rounded text-muted hover:state-hover active:state-press disabled:cursor-default"
                        :disabled="disabled"
                        type="button"
                        @click="handleRemoveChip(chip)"
                    >
                        <XIcon aria-hidden="true" class="size-3.5" :stroke-width="2" />
                    </button>
                </li>
            </ul>
            <input
                :id="chipsInputId"
                ref="input"
                v-model="pendingText"
                v-bind="{ ...attributes, class: undefined, style: undefined }"
                class="h-6 min-w-16 flex-1 bg-transparent px-1 outline-none placeholder:text-subtle disabled:cursor-default"
                :disabled="disabled"
                :placeholder="chips.length === 0 ? placeholder : undefined"
                type="text"
                @blur="handleBlur"
                @keydown.backspace="handleBackspace"
                @keydown.enter="handleEnter"
            />
        </div>

        <!-- Errors -->
        <ul v-if="errors.length > 0" class="mt-1 space-y-0.5">
            <li v-for="(error, index) in errors" :key="index" class="text-xs text-danger-text">{{ error }}</li>
        </ul>
    </div>
</template>
