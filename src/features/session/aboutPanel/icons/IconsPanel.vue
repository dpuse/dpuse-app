<script setup lang="ts">
// Every icon the app uses, grouped by where it is used. Each group is read from what the app itself draws its icons
// from, so a new icon shows here without this page being edited. Development only, because it reads the app's source
// files. That is also why it can use other features' private files.

// ── External Dependencies & Registrations
import * as lucideIcons from '@lucide/vue'; // The whole module, because its 'icons' table leaves out aliases the app uses, such as 'TriangleAlertIcon'.
import esFlagURL from 'flag-icons/flags/4x3/es.svg';
import gbFlagURL from 'flag-icons/flags/4x3/gb.svg';
import { type Component, computed } from 'vue';

// ── DPUse Framework
import { type DataFormatId, localiseConfig, localiseConfigs, SUPPORTED_LANGUAGES } from '@dpuse/dpuse-shared';

// ── Local Framework
import { constructDataFormatLabel } from '@/features/studio/dataViews/_components/readingLabels';
import { constructImageIcon } from '@/features/studio/eventQueries/_contextDiagram';
import { DATA_FORMAT_ICON_CONFIGS } from '@/features/studio/dataViews/_components/dataFormatIcons';
import { TEXT } from './IconsPanel_.json';
import { usePluginTabs } from '@/features/session/pluginsPanel/usePluginTabs';
import { connectorConfigs, contextConfig, cookbookConfigs, presenterConfigs, toolConfigs } from '@/state/configs';
import { constructLucideIconLabel, readLucideIconNames } from './_lucideIconNames';
import { localeId, t } from '@/state/locale';
import { resolveNeutralColor, useStudioOptions } from '@/features/studio/options/useStudioOptions';

// ── Static Components
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';
import HeadersIcon from '@/features/studio/dataViews/selectItem/HeadersIcon.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface IconGroup {
    id: string;
    titleKey: keyof typeof TEXT;
    items: IconItem[];
}

// Drawn from whichever the app has for it: a component, a config's SVG markup or an image file.
interface IconItem {
    id: string;
    label: string;
    component?: Component;
    componentProps?: Record<string, unknown>;
    icon?: null | string | undefined;
    iconDark?: null | string | undefined;
    imageURL?: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const FLAG_URLS: Record<(typeof SUPPORTED_LANGUAGES)[number]['flag'], string> = { es: esFlagURL, gb: gbFlagURL };
const SIGN_IN_LOGO_NAMES = new Set(['AppleLogo', 'GitHubLogo', 'GoogleLogo', 'MicrosoftLogo']);

// ── Logos & App Icons ─ Named after their files.
const LOGO_ITEMS = constructComponentItems(import.meta.glob<Component>('@/components/branding/*.vue', { eager: true, import: 'default' }), /Logo$/);
const APP_ICON_ITEMS: IconItem[] = [
    ...constructComponentItems(import.meta.glob<Component>('@/components/icons/*.vue', { eager: true, import: 'default' }), /Icon$/),
    { id: 'HeadersIcon', component: HeadersIcon, componentProps: { hasHeaders: true, strokeWidth: 1.5 }, label: 'Headers' }
];

// ── Lucide
const APP_SOURCES = import.meta.glob<string>('@/**/*.{ts,vue}', { eager: true, import: 'default', query: '?raw' });
const LUCIDE_ITEMS = readLucideIconNames(Object.values(APP_SOURCES)).map((name): IconItem => ({
    id: name,
    component: (lucideIcons as unknown as Partial<Record<string, Component>>)[`${name}Icon`],
    componentProps: { strokeWidth: 1.5 },
    label: constructLucideIconLabel(name)
}));

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const pluginTabLocalisedConfigs = usePluginTabs();
const studioOptionConfigs = useStudioOptions();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// An area's icon is written to take the text colour, which an image cannot read, so it is given the grey of a line icon.
const contextAreaItems = computed(() =>
    (contextConfig.value?.areas ?? []).map((areaConfig): IconItem => {
        const { icon, id, label } = localiseConfig(areaConfig, localeId.value);
        return { id, icon: constructImageIcon(icon, resolveNeutralColor()), label };
    })
);
const dataFormatItems = computed(() =>
    Object.entries(DATA_FORMAT_ICON_CONFIGS).map(([id, iconConfig]): IconItem => ({ id, ...iconConfig, label: constructDataFormatLabel(id as DataFormatId) }))
);
const languageItems = SUPPORTED_LANGUAGES.map((language): IconItem => ({ id: language.id, imageURL: FLAG_URLS[language.flag], label: language.label }));

const iconGroups = computed((): IconGroup[] => [
    { id: 'logos', items: LOGO_ITEMS.filter((item) => !SIGN_IN_LOGO_NAMES.has(item.id)), titleKey: 'logos.title' },
    { id: 'studioOptions', items: studioOptionConfigs.value, titleKey: 'studioOptions.title' },
    { id: 'appIcons', items: APP_ICON_ITEMS, titleKey: 'appIcons.title' },
    { id: 'dataFormats', items: dataFormatItems.value, titleKey: 'dataFormats.title' },
    { id: 'pluginTypes', items: pluginTabLocalisedConfigs.value.filter((config) => config.icon != null), titleKey: 'pluginTypes.title' },
    { id: 'contextAreas', items: contextAreaItems.value, titleKey: 'contextAreas.title' },
    { id: 'connectors', items: localiseConfigs(connectorConfigs.value, localeId.value, true), titleKey: 'connectors.title' },
    { id: 'presenters', items: localiseConfigs(presenterConfigs.value, localeId.value, true), titleKey: 'presenters.title' },
    { id: 'cookbooks', items: localiseConfigs(cookbookConfigs.value, localeId.value, true), titleKey: 'cookbooks.title' },
    { id: 'tools', items: localiseConfigs(toolConfigs.value, localeId.value, true), titleKey: 'tools.title' },
    { id: 'signIn', items: LOGO_ITEMS.filter((item) => SIGN_IN_LOGO_NAMES.has(item.id)), titleKey: 'signIn.title' },
    { id: 'languages', items: languageItems, titleKey: 'languages.title' },
    { id: 'lucide', items: LUCIDE_ITEMS, titleKey: 'lucide.title' }
]);

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Labels an icon with its file's name as words, such as 'Studio Home' for 'StudioHomeIcon.vue'.
function constructComponentItems(components: Record<string, Component>, suffixPattern: RegExp): IconItem[] {
    return Object.entries(components).map(([path, component]) => {
        const id = path.slice(path.lastIndexOf('/') + 1, -'.vue'.length);
        const name = id.replace(suffixPattern, '');
        return { id, component, label: suffixPattern.source.startsWith('Icon') ? name.replaceAll(/(?<=[a-z])(?=[A-Z])/g, ' ') : name };
    });
}
</script>

<template>
    <div class="flex flex-col" data-region="IconsPanel">
        <section
            v-for="(group, groupIndex) in iconGroups"
            :key="group.id"
            :aria-labelledby="`icons-${group.id}`"
            :class="{ 'mt-5 border-t border-separator pt-4': groupIndex > 0 }"
            :data-icon-group="group.id"
        >
            <h3 :id="`icons-${group.id}`" class="heading-section">
                {{ t(TEXT, group.titleKey) }} <span class="font-normal text-muted tabular-nums">{{ group.items.length }}</span>
            </h3>
            <ul class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-3 gap-y-5">
                <li v-for="item in group.items" :key="item.id" class="flex min-w-0 flex-col items-center gap-y-2 text-center text-xs">
                    <component :is="item.component" v-if="item.component" v-bind="item.componentProps" aria-hidden="true" class="size-7 flex-none" />
                    <img v-else-if="item.imageURL" alt="" class="h-7 w-auto flex-none" :src="item.imageURL" />
                    <ConfigIcon v-else class="size-7" :icon="item.icon" :icon-dark="item.iconDark" />
                    <span class="max-w-full wrap-anywhere">{{ item.label }}</span>
                </li>
            </ul>
        </section>
    </div>
</template>
