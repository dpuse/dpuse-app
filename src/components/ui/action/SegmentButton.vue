<script setup lang="ts">
// ── Static Components
import ActionWrapper from './ActionWrapper.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// One icon in a segmented control, inside a group that takes 'SEGMENT_GROUP_CLASSES'. Each segment stands the full
// height of its bar. The selected segment takes the floating pill's fill and its icon the pill's text colour, in both
// appearances, so the view on screen and the page's main action never differ. A bar of the accent runs along its top,
// because the fill alone is too pale to carry the selection. It is at 45% strength, so it shows without being louder
// than the pill. The pill's border colour was too pale to see against the fill, and 65% was too strong. Hover is the
// grey of every other control with a grey bar along its top, as an underline tab shows a grey bar on hover, so it is
// never taken for the selection. The grey bar is the text colour at the same 45%, so it is never stronger than the
// selected bar. A disabled segment shows no hover, press or pointer, and dims its icon.
const { accessibleLabel, disabled, isSelected } = defineProps<{
    accessibleLabel: string;
    disabled?: boolean;
    isSelected?: boolean;
}>();
defineSlots<{ default: () => unknown }>();
</script>

<template>
    <ActionWrapper
        :aria-label="accessibleLabel"
        class="inline-flex items-center justify-center px-2.5 focus-visible:-outline-offset-2 disabled:opacity-100! [&_svg]:size-5 [&:disabled>*]:opacity-50"
        :class="
            isSelected
                ? 'bg-pill text-selected-text shadow-[inset_0_2px_0_color-mix(in_srgb,var(--color-accent)_45%,transparent)] hover:bg-pill-hover'
                : 'text-muted not-disabled:hover:state-hover not-disabled:hover:text-emphasis not-disabled:hover:shadow-[inset_0_2px_0_color-mix(in_srgb,var(--color-content)_45%,transparent)] not-disabled:active:state-press'
        "
        data-region="SegmentButton"
        :disabled="disabled"
    >
        <slot />
    </ActionWrapper>
</template>
