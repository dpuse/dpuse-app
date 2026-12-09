<script setup lang="ts">
// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './LibraryLayout_.json';
import { viewportIsWide } from '@/state/device';

// ── Static Components
import LibraryPanel from './LibraryPanel.vue';
import Separator from '@/components/ui/Separator.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isMainContent } = defineProps<{ isMainContent: boolean }>(); // The library is the only pane on screen, so its title is the page's main heading.
</script>

<template>
    <div class="flex h-full min-w-0 flex-col" data-region="LibraryLayout">
        <!-- Header ─ Indented on the right to clear the app's fixed assistant and library toggles, which sit over this
             pane's corner on a wide display. A narrow display centres the title, so both sides take the same indent,
             which also clears the studio toggle. NOTE: If the width of the toggles changes, these need adjusting. -->
        <header class="mt-[env(safe-area-inset-top)] flex h-13.75 flex-none items-center" :class="viewportIsWide ? 'pr-26 pl-page' : 'px-26'" data-region="LibraryHeader">
            <component :is="isMainContent ? 'h1' : 'h2'" class="min-w-0 flex-1 truncate leading-snug" :class="{ 'text-center': !viewportIsWide }">
                {{ t(TEXT, 'library.title') }}
            </component>
        </header>

        <Separator />

        <LibraryPanel />
    </div>
</template>
