<script setup lang="ts">
// ── External Dependencies & Registrations
import { MoveRightIcon } from '@lucide/vue';
import { computed, shallowRef, watch } from 'vue';
import { type RouteRecordNameGeneric, useRoute } from 'vue-router';

// ── DPUse Framework
import { localiseConfigs } from '@dpuse/dpuse-shared';
import type { ConnectorConfig, LocalisedConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { AppFailure } from '@/state/errors';
import type { DataSource } from '@/composables/useDataWindow';
import { TEXT } from './ConnectionPanel_.json';
import { useCardRowHeight } from '@/components/ui/config/configCard';
import { useDialogs } from '@/state/dialogs';
import { viewportIsWide } from '@/state/device';
import { configStatus, connectorConfigs, isPlannedConnector } from '@/state/configs';
import { localeId, t } from '@/state/locale';

// ── Static Components
import AddConnectionForm from './AddConnectionForm.vue';
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';
import DialogHeader from '@/components/ui/dialog/DialogHeader.vue';
import ErrorBoundary from '@/components/ui/error/ErrorBoundary.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import PillButton from '@/components/ui/action/PillButton.vue';
import RetrievalGate from '@/components/ui/RetrievalGate.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

interface OptionLocalisedConfig {
    id: string;
    type?: 'label';
    icon?: string;
    label: string;
    title?: string;
    isDestructive?: boolean;
}
const OPTION_CONFIGS: OptionLocalisedConfig[] = [
    { id: 'profile', type: 'label', label: 'Profile' },
    { id: 'managePersonalDetails', icon: '', label: 'Personal details', title: 'Manage Personal Details' },
    { id: 'manageSubscription', icon: '', label: 'Subscription & billing' },
    { id: 'managePreferences', icon: '', label: 'Preferences' },
    { id: 'security', type: 'label', label: 'Security' },
    { id: 'manageAccess', icon: '', label: 'Access' },
    { id: 'manageSessions', icon: '', label: 'Active sessions' },
    { id: 'reviewActivity', icon: '', label: 'Recent activity' },
    { id: 'integrations', type: 'label', label: 'Integrations' },
    { id: 'manageDataServiceTokens', icon: '', label: 'Data service tokens' },
    { id: 'development', type: 'label', label: 'Development' },
    { id: 'generateToken', icon: '', label: 'API token' },
    { id: 'criticalActions', type: 'label', label: 'Critical Actions' },
    { id: 'deleteAccount', icon: '', label: 'Delete account', isDestructive: true }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { closeDialog } = useDialogs();
const route = useRoute();

const activeConnectorConfig = shallowRef<LocalisedConfig<ConnectorConfig> | undefined>();
const activeOptionConfig = shallowRef<OptionLocalisedConfig | undefined>(initialiseActiveOptionConfig(route.name)); // TODO: Use route to set this!
const connectorLocalisedConfigs = shallowRef<LocalisedConfig<ConnectorConfig>[]>([]);
const connectionFormFailure = shallowRef<AppFailure | undefined>(); // Set by the form's error boundary.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Cards here carry no badges or actions, so they are one row.
const cardRowHeight = useCardRowHeight(false);

const connectorConfigsDataSource = computed<DataSource<LocalisedConfig<ConnectorConfig>>>(() => ({
    rowCount: connectorLocalisedConfigs.value.length, // Known, because the grid is shown only once the configuration has arrived.
    getRows: (start, end): Promise<{ rows: LocalisedConfig<ConnectorConfig>[] }> => Promise.resolve({ rows: connectorLocalisedConfigs.value.slice(start, end) })
}));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

watch(connectorConfigs, (newConnectorConfigs) => (connectorLocalisedConfigs.value = localiseConfigs<ConnectorConfig>(newConnectorConfigs, localeId.value, true)), {
    immediate: true
});

watch(viewportIsWide, (isWide) => {
    if (isWide && !activeOptionConfig.value) activeOptionConfig.value = OPTION_CONFIGS[1];
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleCommitDetail(): void {
    closeDialog();
}

// A planned connector cannot be selected, because it has no actions to connect with yet.
function handleSelectConnector(connectorLocalisedConfig: LocalisedConfig<ConnectorConfig> | undefined): void {
    if (connectorLocalisedConfig && isPlannedConnector(connectorLocalisedConfig)) return;
    console.log(111);
    activeConnectorConfig.value = connectorLocalisedConfig;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function initialiseActiveOptionConfig(routeName: RouteRecordNameGeneric): OptionLocalisedConfig | undefined {
    if (routeName === 'account') {
        if (viewportIsWide.value) {
            return OPTION_CONFIGS[1];
        }
    } else {
        const activeOptionConfig = OPTION_CONFIGS.find((config) => config.id === route.name);
        if (!activeOptionConfig) {
            if (viewportIsWide.value) {
                return OPTION_CONFIGS[1];
            }
            return;
        }
        return activeOptionConfig;
    }
}
</script>

<template>
    <DialogHeader class="flex-none" :title="t(TEXT, 'manageConnection.title')" />

    <!-- Connectors ─ Waits for the configuration, because without it there is nothing to add a connection with. -->
    <RetrievalGate :status="configStatus">
        <GridDetailPanel :selected-item="activeConnectorConfig" class="flex-1" :data-source="connectorConfigsDataSource" :row-height="cardRowHeight">
            <!-- A planned connector is dimmed with a note, because it has no actions yet. -->
            <template #item="{ item }">
                <ConfigCard v-if="item" :config="item" :is-disabled="isPlannedConnector(item)" @click="handleSelectConnector(item)">
                    <template v-if="isPlannedConnector(item)" #note>{{ t(TEXT, 'planned.text') }}</template>
                </ConfigCard>
            </template>

            <template #detail="{ item }">
                <div class="flex h-10 flex-none items-center gap-x-1 border-b border-separator pl-page">
                    <ConfigIcon class="mt-1 h-7" :icon="item.icon" :icon-dark="item.iconDark" />
                    <span class="ml-1 min-w-0 truncate">{{ item.label }}</span>
                </div>

                <div class="relative min-h-0 flex-1">
                    <ErrorBoundary v-model:failure="connectionFormFailure" name="ConnectionDetail" :reset-key="route.fullPath">
                        <AddConnectionForm :connector-localised-config="item" />
                    </ErrorBoundary>
                </div>
            </template>

            <!-- Hidden while the form has failed, as there is nothing to commit. -->
            <template #detail-action>
                <PillButton v-if="!connectionFormFailure" :icon="MoveRightIcon" label="Select" @click="handleCommitDetail" />
            </template>
        </GridDetailPanel>
    </RetrievalGate>
</template>
