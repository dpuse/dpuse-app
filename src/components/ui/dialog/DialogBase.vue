<script setup lang="ts">
// ── External Dependencies & Registrations
import { onMounted, useTemplateRef, watch } from 'vue';

// ── Local Framework
import { showModalDialog } from '@/utilities/index.ts';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT_FIELD_SELECTOR = "input:not([type='checkbox'], [type='radio']), textarea, [role='textbox']";

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// The behaviour every modal dialog shares, with none of its look. 'Dialog' (content) and 'ConfirmDialog' (a question)
// build on it and pass their own classes, style and role, which land on the element by attribute fallthrough.
//
// 'isOpen' is required rather than defaulting: a dialog that silently fails to open looks identical to a click that
// did nothing, so the caller has to say.
//
// 'isFocusedOnOpen' puts the opening focus on the dialog itself, for a dialog whose first control is not the one the
// user came for, such as a close button. A button that holds focus shows its keyboard focus ring at the next key
// press, even Shift, however the dialog was opened. A text field still takes the opening focus, because the user is
// about to type there.
const { isFocusedOnOpen, isOpen } = defineProps<{ isFocusedOnOpen?: boolean; isOpen: boolean }>();
const emit = defineEmits<{ close: [] }>();
defineSlots<{ default: () => unknown }>();
defineExpose({ requestClose });

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogElement = useTemplateRef<HTMLDialogElement>('dialogReference');

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// 'showModal' is what promotes the element to the top layer, and with it comes Escape, focus containment, focus
// returned to whatever opened it, and the rest of the document marked inert. None of that is reimplemented here.
onMounted(() => {
    if (isOpen) openDialog();
});

watch(
    () => isOpen,
    (newIsOpen) => {
        if (newIsOpen) {
            openDialog();
        } else {
            dialogElement.value?.close();
        }
    }
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Fired by Escape, by 'requestClose', and by 'close()'. What dismissal then means is the caller's: a URL-driven dialog
// clears its 'dlg' parameter through 'useDialogs', so the back button and the dialog agree on the app's state.
function handleClose(): void {
    emit('close');
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Exposed for a variant's own close button. Closing the element fires 'close', so dismissal runs through one path
// however it was triggered.
function requestClose(): void {
    dialogElement.value?.close();
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function openDialog(): void {
    if (!dialogElement.value) return;
    showModalDialog(dialogElement.value);
    if (isFocusedOnOpen && document.activeElement?.matches(TEXT_FIELD_SELECTOR) !== true) dialogElement.value.focus();
}
</script>

<template>
    <!-- A dialog takes focus from a script only with a 'tabindex'. -->
    <dialog ref="dialogReference" :tabindex="isFocusedOnOpen ? -1 : undefined" @cancel="handleClose" @close="handleClose">
        <slot />
    </dialog>
</template>
