<script setup lang="ts">
// What the user is running: the Workbench, the engine and the API, each with its version and what it does. None is a
// plugin, so they have a section of their own in the manage dialog. In development it also has the app's icons and theme,
// for whoever is working on them.

// ── External Dependencies & Registrations
import { useQuery } from '@tanstack/vue-query';
import { type Component, computed, ref } from 'vue';

// ── Local Framework
import { engineConfig } from '@/state/configs';
import { provideManageTrail } from '../_manage/manageSection';
import { retrieveApiVersion } from './_apiVersion';
import { t } from '@/state/locale';
import { TEXT } from './SessionAboutPanel_.json';
import { version } from '~/package.json';
import { assertDefined, defineLazyComponent } from '@/utilities/index.ts';

// ── Static Components
import APILogo from '@/components/branding/APILogo.vue';
import EngineLogo from '@/components/branding/EngineLogo.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import WorkbenchLogo from '@/components/branding/WorkbenchLogo.vue';

// ── Dynamic Components ─ Development only. Production builds drop the branch, so the pages are never built.
const IconsPanel = import.meta.env.DEV ? defineLazyComponent(() => import('./icons/IconsPanel.vue'), 'IconsPanel') : undefined;
const ThemePanel = import.meta.env.DEV ? defineLazyComponent(() => import('./theme/ThemePanel.vue'), 'ThemePanel') : undefined;

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Page {
    id: 'icons' | 'summary' | 'theme';
    component?: Component; // None for the summary, which is this panel's own.
    labelKey: keyof typeof TEXT;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PAGES: Page[] = [
    { id: 'summary', labelKey: 'summary.label' },
    ...(IconsPanel ? [{ id: 'icons', component: IconsPanel, labelKey: 'icons.label' } as const] : []),
    ...(ThemePanel ? [{ id: 'theme', component: ThemePanel, labelKey: 'theme.label' } as const] : [])
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPageId = ref<Page['id']>('summary');

const { data: apiVersion } = useQuery({ queryKey: ['apiVersion'], queryFn: retrieveApiVersion });

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPage = computed(() => assertDefined(PAGES.find((page) => page.id === currentPageId.value)));
provideManageTrail(() => ({ id: currentPage.value.id, label: t(TEXT, currentPage.value.labelKey) }));

// The engine's version is unknown until the configuration service announces the engine.
const engineVersionText = computed(() => (engineConfig.value ? t(TEXT, 'version.text', { version: engineConfig.value.version }) : t(TEXT, 'unknown.text')));

// The API's version is unknown until the API answers, and stays unknown when it cannot be reached.
const apiVersionText = computed(() => (apiVersion.value == null ? t(TEXT, 'unknown.text') : t(TEXT, 'version.text', { version: apiVersion.value })));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectPage(pageId: Page['id']): void {
    currentPageId.value = pageId;
}
</script>

<template>
    <!-- Items ─ Only the summary in production. Its item is still needed, because selecting it is what shows the page on a
         narrow dialog. -->
    <ManageList section-id="about">
        <ManageListItem v-for="page in PAGES" :key="page.id" :is-current="page.id === currentPageId" :label="t(TEXT, page.labelKey)" @select="handleSelectPage(page.id)" />
    </ManageList>

    <ManageHeader />

    <!-- 'contain-inline-size' keeps the page to the width of the dialog, because a scroll area grows to fit its content's
         width. Keyed by page, so each one opens at its top. -->
    <ScrollArea :key="currentPageId" class="flex-1" :scroll-area-padding-right="0">
        <div class="flex max-w-4xl flex-col px-page pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" data-region="SessionAboutPanel">
            <component :is="currentPage.component" v-if="currentPage.component" />
            <template v-else>
                <!-- Workbench ─ The version of the page that is running, which may be older than the one deployed. -->
                <section class="flex flex-col gap-y-3" data-about="workbench">
                    <h3 class="flex items-center gap-x-2 heading-section">
                        <WorkbenchLogo aria-hidden="true" class="size-5 flex-none" />
                        {{ t(TEXT, 'workbench.title') }}
                    </h3>
                    <p class="text-sm text-muted">{{ t(TEXT, 'workbench.text') }}</p>
                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                        <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                        <dd class="tabular-nums">{{ t(TEXT, 'version.text', { version }) }}</dd>
                    </dl>
                </section>

                <!-- Engine -->
                <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4" data-about="engine">
                    <h3 class="flex items-center gap-x-2 heading-section">
                        <EngineLogo aria-hidden="true" class="size-5 flex-none" />
                        {{ t(TEXT, 'engine.title') }}
                    </h3>
                    <p class="text-sm text-muted">{{ t(TEXT, 'engine.text') }}</p>
                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                        <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                        <dd class="tabular-nums">{{ engineVersionText }}</dd>
                    </dl>
                </section>

                <!-- API -->
                <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4" data-about="api">
                    <h3 class="flex items-center gap-x-2 heading-section">
                        <APILogo aria-hidden="true" class="size-5 flex-none" />
                        {{ t(TEXT, 'api.title') }}
                    </h3>
                    <p class="text-sm text-muted">{{ t(TEXT, 'api.text') }}</p>
                    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                        <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                        <dd class="tabular-nums">{{ apiVersionText }}</dd>
                    </dl>
                </section>
            </template>
        </div>
    </ScrollArea>
</template>
