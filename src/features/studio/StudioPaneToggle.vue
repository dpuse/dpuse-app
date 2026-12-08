<script setup lang="ts">
// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './StudioPaneToggle_.json';

// ── Static Components
import StudioLogo from '@/components/branding/StudioLogo.vue';
import ToggleButton from '@/components/ui/action/ToggleButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { isOpen } = defineProps<{ isOpen: boolean }>(); // Whether the studio pane is on screen. A narrow display shows one pane at a time.
</script>

<template>
    <!-- 'z-40' keeps the button above the full-screen 'OptionBar' ('z-30') on a narrow display, where the assistant's
         toggle sits below it. -->
    <ToggleButton :accessible-label="t(TEXT, 'toggle.aria')" class="fixed top-(--safe-top-offset) left-(--safe-left-offset) z-40" data-region="StudioPaneToggle" :is-open="isOpen">
        <StudioLogo />
    </ToggleButton>
</template>
