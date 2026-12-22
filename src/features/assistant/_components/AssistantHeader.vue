<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

// ── Local Framework
import { viewportIsWide } from '@/state/device';
import { libraryPaneIsVisible, studioPaneIsVisible } from '@/state/appPanes';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// The header is the container its title's size follows, so it must be as wide as the pane. A caller's classes, such as
// its side padding, therefore go on the row inside the header, not on the header itself.
defineOptions({ inheritAttrs: false });

const { overline, title, to } = defineProps<{ overline?: string; title: string; to?: RouteLocationRaw }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Indented to clear the app's fixed toggles: the studio's on the left, and the assistant's and library's on the right
// unless the library pane holds them. A narrow display left-aligns the title, so each side clears only its own toggles.
// NOTE: If the width of the toggles changes, these need adjusting.
const paddingClasses = computed(() => {
    if (!viewportIsWide.value) return ['pl-11', 'pr-22'];
    return [studioPaneIsVisible.value ? 'pl-0' : 'pl-11', libraryPaneIsVisible.value ? 'pr-0' : 'pr-22'];
});
</script>

<template>
    <header class="@container mt-[env(safe-area-inset-top)] flex-none" data-region="AssistantHeader">
        <div v-bind="$attrs" class="flex h-13.75 items-center" :class="paddingClasses">
            <component
                :is="to ? 'RouterLink' : 'div'"
                class="min-w-0 flex-1"
                :class="{
                    'cursor-pointer text-accent hover:text-accent-hover hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2': to
                }"
                :to="to"
            >
                <!-- Overline -->
                <div v-if="overline" class="truncate text-sm leading-tight">
                    {{ overline }}
                </div>

                <!-- Title ─ The page's main heading when the assistant pane is shown alone, and a section heading when it sits
                 beside the studio, whose own title is then the 'h1'. 18px on a wide display in a pane at least 20rem
                 wide, and 16px otherwise: the header is a container with no padding of its own, so the size follows the
                 pane's own width. -->
                <component :is="studioPaneIsVisible ? 'h2' : 'h1'" class="truncate leading-snug font-medium" :class="{ '@xs:text-lg': viewportIsWide }">
                    {{ title }}
                </component>
            </component>
        </div>
    </header>
</template>
