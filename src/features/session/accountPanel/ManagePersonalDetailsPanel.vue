<script setup lang="ts">
// Who the user is: the details Hanko keeps to sign them in, and the ID their DPUse account is known by.

// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import { accountId } from '@/state/session';
import { TEXT } from './ManagePersonalDetailsPanel_.json';
import { useAccountUser } from './_useAccountUser';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import Tag from '@/components/ui/Tag.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { reloadUser, retrievalFailure, user, userIsLoading } = useAccountUser();

// A name and a username are left blank when the user has none, because neither is needed.
const facts = computed(() => [
    { id: 'name', label: t(TEXT, 'name.label'), value: user.value?.name ?? '' },
    { id: 'username', label: t(TEXT, 'username.label'), value: user.value?.username?.username ?? '' },
    { id: 'accountId', label: t(TEXT, 'accountId.label'), value: accountId.value ?? t(TEXT, 'unknown.text') },
    { id: 'createdAt', label: t(TEXT, 'createdAt.label'), value: formatDate(user.value?.created_at) },
    { id: 'updatedAt', label: t(TEXT, 'updatedAt.label'), value: formatDate(user.value?.updated_at) }
]);

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function formatDate(time: string | undefined): string {
    return time == null ? t(TEXT, 'unknown.text') : new Intl.DateTimeFormat(formatLocaleId.value, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time));
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ManagePersonalDetailsPanel">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>

        <BusyBar v-if="userIsLoading && !user" />
        <ErrorNotice v-else-if="retrievalFailure" :failures="[retrievalFailure]" @retry="reloadUser" />

        <template v-else>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                <template v-for="fact in facts" :key="fact.id">
                    <dt class="text-muted">{{ fact.label }}</dt>
                    <dd class="break-all">{{ fact.value }}</dd>
                </template>
            </dl>

            <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'emailAddresses.label') }}</h3>
            <p v-if="!user?.emails?.length" class="text-sm">{{ t(TEXT, 'emailAddresses.none.text') }}</p>
            <ul v-else class="flex flex-col gap-y-2 text-sm">
                <li v-for="email in user.emails" :key="email.id" class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span class="break-all">{{ email.address }}</span>
                    <Tag v-if="email.is_primary" :text="t(TEXT, 'primary.label')" />
                    <Tag :color="email.is_verified ? 'success' : 'warning'" :text="t(TEXT, email.is_verified ? 'verified.label' : 'unverified.label')" />
                </li>
            </ul>
        </template>
    </div>
</template>
