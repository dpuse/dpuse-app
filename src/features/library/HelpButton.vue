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
            <!-- Help Mark ─ A life buoy, the usual sign for help, as a solid ring in the help colour, the violet of the
                 guide it opens, with its bands and centre in the surface colour. The bands run through the outer
                 edge, because the mark is hard to recognise at this size when they stop short of it. It is artwork,
                 as the panes' logos are, not a line icon, so help has one mark that is known on every screen. Based
                 on Lucide's 'life-buoy'. -->
            <svg aria-hidden="true" class="size-5 flex-none" data-help-mark fill="none" stroke-width="2.4" viewBox="0 0 24 24">
                <circle class="fill-help-mark" cx="12" cy="12" r="11" />
                <circle class="fill-surface" cx="12" cy="12" r="4.5" />
                <path class="stroke-surface" d="M4.22 4.22l4.6 4.6M19.78 4.22l-4.6 4.6M19.78 19.78l-4.6-4.6M4.22 19.78l4.6-4.6" />
            </svg>
            <ChevronDownIcon class="size-3.5 flex-none transition-transform" :class="{ 'rotate-180': guideIsExpanded }" :stroke-width="2" />
        </ActionWrapper>
    </Tooltip>
</template>
