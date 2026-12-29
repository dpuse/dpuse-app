<script setup lang="ts">
// ── External Dependencies & Registrations
import { type Component, computed, ref } from 'vue';

// ── Local Framework
import { provideManageTrail } from '../_manage/manageSection';
import { assertDefined, defineLazyComponent } from '@/utilities';

// ── Static Components
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import ManageListLabel from '../_manage/ManageListLabel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface OptionLocalisedConfig {
    id: string;
    type?: 'label';
    icon?: string;
    label: string;
    title?: string;
    isDestructive?: boolean;
}
// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const INITIAL_OPTION_ID = 'managePersonalDetails';
const OPTION_CONFIGS: OptionLocalisedConfig[] = [
    { id: 'profile', type: 'label', label: 'Profile' },
    { id: 'managePersonalDetails', icon: '', label: 'Personal details', title: 'Manage Personal Details' },
    { id: 'manageSubscription', icon: '', label: 'Subscription & billing' },
    { id: 'managePreferences', icon: '', label: 'Preferences' },
    { id: 'security', type: 'label', label: 'Security' },
    { id: 'manageAccess', icon: '', label: 'Access' },
    { id: 'manageSessions', icon: '', label: 'Active sessions' },
    { id: 'integrations', type: 'label', label: 'Integrations' },
    { id: 'manageDataServiceTokens', icon: '', label: 'Data service tokens' },
    { id: 'development', type: 'label', label: 'Development' },
    { id: 'generateToken', icon: '', label: 'API token' },
    { id: 'criticalActions', type: 'label', label: 'Critical Actions' },
    { id: 'deleteAccount', icon: '', label: 'Delete account', isDestructive: true }
];
// Each panel is named for itself, not for this one. The name is what a load failure reports, so sharing the parent's
// name left every one of them unreportable individually.
const OPTION_COMPONENT_MAP: Record<string, Component> = {
    managePersonalDetails: defineLazyComponent(() => import('./ManagePersonalDetailsPanel.vue'), 'ManagePersonalDetailsPanel'),
    manageSubscription: defineLazyComponent(() => import('./ManageSubscriptionPanel.vue'), 'ManageSubscriptionPanel'),
    managePreferences: defineLazyComponent(() => import('./ManagePreferencesPanel.vue'), 'ManagePreferencesPanel'),
    manageAccess: defineLazyComponent(() => import('./ManageAccessPanel.vue'), 'ManageAccessPanel'),
    manageSessions: defineLazyComponent(() => import('./ManageSessionsPanel.vue'), 'ManageSessionsPanel'),
    manageDataServiceTokens: defineLazyComponent(() => import('./ManageDataServiceTokensPanel.vue'), 'ManageDataServiceTokensPanel'),
    generateToken: defineLazyComponent(() => import('./GenerateTokenPanel.vue'), 'GenerateTokenPanel'),
    deleteAccount: defineLazyComponent(() => import('./DeleteAccountPanel.vue'), 'DeleteAccountPanel')
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const selectedOptionId = ref(INITIAL_OPTION_ID); // TODO: Use route to set this!
const selectedOptionConfig = computed(() => assertDefined(OPTION_CONFIGS.find((config) => config.id === selectedOptionId.value)));
provideManageTrail(() => ({ id: selectedOptionConfig.value.id, label: selectedOptionConfig.value.title ?? selectedOptionConfig.value.label }));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectOption(optionId: string): void {
    selectedOptionId.value = optionId;
}
</script>

<template>
    <ManageList section-id="account">
        <template v-for="optionConfig in OPTION_CONFIGS" :key="optionConfig.id">
            <ManageListLabel v-if="optionConfig.type === 'label'" :label="optionConfig.label" />
            <ManageListItem
                v-else
                :is-current="selectedOptionId === optionConfig.id"
                :is-destructive="optionConfig.isDestructive"
                :label="optionConfig.label"
                @select="handleSelectOption(optionConfig.id)"
            />
        </template>

        <!-- <div class="text-muted mt-2 text-xs font-medium">{{ t(TEXT, 'criticalActions.label') }}</div> -->

        <!-- <RectangleButton class="min-w-50 justify-start" :to="{ name: 'deleteAccount', query: route.query }" variant="destructive">
                          {{ t(TEXT, 'deleteAccount.label') }}
                        </RectangleButton> -->
    </ManageList>

    <ManageHeader />
    <!-- Option ─ 'contain-inline-size' keeps the option to the width of the dialog. Without it one long line cut with an
         ellipsis widens the scroll area, which grows to fit its content's width, and runs off a narrow screen. -->
    <ScrollArea class="flex-1" :scroll-area-padding-right="0">
        <component :is="OPTION_COMPONENT_MAP[selectedOptionId]" class="flex-1 px-4 pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" />
    </ScrollArea>
</template>
