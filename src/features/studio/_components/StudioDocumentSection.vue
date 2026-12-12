<script setup lang="ts">
// ── External Dependencies & Registrations
import { provide, useTemplateRef } from 'vue';

// ── Local Framework
import { scrollRegionExpandTargetKey } from '@/components/ui/scroll/scrollRegion';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isReadingWidth, title } = defineProps<{
    isReadingWidth?: boolean; // Ends the heading and its line at the document's reading width, for a document whose text is capped there.
    title: string;
}>();

defineSlots<{
    actions?(): unknown; // Rendered at the right of the heading row.
    default?(): unknown; // Rendered below the heading.
    icon?(): unknown; // Rendered before the heading, e.g. a step's state.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const expandTargetElement = useTemplateRef<HTMLDivElement>('expandTarget');

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

provide(scrollRegionExpandTargetKey, expandTargetElement);
</script>

<template>
    <section>
        <div class="mt-8 mb-4 flex items-center justify-between gap-x-3 border-t border-document-line pt-5" :class="{ 'max-w-3xl': isReadingWidth }">
            <!-- The prose heading's rule and spacing move to this row so the actions align with the title. -->
            <div class="flex min-w-0 items-center gap-x-2">
                <slot name="icon" />
                <h2 class="m-0 border-t-0 p-0">{{ title }}</h2>
            </div>
            <slot name="actions" />

            <!-- Expand Target ─ Where a table in the section puts its expand button, so the button is on the heading's row. -->
            <div ref="expandTarget" class="flex flex-none empty:hidden" />
        </div>

        <slot />
    </section>
</template>
