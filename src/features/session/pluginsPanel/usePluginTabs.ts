// ── External Dependencies & Registrations
import { computed, type ComputedRef } from 'vue';

// ── DPUse Framework
import { localiseConfigs } from '@dpuse/dpuse-shared';
import type { BaseConfig, ConnectorConfig, CookbookConfig, LocalisedConfig, PresenterConfig, ToolConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { localeId } from '@/state/locale';

// ── Data
import pluginTabConfigsData from './_data/pluginTabConfigs.json';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface PluginTabConfig<TIcon = string> extends Omit<BaseConfig, 'icon' | 'iconDark'> {
    icon: TIcon | null;
    iconDark: TIcon | null;
    groupId?: PluginTabGroupId; // Every option but the home tab. The plugins home lists each group under its own heading, and the tab bar divides them.
    to?: string;
    rightAligned?: boolean;
}

export type PluginTabGroupId = 'capabilities' | 'context';

// The module types loaded at run time, as listed under 'Manage Plugins'. A union rather than 'ModuleConfig', so
// each panel can narrow on 'typeId' and reach its own fields.
export type PluginConfig = ConnectorConfig | CookbookConfig | PresenterConfig | ToolConfig;

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PLUGIN_TAB_CONFIGS = pluginTabConfigsData as PluginTabConfig[]; // JSON imports aren't checked against the type, so the shape is asserted here.

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

export function usePluginTabs(): ComputedRef<LocalisedConfig<PluginTabConfig>[]> {
    return computed(() => localiseConfigs<PluginTabConfig>(PLUGIN_TAB_CONFIGS, localeId.value));
}
