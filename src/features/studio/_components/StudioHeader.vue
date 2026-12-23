<script setup lang="ts">
// ── Local Framework
import { viewportIsWide } from '@/state/device';
import { assistantPaneIsVisible, libraryPaneIsVisible } from '@/state/appPanes';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// The header is the container its title's size follows, so it must be as wide as the pane. A caller's classes, such as
// its side padding, therefore go on the row inside the header, not on the header itself.
defineOptions({ inheritAttrs: false });

const { overline, title, titleIsPending } = defineProps<{
    overline?: string; // The part of the app a task belongs to. Left out on a screen whose title already names it.
    title: string;
    titleIsPending?: boolean; // The title is a placeholder, such as 'Loading…', until what it names has loaded.
}>();
</script>

<template>
    <header class="@container mt-[env(safe-area-inset-top)] flex-none overflow-x-clip" data-region="StudioHeader">
        <div
            v-bind="$attrs"
            class="flex h-13.75 flex-col justify-center"
            :class="viewportIsWide ? (assistantPaneIsVisible || libraryPaneIsVisible ? 'pr-0 pl-page' : 'pr-26 pl-page') : 'pr-26 pl-15'"
        >
            <!-- Content indented on the right to clear the assistant and library toggles, unless a pane to the right holds
             them. A narrow display also indents the left to clear the studio toggle, and keeps the title left-aligned so
             it has the room between the toggles rather than the same indent on both sides. The header clips what it
             cannot fit sideways, so on a display narrower than the two indents they do not make the whole page scroll.
             NOTE: If width of logos changes, the above settings need to be adjusted accordingly. -->

            <!-- Overline ─ Names the part of the app a task belongs to, above the task's own title. Plain text, not a link:
             the views beside the tasks lead back, and the rail leads everywhere else. Long text is cut off sideways only
             ('overflow-x: clip'), because hiding overflow on both axes would clip the tails of letters like 'g'. -->
            <div v-if="overline" class="max-w-full min-w-0 overflow-x-clip text-sm leading-tight text-ellipsis whitespace-nowrap text-muted">
                {{ overline }}
            </div>

            <!-- Title ─ 18px on a wide display in a pane at least 20rem wide, and 16px otherwise: the header is a container
             with no padding of its own, so the size follows the pane's own width. A narrow display keeps 16px, because its
             title sits between the toggles and has the least room.
             A placeholder title is for screen readers only, so it never flashes on screen during a short load.
             The real title fades in when it replaces the placeholder. A title already known on first render just shows,
             because 'Transition' does not run on first render. The heading keeps one line's height while the title is
             blank, so the overline does not move as the title arrives. -->
            <h1 class="ml-0.5 min-h-lh truncate leading-snug font-medium text-content" :class="{ '@xs:text-lg': viewportIsWide }">
                <Transition enter-active-class="dpuse-action-fade-enter-active" enter-from-class="dpuse-action-fade-enter-from">
                    <span v-if="titleIsPending" class="sr-only">{{ title }}</span>
                    <span v-else>{{ title }}</span>
                </Transition>
            </h1>
        </div>
    </header>
</template>
