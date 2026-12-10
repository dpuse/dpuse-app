<script setup lang="ts">
// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './LibraryPaneToggle_.json';

// ── Static Components
import LibraryLogo from '@/components/branding/LibraryLogo.vue';
import ToggleButton from '@/components/ui/action/ToggleButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isOpen } = defineProps<{ isOpen: boolean }>(); // Whether the library pane is on screen. A narrow display shows one pane at a time.
</script>

<template>
    <!-- In the corner, to the right of the assistant's toggle, because the library pane is docked to the right of the
         assistant pane. -->
    <ToggleButton
        :accessible-label="t(TEXT, 'toggle.aria')"
        class="fixed top-(--safe-top-offset) right-(--safe-right-offset) z-20"
        data-region="LibraryPaneToggle"
        :is-open="isOpen"
    >
        <LibraryLogo />
    </ToggleButton>
</template>
