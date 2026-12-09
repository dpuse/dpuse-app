<script setup lang="ts">
// ── External Dependencies & Registrations
import { QuestionMarkIcon } from '@lucide/vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './LibraryPaneToggle_.json';

// ── Static Components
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
        <!-- The library is a utility, not one of the app's two main panes, so its mark is grey and not in the logo
             colours of the studio's and assistant's toggles. It takes the theme's palest text colour, because the
             usual icon colour is meant for thin lines and is too strong on a mark this heavy. The view box is cropped
             to the question mark, which leaves Lucide's 24-unit box partly empty, so the mark fills the icon's height. -->
        <QuestionMarkIcon class="text-subtle" :stroke-width="3" viewBox="2.5 2.5 19 19" />
    </ToggleButton>
</template>
