<script setup lang="ts">
// The ways the user can sign in, as Hanko keeps them: passkeys, security keys, linked providers and the rest.

// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import { TEXT } from './ManageAccessPanel_.json';
import { useAccountUser } from './_useAccountUser';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { reloadUser, retrievalFailure, user, userIsLoading } = useAccountUser();

const keySections = computed(() => [
    { id: 'passkeys', keys: user.value?.passkeys ?? [], label: t(TEXT, 'passkeys.label'), noneText: t(TEXT, 'passkeys.none.text'), unnamedLabel: t(TEXT, 'passkey.unnamed.label') },
    {
        id: 'securityKeys',
        keys: user.value?.security_keys ?? [],
        label: t(TEXT, 'securityKeys.label'),
        noneText: t(TEXT, 'securityKeys.none.text'),
        unnamedLabel: t(TEXT, 'securityKey.unnamed.label')
    }
]);
const authenticatorAppText = computed(() => {
    const isSetUp = user.value?.mfa_config?.auth_app_set_up;
    if (isSetUp == null) return t(TEXT, 'unknown.text');
    return t(TEXT, isSetUp ? 'setUp.text' : 'notSetUp.text');
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function formatDate(time: string | undefined): string {
    return time == null ? t(TEXT, 'unknown.text') : new Intl.DateTimeFormat(formatLocaleId.value, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time));
}
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="ManageAccessPanel">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>

        <BusyBar v-if="userIsLoading && !user" />
        <ErrorNotice v-else-if="retrievalFailure" :failures="[retrievalFailure]" @retry="reloadUser" />

        <template v-else>
            <template v-for="section in keySections" :key="section.id">
                <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ section.label }}</h3>
                <p v-if="section.keys.length === 0" class="text-sm">{{ section.noneText }}</p>
                <ul v-else class="flex flex-col gap-y-3 text-sm" :data-keys="section.id">
                    <li v-for="key in section.keys" :key="key.id" class="flex flex-col gap-y-1">
                        <h4 class="heading-block">{{ key.name || section.unnamedLabel }}</h4>
                        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1">
                            <dt class="text-muted">{{ t(TEXT, 'createdAt.label') }}</dt>
                            <dd>{{ formatDate(key.created_at) }}</dd>
                            <dt class="text-muted">{{ t(TEXT, 'lastUsedAt.label') }}</dt>
                            <dd>{{ formatDate(key.last_used_at) }}</dd>
                        </dl>
                    </li>
                </ul>
            </template>

            <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'identities.label') }}</h3>
            <p v-if="!user?.identities?.length" class="text-sm">{{ t(TEXT, 'identities.none.text') }}</p>
            <ul v-else class="flex flex-col gap-y-1 text-sm" data-identities>
                <li v-for="identity in user.identities" :key="identity.id">{{ identity.provider }}</li>
            </ul>

            <!-- Other ─ Hanko does not tell the app whether the user has a password, so it stays 'Unknown'. -->
            <h3 class="-mb-3 border-t border-separator pt-4 heading-section">{{ t(TEXT, 'other.label') }}</h3>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm" data-other>
                <dt class="text-muted">{{ t(TEXT, 'password.label') }}</dt>
                <dd>{{ t(TEXT, 'unknown.text') }}</dd>
                <dt class="text-muted">{{ t(TEXT, 'authenticatorApp.label') }}</dt>
                <dd>{{ authenticatorAppText }}</dd>
            </dl>
        </template>
    </div>
</template>
