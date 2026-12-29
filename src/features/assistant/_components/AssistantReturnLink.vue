<script setup lang="ts">
// The way back to a dialog that closed to show the Assistant, as when a help guide hands it a question. Back does not
// reopen a dialog, so without this link the user would have to find the screen again.

// ── External Dependencies & Registrations
import { ArrowLeftIcon } from '@lucide/vue';
import { useRouter } from 'vue-router';
import { watch } from 'vue';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './AssistantReturnLink_.json';
import { useDialogs } from '@/state/dialogs';
import { assistantReturn, clearAssistantReturn, returnFromAssistant } from '@/state/assistantHandoff';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const router = useRouter();
const { currentDialogId } = useDialogs();

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// A user who opens a dialog another way has moved on, so the link back goes.
watch(currentDialogId, (dialogId) => {
    if (dialogId !== undefined) clearAssistantReturn();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleReturn(): void {
    returnFromAssistant(router);
}
</script>

<template>
    <div v-if="assistantReturn" class="flex flex-none border-b border-separator px-page" data-region="AssistantReturnLink">
        <!-- The arrow shows the link can be selected, so its text is muted, not the accent. -->
        <ActionWrapper
            class="flex h-10 min-w-0 cursor-pointer items-center gap-x-2 text-sm text-muted transition-colors hover:text-content hover:underline hover:decoration-content/40 hover:underline-offset-2"
            @click="handleReturn"
        >
            <ArrowLeftIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
            <span class="min-w-0 truncate">{{ t(TEXT, 'return.label', { label: assistantReturn.label }) }}</span>
        </ActionWrapper>
    </div>
</template>
