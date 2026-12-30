<script setup lang="ts">
// ── External Dependencies & Registrations
import type { Component } from 'vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { icon, title } = defineProps<{
    icon?: Component; // Drawn before the title, e.g. the icon of the control that opened the dialog.
    title: string;
}>();
</script>

<template>
    <!-- Title ─ The size, weight and colour of a pane's title on a wide display, because it names a bar, not a page. A
         one-line title makes the header 55px high over its line, as the Studio's header is, and the padding above and
         below is what centres that one line, so a title that wraps still grows the header. 'bg-card' is the body's
         white in the light appearance. In the dark one it is a grey lighter than the body, which marks the dialog from
         the near-black page, where a shadow hardly shows. -->
    <div class="flex min-h-14 items-start justify-start gap-x-2 border-b border-separator bg-card px-4 py-[calc((3.4375rem-1lh)/2)] text-lg leading-snug font-medium text-content" data-region="DialogHeader">
        <!-- The icon is centred on the title's first line, so it stays beside the first words when a long title wraps. -->
        <component :is="icon" v-if="icon" aria-hidden="true" class="mt-[calc((1lh-1.25rem)/2)] size-5 flex-none text-muted" :stroke-width="1.5" />
        {{ title }}
    </div>
</template>
