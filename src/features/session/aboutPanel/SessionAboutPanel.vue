<script setup lang="ts">
// What DPUse is made of: the app, its website and the services behind them, each with what it does, its address where
// that opens a page and, where the app can read it, its version. None is a plugin, so they have a section of their own
// in the manage dialog. The app's icons and theme are pages beside it.

// ── External Dependencies & Registrations
import { ExternalLinkIcon } from '@lucide/vue';
import { useQuery } from '@tanstack/vue-query';
import { type Component, computed, ref } from 'vue';

// ── Local Framework
import { engineConfig } from '@/state/configs';
import { version as hankoSdkVersion } from '~/node_modules/@teamhanko/hanko-frontend-sdk/package.json'; // By path, because the package does not export its 'package.json'.
import { provideManageTrail } from '../_manage/manageSection';
import { retrieveApiVersion } from './_apiVersion';
import { retrieveSampleDataVersion } from './_sampleDataVersion';
import { retrieveWebsiteVersion } from './_websiteVersion';
import { t } from '@/state/locale';
import { TEXT } from './SessionAboutPanel_.json';
import { version } from '~/package.json';
import { assertDefined, defineLazyComponent } from '@/utilities/index.ts';

// ── Static Components
import APILogo from '@/components/branding/APILogo.vue';
import AuthenticationLogo from '@/components/branding/AuthenticationLogo.vue';
import DPUseLogo from '@/components/branding/DPUseLogo.vue';
import EngineLogo from '@/components/branding/EngineLogo.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import SampleDataLogo from '@/components/branding/SampleDataLogo.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import StatusLogo from '@/components/branding/StatusLogo.vue';
import WorkbenchLogo from '@/components/branding/WorkbenchLogo.vue';

// ── Dynamic Components
const IconsPanel = defineLazyComponent(() => import('./icons/IconsPanel.vue'), 'IconsPanel');
const ThemePanel = defineLazyComponent(() => import('./theme/ThemePanel.vue'), 'ThemePanel');

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Page {
    id: 'icons' | 'summary' | 'theme';
    component?: Component; // None for the summary, which is this panel's own.
    labelKey: keyof typeof TEXT;
}

interface Part {
    host?: string; // Only for a part whose address opens a page. The others answer only the app, so no address is shown.
    id: 'api' | 'authentication' | 'engine' | 'sampleData' | 'status' | 'website' | 'workbench';
    logo: Component;
    textKey: keyof typeof TEXT;
    titleKey: keyof typeof TEXT;
    versionLabelKey?: keyof typeof TEXT; // Only where the version is not the part's own.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PAGES: Page[] = [
    { id: 'summary', labelKey: 'summary.label' },
    { id: 'icons', component: IconsPanel, labelKey: 'icons.label' },
    { id: 'theme', component: ThemePanel, labelKey: 'theme.label' }
];
// The website comes first, as where people meet DPUse, then the app, the services behind it, and the status of them all.
const PARTS: Part[] = [
    { host: 'www.dpuse.app', id: 'website', logo: DPUseLogo, textKey: 'website.text', titleKey: 'website.title' },
    { host: 'my.dpuse.app', id: 'workbench', logo: WorkbenchLogo, textKey: 'workbench.text', titleKey: 'workbench.title' },
    { id: 'engine', logo: EngineLogo, textKey: 'engine.text', titleKey: 'engine.title' },
    { id: 'api', logo: APILogo, textKey: 'api.text', titleKey: 'api.title' },
    { id: 'authentication', logo: AuthenticationLogo, textKey: 'authentication.text', titleKey: 'authentication.title', versionLabelKey: 'sdkVersion.label' },
    { id: 'sampleData', logo: SampleDataLogo, textKey: 'sampleData.text', titleKey: 'sampleData.title' },
    { host: 'status.dpuse.app', id: 'status', logo: StatusLogo, textKey: 'status.text', titleKey: 'status.title' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPageId = ref<Page['id']>('summary');

const { data: apiVersion } = useQuery({ queryKey: ['apiVersion'], queryFn: retrieveApiVersion });
const { data: sampleDataVersion } = useQuery({ queryKey: ['sampleDataVersion'], queryFn: retrieveSampleDataVersion });
const { data: websiteVersion } = useQuery({ queryKey: ['websiteVersion'], queryFn: retrieveWebsiteVersion });

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPage = computed(() => assertDefined(PAGES.find((page) => page.id === currentPageId.value)));
provideManageTrail(() => ({ id: currentPage.value.id, label: t(TEXT, currentPage.value.labelKey) }));

// The versions the app can read. The engine's is unknown until the configuration service announces the engine, and the
// API's, the sample data's and the website's until each answers. The Workbench's is the page's that is running, which
// may be older than the one deployed.
// Hanko does not publish the version of its service, so authentication shows that of the Hanko SDK in the app.
const versionTexts = computed((): Partial<Record<Part['id'], string>> => ({
    api: constructVersionText(apiVersion.value),
    authentication: constructVersionText(hankoSdkVersion),
    engine: constructVersionText(engineConfig.value?.version),
    sampleData: constructVersionText(sampleDataVersion.value),
    website: constructVersionText(websiteVersion.value),
    workbench: constructVersionText(version)
}));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectPage(pageId: Page['id']): void {
    currentPageId.value = pageId;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructVersionText(partVersion: string | undefined): string {
    return partVersion == null ? t(TEXT, 'unknown.text') : t(TEXT, 'version.text', { version: partVersion });
}
</script>

<template>
    <!-- Items -->
    <ManageList section-id="about">
        <ManageListItem v-for="page in PAGES" :key="page.id" :is-current="page.id === currentPageId" :label="t(TEXT, page.labelKey)" @select="handleSelectPage(page.id)" />
    </ManageList>

    <ManageHeader />

    <!-- 'contain-inline-size' keeps the page to the width of the dialog, because a scroll area grows to fit its content's
         width. Keyed by page, so each one opens at its top. Labelled, because a
         page with nothing in it to focus can then still be focused and scrolled with the keyboard. -->
    <ScrollArea :key="currentPageId" class="flex-1" :label="t(TEXT, currentPage.labelKey)" :scroll-area-padding-right="0">
        <div class="flex max-w-4xl flex-col px-page pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" data-region="SessionAboutPanel">
            <component :is="currentPage.component" v-if="currentPage.component" />
            <template v-else>
                <section
                    v-for="(part, index) in PARTS"
                    :key="part.id"
                    class="flex flex-col gap-y-3"
                    :class="{ 'mt-5 border-t border-separator pt-4': index > 0 }"
                    :data-about="part.id"
                >
                    <h3 class="flex items-center gap-x-2 heading-section">
                        <component :is="part.logo" aria-hidden="true" class="size-5 flex-none" />
                        {{ t(TEXT, part.titleKey) }}
                    </h3>
                    <p class="text-sm text-muted">{{ t(TEXT, part.textKey) }}</p>
                    <dl v-if="versionTexts[part.id] || part.host" class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                        <template v-if="versionTexts[part.id]">
                            <dt class="text-muted">{{ t(TEXT, part.versionLabelKey ?? 'version.label') }}</dt>
                            <dd class="tabular-nums">{{ versionTexts[part.id] }}</dd>
                        </template>
                        <template v-if="part.host">
                            <dt class="text-muted">{{ t(TEXT, 'address.label') }}</dt>
                            <dd class="min-w-0">
                                <a
                                    class="inline-flex max-w-full items-center gap-x-1 text-accent hover:text-accent-hover hover:underline hover:decoration-accent-hover/40 hover:underline-offset-2"
                                    :href="`https://${part.host}`"
                                    rel="noopener noreferrer"
                                    target="_blank"
                                >
                                    <span class="min-w-0 truncate">{{ part.host }}</span>
                                    <ExternalLinkIcon aria-hidden="true" class="size-3.5 flex-none" :stroke-width="2" />
                                </a>
                            </dd>
                        </template>
                    </dl>
                </section>
            </template>
        </div>
    </ScrollArea>
</template>
