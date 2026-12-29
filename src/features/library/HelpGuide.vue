<script setup lang="ts">
// A short guide to part of a screen, opened in place by the 'HelpButton' that names it. Its content is whatever the
// screen puts in it, followed by a button that opens the library page with the rest. The page opens in a dialog over
// the screen and closes back to it, so the user never leaves what they wanted help with. A screen that gives a question
// also gets a button that hands the question to the Assistant.

// ── External Dependencies & Registrations
import { ref } from 'vue';
import { useRouter } from 'vue-router';

// ── Local Framework
import { askAssistant } from '@/state/assistantHandoff';
import { t } from '@/state/locale';
import { TEXT } from './HelpGuide_.json';

// ── Static Components
import AssistantLogo from '@/components/branding/AssistantLogo.vue';
import LibraryDocumentDialog from './LibraryDocumentDialog.vue';
import LibraryLogo from '@/components/branding/LibraryLogo.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const {
    assistantQuestion,
    id,
    isExpanded,
    pageAnchor,
    pageSlug,
    screenLabel = ''
} = defineProps<{
    assistantQuestion?: string; // Put in the Assistant's input by the Assistant button, which shows only when this is given.
    id: string; // The id its 'HelpButton' names in 'controls'.
    isExpanded: boolean;
    pageAnchor?: string; // The heading to open the library page at, by its anchor on the website.
    pageSlug: string;
    screenLabel?: string; // The screen's name, for the Assistant's link back to it.
}>();

defineSlots<{ default(): unknown }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const router = useRouter();
const pageIsOpen = ref(false);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleOpenPage(): void {
    pageIsOpen.value = true;
}

function handleClosePage(): void {
    pageIsOpen.value = false;
}

function handleAskAssistant(): void {
    if (assistantQuestion !== undefined) askAssistant(router, assistantQuestion, screenLabel);
}
</script>

<template>
    <!-- Hidden, not removed, while closed, so the button's 'aria-controls' always names an element. The fill and
         border are the help colours, the violet of the button that opens the guide, which sets it apart from the
         screen it explains, from the blue of a studio option and from any grey box of the screen's own data. -->
    <div v-show="isExpanded" :id="id" class="flex flex-col items-start gap-y-3 rounded-md border border-help-border bg-help p-3 text-sm" data-region="HelpGuide">
        <slot />

        <!-- Each button leads to a pane, so it carries that pane's mark. The buttons share one width, in columns that
             fill the guide up to a limit, and go one above the other where two do not fit side by side. A column is
             wide enough for either label in either language, and a label never wraps. -->
        <div class="grid w-full max-w-lg grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
            <RectangleButton data-page-button variant="help" @click="handleOpenPage">
                <span class="flex items-center justify-center gap-x-2 whitespace-nowrap">
                    <LibraryLogo aria-hidden="true" class="size-4.5 flex-none" />
                    {{ t(TEXT, 'page.label') }}
                </span>
            </RectangleButton>
            <RectangleButton v-if="assistantQuestion !== undefined" data-assistant-button variant="help" @click="handleAskAssistant">
                <span class="flex items-center justify-center gap-x-2 whitespace-nowrap">
                    <AssistantLogo aria-hidden="true" class="size-4.5 flex-none" />
                    {{ t(TEXT, 'assistant.label') }}
                </span>
            </RectangleButton>
        </div>

        <LibraryDocumentDialog v-if="pageIsOpen" :anchor="pageAnchor" :slug="pageSlug" @close="handleClosePage" />
    </div>
</template>
