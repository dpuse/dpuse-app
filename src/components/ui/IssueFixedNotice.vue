<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed } from 'vue';
import { XIcon } from '@lucide/vue';

// ── Local Framework
import { restoredSelectionId } from '@/state/assistantHandoff';
import { TEXT } from './IssueFixedNotice_.json';
import { useDialogs } from '@/state/dialogs';
import { clearFixedErrorGroups, fixedErrorGroupIds } from '@/state/errorGroups';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import IconButton from '@/components/ui/action/IconButton.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openDialog } = useDialogs();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const messageText = computed(() => {
    const count = fixedErrorGroupIds.value.length;
    return t(TEXT, count === 1 ? 'fixed.one.text' : 'fixed.other.text', { count: new Intl.NumberFormat(formatLocaleId.value).format(count) });
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleViewIssues(): void {
    clearFixedErrorGroups();
    restoredSelectionId.value = 'issues'; // The item the dialog opens on.
    void openDialog('data');
}
</script>

<template>
    <!-- Notice ─ Informational, so closed with its ✕. Placed by the notice stack in 'App.vue', which lets clicks
         through, so the notice takes them back. -->
    <div
        class="pointer-events-auto flex items-center gap-2 rounded-lg border border-separator bg-surface py-2 pr-2 pl-4 text-sm text-content shadow-lg"
        data-region="IssueFixedNotice"
        role="status"
    >
        <p class="min-w-0 flex-1">{{ messageText }}</p>
        <RectangleButton class="flex-none" @click="handleViewIssues">{{ t(TEXT, 'viewIssues.label') }}</RectangleButton>
        <IconButton :accessible-label="t(TEXT, 'close.aria')" class="flex-none" @click="clearFixedErrorGroups">
            <XIcon class="size-5" :stroke-width="1.5" />
        </IconButton>
    </div>
</template>
