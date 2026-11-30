<script setup lang="ts">
// ── External Dependencies & Registrations
import { type Component, ref, useTemplateRef, watch } from 'vue';

// ── Static Components
import CloseButton from '@/components/ui/action/CloseButton.vue';
import DialogBase from '@/components/ui/dialog/DialogBase.vue';
import DialogHeader from '@/components/ui/dialog/DialogHeader.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// A dialog that shows content, closed with its ✕ or Escape. A dialog that asks a question is 'ConfirmDialog' instead.
//
// Sizing is declared by the caller rather than taken from the content, because the frame is rendered before the body's
// chunk has loaded and so has nothing to measure.
//   'full'      A set size, independent of content. The size itself is a parameter: the wide dialogs and the
//               near-fullscreen diagrams are the same mode with different numbers.
//   'reserved'  Starts at 'minHeight' and grows with its content — what a multi-step body needs.
// Below 'md' both modes take the whole screen.
//
// URL-driven dialogs are mounted only while open and pass a literal true for 'isOpen'.
const {
    icon,
    isOpen,
    maxWidth = '48rem',
    minHeight,
    sizing = 'full',
    title
} = defineProps<{ icon?: Component; isOpen: boolean; maxWidth?: string; minHeight?: string; sizing?: 'full' | 'reserved'; title?: string }>(); // 'icon' is drawn before the title.
const emit = defineEmits<{ close: [] }>();
defineSlots<{ default: () => unknown }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogBase = useTemplateRef<InstanceType<typeof DialogBase>>('dialogBaseReference');
const contentIsScrolled = ref(false); // The body is scrolled down from its top, so with no header row it passes under the ✕.

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// Each opening starts at the top of its content.
watch(
    () => isOpen,
    () => {
        contentIsScrolled.value = false;
    }
);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleClose(): void {
    emit('close');
}

function handleRequestClose(): void {
    dialogBase.value?.requestClose();
}

// Scroll events do not bubble, so they are caught on their way down from the dialog to whichever part of the body
// scrolls.
function handleScrollContent(event: Event): void {
    if (event.target instanceof HTMLElement) contentIsScrolled.value = event.target.scrollTop > 0;
}
</script>

<template>
    <!-- Below 'md' the panel takes the whole screen and slides up from the bottom, with the rounded top of the sheets
         and 'ConfirmDialog', so every overlay on a narrow screen arrives the same way. Its foot is padded clear of the
         iPhone's home indicator. From 'md' up the panel is a floating box. 'md:mt-6 md:mb-auto' pins it 24px from the
         top rather than centring it, so a dialog whose height changes, such as the sign-in flow moving between steps,
         moves only its bottom edge and does not shift content under the cursor. The minimum height stops a 'reserved'
         dialog collapsing around its loading spinner and jumping when the body arrives. 'full' keeps the height of
         'size-full', because its bodies lay themselves out with 'flex-1', which needs a real height to divide up.
         'reserved' fits its content with 'h-fit' rather than 'h-auto': the UA pins a modal dialog with 'inset: 0', so
         'auto' would fill the viewport. -->
    <DialogBase
        ref="dialogBaseReference"
        :class="[
            'hidden flex-col overflow-y-hidden bg-surface text-content dialog-backdrop shadow-dialog open:flex max-md:dialog-sheet md:dialog-fade',
            'm-0 size-full max-h-full max-w-full max-md:rounded-t-3xl',
            'pt-[calc(env(safe-area-inset-top))] pr-[calc(env(safe-area-inset-right))] pl-[calc(env(safe-area-inset-left))] max-md:pb-[env(safe-area-inset-bottom)]',
            'md:mx-auto md:mt-6 md:mb-auto md:max-h-[calc(100%-48px)] md:min-h-(--dialog-modal-min-height) md:w-(--dialog-modal-max-width) md:max-w-[calc(100vw-2rem)] md:rounded-lg',
            sizing === 'full' ? '' : 'md:h-fit'
        ]"
        data-region="Dialog"
        :is-open="isOpen"
        :style="{ 'container-type': 'inline-size', '--dialog-modal-max-width': maxWidth, '--dialog-modal-min-height': minHeight ?? '0px' }"
        @close="handleClose"
        @scroll.capture.passive="handleScrollContent"
    >
        <DialogHeader v-if="title" class="flex-none" :icon="icon" :title="title" />

        <slot />

        <!-- Close Button ─ With no header row the body starts at the top, so as it scrolls it passes under the ✕, which
             then takes the look of a neutral control floating over content, as a sheet's ✕ does. The border is always
             there, clear until it shows, so the button never changes size. -->
        <CloseButton
            class="absolute top-[calc(env(safe-area-inset-top)+12px)] right-(--safe-right-offset) border transition-[background-color,border-color,box-shadow] duration-200 md:top-3 md:right-3"
            :class="!title && contentIsScrolled ? 'border-separator bg-surface shadow-md' : 'border-transparent'"
            @click="handleRequestClose"
        />
    </DialogBase>
</template>
