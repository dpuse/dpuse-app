<script setup lang="ts">
// ── External Dependencies & Registrations
import { type Component, ref, useId, useTemplateRef, watch } from 'vue';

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
// 'isCentred' centres a dialog shorter than the screen, for content whose height does not change while it is open.
// Below 'md' both modes take the whole screen.
//
// URL-driven dialogs are mounted only while open and pass a literal true for 'isOpen'.
const {
    icon,
    isCentred,
    isOpen,
    maxWidth = '48rem',
    minHeight,
    sizing = 'full',
    title
} = defineProps<{ icon?: Component; isCentred?: boolean; isOpen: boolean; maxWidth?: string; minHeight?: string; sizing?: 'full' | 'reserved'; title?: string }>(); // 'icon' is drawn before the title.
const emit = defineEmits<{ close: [] }>();
defineSlots<{ default: () => unknown }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogBase = useTemplateRef<InstanceType<typeof DialogBase>>('dialogBaseReference');
const titleId = useId(); // Names the dialog after its title, so a screen reader announces the title as the dialog opens.
const closeButton = useTemplateRef<InstanceType<typeof CloseButton>>('closeButtonReference');
const contentIsUnderCloseButton = ref(false); // Content that starts above the foot of the ✕ is scrolled down from its top, so it passes under the ✕.

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// Each opening starts at the top of its content.
watch(
    () => isOpen,
    () => {
        contentIsUnderCloseButton.value = false;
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
// scrolls. Only a part that the ✕ lies over counts. A part below a header row, the dialog's own or one the body draws,
// such as the manage dialog's, never reaches the ✕, and neither does one off to its side.
function handleScrollContent(event: Event): void {
    const closeButtonElement = closeButton.value?.$el as HTMLElement | undefined;
    if (!closeButtonElement || !(event.target instanceof HTMLElement)) return;
    const scrollRect = event.target.getBoundingClientRect();
    const closeButtonRect = closeButtonElement.getBoundingClientRect();
    contentIsUnderCloseButton.value = scrollRect.top < closeButtonRect.bottom && scrollRect.right > closeButtonRect.left && event.target.scrollTop > 0;
}
</script>

<template>
    <!-- Below 'md' the panel lies over the page as the detail sheet does: edge to edge, stopping 8px below the notch,
         with the sheet's rounded top, top border and shadow. It slides up from the bottom, as 'ConfirmDialog' does,
         so every overlay on a narrow screen arrives the same way. Its body runs to the bottom of the screen, under the
         iPhone's home indicator, so content shows all the way down. '--dialog-foot-inset' is the indicator's height,
         which a body adds to the padding under its last content and to the offset of its buttons, so both end clear
         of it. From 'md' up the panel is a floating box. 'md:mt-6 md:mb-auto' pins it 24px from the top rather than
         centring it, so a dialog whose height changes, such as the sign-in flow moving between steps, moves only its
         bottom edge and does not shift content under the cursor. The minimum height stops a 'reserved' dialog
         collapsing around its loading spinner and jumping when the body arrives. 'full' keeps the height of
         'size-full', because its bodies lay themselves out with 'flex-1', which needs a real height to divide up.
         'reserved' fits its content with 'h-fit' rather than 'h-auto': the UA pins a modal dialog with 'inset: 0', so
         'auto' would fill the viewport. The dialog itself takes the opening focus, so the ✕ shows no keyboard focus
         ring until the user tabs to it, and has no ring of its own, because its edge already frames it. -->
    <DialogBase
        ref="dialogBaseReference"
        :class="[
            'hidden flex-col overflow-y-hidden bg-surface text-content dialog-backdrop outline-none open:flex max-md:dialog-sheet md:dialog-fade md:shadow-dialog',
            'm-0 size-full max-h-full max-w-full',
            'max-md:mt-[calc(env(safe-area-inset-top)+8px)] max-md:h-[calc(100%-env(safe-area-inset-top)-8px)]',
            'max-md:rounded-t-3xl max-md:border max-md:border-b-0 max-md:sheet-edge max-md:shadow-sheet md:border md:border-separator',
            'pr-[calc(env(safe-area-inset-right))] pl-[calc(env(safe-area-inset-left))] max-md:[--dialog-foot-inset:env(safe-area-inset-bottom)] md:pt-[calc(env(safe-area-inset-top))]',
            'md:mx-auto md:max-h-[calc(100%-48px)] md:min-h-(--dialog-modal-min-height) md:w-(--dialog-modal-max-width) md:max-w-[calc(100vw-2rem)] md:rounded-lg',
            isCentred ? 'md:my-auto' : 'md:mt-6 md:mb-auto',
            sizing === 'full' ? '' : 'md:h-fit'
        ]"
        :aria-labelledby="title ? titleId : undefined"
        data-region="Dialog"
        is-focused-on-open
        :is-open="isOpen"
        :style="{ 'container-type': 'inline-size', '--dialog-modal-max-width': maxWidth, '--dialog-modal-min-height': minHeight ?? '0px' }"
        @close="handleClose"
        @scroll.capture.passive="handleScrollContent"
    >
        <DialogHeader v-if="title" :id="titleId" class="flex-none" :icon="icon" :title="title" />

        <slot />

        <!-- Close Button ─ With no header row the body starts at the top, so as it scrolls it passes under the ✕, which
             then takes the look of a neutral control floating over content, as a sheet's ✕ does. The border is always
             there, clear until it shows, so the button never changes size. It sits 8px down, which centres it in the
             55px header, whether 'Dialog' draws that header from its title or the content draws its own, as the
             Workspace dialog does. -->
        <CloseButton
            ref="closeButtonReference"
            class="absolute right-[calc(env(safe-area-inset-right)+12px)] border transition-[background-color,border-color,box-shadow] duration-200 md:right-3"
            :class="['top-2', contentIsUnderCloseButton ? 'border-separator bg-surface shadow-md' : 'border-transparent']"
            @click="handleRequestClose"
        />
    </DialogBase>
</template>
