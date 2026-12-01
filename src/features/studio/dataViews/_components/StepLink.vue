<script setup lang="ts">
// A link to one of the data view's steps, drawn as the step's circle from the task bar and a long arrow, so it reads as
// going to that step rather than opening the connection, item or store beside it. Where there is room, the step's name
// shows before the circle, so the circles and arrows of the links on the lines below each other line up whatever the
// names' lengths. The label names what the step does, for screen readers and on hover, because a narrow screen shows
// only the circle and arrow.

// ── External Dependencies & Registrations
import { MoveRightIcon } from '@lucide/vue';
import type { RouteLocationRaw } from 'vue-router';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { label, stepLabel, stepNumber, to } = defineProps<{
    label: string; // What going to the step is for, such as 'Change the connection in step 1'.
    stepLabel: string; // The step's name, such as 'Select Connection'. Shown only where the lines are wide enough, measured by the nearest '@container'.
    stepNumber: number; // The step's number in the task bar.
    to?: RouteLocationRaw | undefined; // Left out for a step that cannot be opened from here, which shows the link disabled.
}>();
</script>

<template>
    <!-- An outlined circle with the step's number, as the task bar draws a step, but always with the number, because the
         bar puts a tick in place of it once the step is done. The circle and arrow are 20px, as a control icon, and 16px
         beside the step's name, as an icon beside 14px text. '@md:stroke-[1.75]' overrides the arrow's 'stroke-width'
         attribute, because a CSS property beats an SVG attribute. Hover fills it grey, as an icon-only control, and
         'hover:no-underline hover:text-accent' stop the underline and darker colour a document gives its text links. -->
    <RouterLink
        v-if="to"
        :aria-label="label"
        class="flex flex-none items-center gap-x-1.5 rounded px-1 py-0.5 text-accent no-underline hover:state-hover hover:text-accent hover:no-underline active:state-press"
        data-region="StepLink"
        :title="label"
        :to="to"
    >
        <span aria-hidden="true" class="hidden @md:inline">{{ stepLabel }}</span>
        <span
            aria-hidden="true"
            class="flex size-5 items-center justify-center rounded-full border-[1.5px] border-accent text-xs font-semibold @md:size-4 @md:border-[1.25px] @md:text-[0.625rem]"
        >
            <span class="[text-box:trim-both_cap_alphabetic]">{{ stepNumber }}</span>
        </span>
        <!-- eslint-disable-next-line tailwindcss/no-unnecessary-arbitrary-value ─ Its suggested 'stroke-1.75' produces no CSS. -->
        <MoveRightIcon aria-hidden="true" class="size-5 @md:size-4 @md:stroke-[1.75]" :stroke-width="1.5" />
    </RouterLink>
    <!-- Disabled ─ A step that cannot be opened from here, such as the one on screen, keeps its place dimmed, so the
         links never come and go. A link with no address, which screen readers announce as a dimmed link. Hover
         changes nothing, so it never looks as if it can be clicked. -->
    <a
        v-else
        aria-disabled="true"
        :aria-label="label"
        class="flex flex-none cursor-default items-center gap-x-1.5 px-1 py-0.5 text-accent no-underline opacity-50 hover:text-accent hover:no-underline"
        data-region="StepLink"
        role="link"
    >
        <span aria-hidden="true" class="hidden @md:inline">{{ stepLabel }}</span>
        <span
            aria-hidden="true"
            class="flex size-5 items-center justify-center rounded-full border-[1.5px] border-current text-xs font-semibold @md:size-4 @md:border-[1.25px] @md:text-[0.625rem]"
        >
            <span class="[text-box:trim-both_cap_alphabetic]">{{ stepNumber }}</span>
        </span>
        <!-- eslint-disable-next-line tailwindcss/no-unnecessary-arbitrary-value ─ Its suggested 'stroke-1.75' produces no CSS. -->
        <MoveRightIcon aria-hidden="true" class="size-5 @md:size-4 @md:stroke-[1.75]" :stroke-width="1.5" />
    </a>
</template>
