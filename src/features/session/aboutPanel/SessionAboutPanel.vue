<script setup lang="ts">
// What the user is running: the Workbench, the engine and the API, each with its version and what it does. None is a
// plugin, so they have a section of their own in the manage dialog.

// ── External Dependencies & Registrations
import { computed } from 'vue';
import { useQuery } from '@tanstack/vue-query';

// ── Local Framework
import { engineConfig } from '@/state/configs';
import { provideManageTrail } from '../_manage/manageSection';
import { retrieveApiVersion } from './_apiVersion';
import { t } from '@/state/locale';
import { TEXT } from './SessionAboutPanel_.json';
import { version } from '~/package.json';

// ── Static Components
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

provideManageTrail(() => ({ id: 'summary', label: t(TEXT, 'summary.label') }));

const { data: apiVersion } = useQuery({ queryKey: ['apiVersion'], queryFn: retrieveApiVersion });

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The engine's version is unknown until the configuration service announces the engine.
const engineVersionText = computed(() => (engineConfig.value ? t(TEXT, 'version.text', { version: engineConfig.value.version }) : t(TEXT, 'unknown.text')));

// The API's version is unknown until the API answers, and stays unknown when it cannot be reached.
const apiVersionText = computed(() => (apiVersion.value == null ? t(TEXT, 'unknown.text') : t(TEXT, 'version.text', { version: apiVersion.value })));
</script>

<template>
    <!-- Items ─ One page today. The item is still needed, because selecting it is what shows the page on a narrow dialog. -->
    <ManageList section-id="about">
        <ManageListItem is-current :label="t(TEXT, 'summary.label')" />
    </ManageList>

    <ManageHeader />

    <!-- 'contain-inline-size' keeps the page to the width of the dialog, because a scroll area grows to fit its content's
         width. -->
    <ScrollArea class="flex-1" :scroll-area-padding-right="0">
        <div class="flex max-w-4xl flex-col px-page pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" data-region="SessionAboutPanel">
            <!-- Workbench ─ The version of the page that is running, which may be older than the one deployed. -->
            <section class="flex flex-col gap-y-3" data-about="workbench">
                <h3 class="heading-section">{{ t(TEXT, 'workbench.title') }}</h3>
                <p class="text-sm text-muted">{{ t(TEXT, 'workbench.text') }}</p>
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                    <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                    <dd class="tabular-nums">{{ t(TEXT, 'version.text', { version }) }}</dd>
                </dl>
            </section>

            <!-- Engine -->
            <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4" data-about="engine">
                <h3 class="heading-section">{{ t(TEXT, 'engine.title') }}</h3>
                <p class="text-sm text-muted">{{ t(TEXT, 'engine.text') }}</p>
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                    <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                    <dd class="tabular-nums">{{ engineVersionText }}</dd>
                </dl>
            </section>

            <!-- API -->
            <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4" data-about="api">
                <h3 class="heading-section">{{ t(TEXT, 'api.title') }}</h3>
                <p class="text-sm text-muted">{{ t(TEXT, 'api.text') }}</p>
                <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
                    <dt class="text-muted">{{ t(TEXT, 'version.label') }}</dt>
                    <dd class="tabular-nums">{{ apiVersionText }}</dd>
                </dl>
            </section>
        </div>
    </ScrollArea>
</template>
