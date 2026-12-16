<script setup lang="ts">
// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './AccountDetail_.json';
import { useDialogs } from '@/state/dialogs';
import { accountId, emailAddress } from '@/state/session';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openDialog } = useDialogs();

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleManageAccount(): void {
    void openDialog('account');
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="AccountDetail">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
            <dt class="text-muted">{{ t(TEXT, 'emailAddress.label') }}</dt>
            <dd class="break-all">{{ emailAddress ?? t(TEXT, 'unknown.text') }}</dd>
            <dt class="text-muted">{{ t(TEXT, 'accountId.label') }}</dt>
            <dd class="break-all">{{ accountId ?? t(TEXT, 'unknown.text') }}</dd>
        </dl>
        <div>
            <RectangleButton class="focus-visible:-outline-offset-2" @click="handleManageAccount">{{ t(TEXT, 'manageAccount.label') }}</RectangleButton>
        </div>
    </div>
</template>
