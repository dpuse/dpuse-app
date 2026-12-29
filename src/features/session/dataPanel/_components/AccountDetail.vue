<script setup lang="ts">
// Everything DPUse keeps for the account itself: its ID and how many services are connected to it. The connections
// have their own details.

// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import { connectionAccountConfigs } from '@/state/configs';
import { TEXT } from './AccountDetail_.json';
import { useDialogs } from '@/state/dialogs';
import { accountConnectionsStatusTypeId, accountId } from '@/state/session';
import { n, t } from '@/state/locale';

// ── Static Components
import RectangleButton from '@/components/ui/action/RectangleButton.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { openDialog } = useDialogs();

// Unknown until the account's connections arrive, because an empty list then means still loading, not none.
const connectionCountText = computed(() => (accountConnectionsStatusTypeId.value === 'ready' ? n(connectionAccountConfigs.value.length) : t(TEXT, 'unknown.text')));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleManageAccount(): void {
    void openDialog('account');
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="AccountDetail">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
            <dt class="text-muted">{{ t(TEXT, 'accountId.label') }}</dt>
            <dd class="break-all">{{ accountId ?? t(TEXT, 'unknown.text') }}</dd>
            <dt class="text-muted">{{ t(TEXT, 'connections.label') }}</dt>
            <dd class="tabular-nums">{{ connectionCountText }}</dd>
        </dl>
        <div>
            <RectangleButton class="focus-visible:-outline-offset-2" @click="handleManageAccount">{{ t(TEXT, 'manageAccount.label') }}</RectangleButton>
        </div>
    </div>
</template>
