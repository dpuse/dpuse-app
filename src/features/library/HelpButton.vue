<script setup lang="ts">
// A help icon with a chevron, which opens and closes the 'HelpGuide' it names. The two are a pair: a screen puts the
// button in a row and the guide under that row, so the guide opens in place and the user keeps what it explains in
// view. The button has no words of its own, so it fits beside a chart, a table or a diagram as well as beside text.

// ── External Dependencies & Registrations
import { ChevronDownIcon } from '@lucide/vue';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import Tooltip from '@/components/ui/Tooltip.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { controls, label } = defineProps<{
    controls: string; // The id of the guide the button opens.
    label: string; // What the guide is about. The button's tooltip, and its name for a screen reader.
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const guideIsExpanded = defineModel<boolean>({ default: false });

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleToggle(): void {
    guideIsExpanded.value = !guideIsExpanded.value;
}
</script>

<template>
    <!-- The chevron is muted and the hover fill is the grey of every control. The chevron points down, as a menu
         button's does, because the guide opens under the button, and turns up while the guide is open. -->
    <Tooltip :text="label">
        <ActionWrapper
            :aria-controls="controls"
            :aria-expanded="guideIsExpanded"
            :aria-label="label"
            class="flex h-7 flex-none items-center gap-x-0.5 rounded-md px-1 text-muted hover:state-hover active:state-press"
            data-region="HelpButton"
            @click="handleToggle"
        >
            <!-- Help Mark ─ A solid disc in the help colour, the violet of the guide it opens, with an 'i' cut out in
                 the surface colour. It is artwork, as the panes' logos are, not a line icon, so help has one mark
                 that is known on every screen. Drawn from Lucide's 'info', whose 'i' is sized for a ring, so it is
                 enlarged here to fill the disc. -->
            <svg aria-hidden="true" class="size-5 flex-none" data-help-mark fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24">
                <circle class="fill-help-mark" cx="12" cy="12" r="11" />
                <path class="stroke-surface" d="M12 16v-4M12 8h.01" transform="translate(12 12) scale(1.15) translate(-12 -12)" />
            </svg>
            <ChevronDownIcon class="size-3.5 flex-none transition-transform" :class="{ 'rotate-180': guideIsExpanded }" :stroke-width="2" />
        </ActionWrapper>
    </Tooltip>
</template>
