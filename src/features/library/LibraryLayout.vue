<script setup lang="ts">
// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './LibraryLayout_.json';
import { viewportIsWide } from '@/state/device';

// ── Static Components
import LibraryPanel from './LibraryPanel.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isMainContent } = defineProps<{ isMainContent: boolean }>(); // The library is the only pane on screen, so its title is the page's main heading.
</script>

<template>
    <div class="flex h-full min-w-0 flex-col" data-region="LibraryLayout">
        <!-- Header ─ No line is drawn under it, because the trail below it belongs to it, and the trail draws the one
             line. It is as tall as the other panes' headers, so the titles line up across the app, which leaves more
             space under the title than the trail needs. The negative margin draws the trail up 6px into that space, as
             the studio's header does for the row under it. The header is a container and takes no padding of its own,
             so its width is the pane's, which is what the title's size follows. -->
        <header class="@container mt-[env(safe-area-inset-top)] -mb-1.5 flex-none" data-region="LibraryHeader">
            <!-- Title Row ─ Indented on the right to clear the app's fixed assistant and library toggles, which sit over
                 this pane's corner on a wide display. A narrow display centres the title, so both sides take the same
                 indent, which also clears the studio toggle. NOTE: If the width of the toggles changes, these need
                 adjusting. -->
            <div class="flex h-13.75 items-center" :class="viewportIsWide ? 'pr-26 pl-page' : 'px-26'">
                <!-- Title ─ 18px on a wide display in a pane at least 20rem wide, and 16px otherwise. -->
                <component :is="isMainContent ? 'h1' : 'h2'" class="min-w-0 flex-1 truncate leading-snug font-medium" :class="viewportIsWide ? '@xs:text-lg' : 'text-center'">
                    {{ t(TEXT, 'library.title') }}
                </component>
            </div>
        </header>

        <LibraryPanel />
    </div>
</template>
