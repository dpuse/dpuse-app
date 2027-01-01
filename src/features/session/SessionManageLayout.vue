<script setup lang="ts">
// The dialog where the user manages their settings, account, data and plugins, and reads about DPUse. Its sidebar
// names the sections, with the items of the open one listed under its name, and the chosen item's details show beside it.
// Each section has its own 'dlg' value in the URL, so a link can open any of them.

// ── External Dependencies & Registrations
import { useRoute } from 'vue-router';
import { useScroll } from '@vueuse/core';
import { ChevronRightIcon, HardDriveIcon, InfoIcon, PuzzleIcon, SettingsIcon, UserCogIcon } from '@lucide/vue';
import { type Component, computed, provide, shallowRef, useTemplateRef } from 'vue';

// ── Local Framework
import { defineLazyComponent } from '@/utilities/index.ts';
import { GRID_DETAIL_MASTER_LIST_WIDTH } from '@/components/ui/grid/gridDetail';
import { restoredSelectionId } from '@/state/assistantHandoff';
import { sessionIsAuthenticated } from '@/state/session';
import { t } from '@/state/locale';
import { TEXT } from './SessionManageLayout_.json';
import { useDialogs } from '@/state/dialogs';
import { constructSectionListId, manageContextKey, type ManageSectionId } from './_manage/manageSection';

// ── Static Components
import MasterDetailPanel from '@/components/ui/MasterDetailPanel.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import WorkspaceLogo from '@/components/branding/WorkspaceLogo.vue';

// ── Dynamic Components
const SessionAboutPanel = defineLazyComponent(() => import('./aboutPanel/SessionAboutPanel.vue'), 'SessionAboutPanel');
const SessionAccountPanel = defineLazyComponent(() => import('./accountPanel/SessionAccountPanel.vue'), 'SessionAccountPanel');
const SessionDataPanel = defineLazyComponent(() => import('./dataPanel/SessionDataPanel.vue'), 'SessionDataPanel');
const SessionGeneralPanel = defineLazyComponent(() => import('./generalPanel/SessionGeneralPanel.vue'), 'SessionGeneralPanel');
const SessionPluginsPanel = defineLazyComponent(() => import('./pluginsPanel/SessionPluginsPanel.vue'), 'SessionPluginsPanel');

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Section {
    component: Component;
    hasSinglePage?: boolean; // Its name in the sidebar opens the page itself, with no items under it.
    icon: Component;
    id: ManageSectionId;
    isDisabled: boolean;
    label: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DETAIL_ITEM = { id: 'section' }; // One for every section, because a new id would remount the detail pane and lose the user's place in the section they left.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const route = useRoute();
const { currentDialogId, openDialog } = useDialogs();

// A guest has no account to manage, so that section is disabled.
const sections = computed<Section[]>(() => [
    { component: SessionGeneralPanel, hasSinglePage: true, icon: SettingsIcon, id: 'general', isDisabled: false, label: t(TEXT, 'general.label') },
    { component: SessionAccountPanel, icon: UserCogIcon, id: 'account', isDisabled: sessionIsAuthenticated.value !== true, label: t(TEXT, 'account.label') },
    { component: SessionDataPanel, icon: HardDriveIcon, id: 'data', isDisabled: false, label: t(TEXT, 'data.label') },
    { component: SessionPluginsPanel, icon: PuzzleIcon, id: 'plugins', isDisabled: false, label: t(TEXT, 'plugins.label') },
    { component: SessionAboutPanel, icon: InfoIcon, id: 'about', isDisabled: false, label: t(TEXT, 'about.label') }
]);
const currentSection = computed(() => sections.value.find((section) => section.id === currentDialogId.value));

// ── Panes
const masterDetailPanelComponent = useTemplateRef<{ closeDetail: () => void; isNarrow: boolean; openDetail: () => void }>('masterDetailPanel'); // Typed by what it exposes, because 'MasterDetailPanel' is generic.
const hasPluginInUrl = route.query.dlg === 'plugins' && route.query.plg != null; // A link to a plugin opens on it, not on the sidebar, on a narrow dialog.
const hasRestoredSelection = restoredSelectionId.value !== undefined; // The Assistant's link back and the notice that an issue is fixed open on an item, as a link to a plugin does.
provide(manageContextKey, {
    currentSection,
    isNarrow: computed(() => masterDetailPanelComponent.value?.isNarrow ?? false),
    closeDetail: () => masterDetailPanelComponent.value?.closeDetail(),
    openDetail: () => masterDetailPanelComponent.value?.openDetail()
});

// ── Sidebar
const sidebarScrollElement = shallowRef<HTMLElement>();
const { y: sidebarScrollTop } = useScroll(sidebarScrollElement);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleOpenSection(sectionId: ManageSectionId): void {
    if (sectionId !== currentDialogId.value) void openDialog(sectionId);
}

// On a narrow dialog the page replaces the sidebar, even when it is the page the user has just come back from.
async function handleOpenSinglePage(sectionId: ManageSectionId): Promise<void> {
    if (sectionId !== currentDialogId.value) await openDialog(sectionId); // Awaited so a narrow dialog never shows the section before it.
    masterDetailPanelComponent.value?.openDetail();
}
</script>

<template>
    <MasterDetailPanel
        ref="masterDetailPanel"
        class="min-h-0 flex-1"
        data-region="SessionManageLayout"
        :is-detail-initially-closed="!hasPluginInUrl && !hasRestoredSelection"
        :max-master-width="GRID_DETAIL_MASTER_LIST_WIDTH"
        :selected-item="DETAIL_ITEM"
    >
        <!-- Sidebar -->
        <template #master>
            <div class="flex min-h-0 flex-1 flex-col bg-backdrop [--scroll-fade-color:var(--backdrop)]">
                <!-- Title ─ The session menu's own title. 55px high over its line, as every dialog's
                     header is and as the name's row in the header beside it is, so the two titles share a line. The
                     line under it shows only while the sections are scrolled, to mark the edge they pass under. At the
                     top the title and its sections read as one list, which a line would split. The border is always
                     there, clear until it shows, so the title never moves. The Workspace logo leads it, in line with
                     the sections' icons under it and at their size. -->
                <h2
                    class="flex h-14 flex-none items-center gap-x-2 border-b pr-14 pl-page text-lg font-medium transition-colors duration-200"
                    :class="sidebarScrollTop > 0 ? 'border-separator' : 'border-transparent'"
                >
                    <WorkspaceLogo aria-hidden="true" class="size-5 flex-none" />
                    <span class="min-w-0 truncate">{{ t(TEXT, 'workspace.title') }}</span>
                </h2>

                <!-- Sections ─ 'contain-inline-size' stops a long label widening the scroll area, which grows to fit its
                     content's width and would then scroll sideways. -->
                <ScrollArea class="flex-1" has-edge-fades :scroll-area-padding-right="0" @initialised="sidebarScrollElement = $event">
                    <nav :aria-label="t(TEXT, 'workspace.title')" class="flex flex-col gap-y-1 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size">
                        <div v-for="section in sections" :key="section.id" class="flex flex-col">
                            <!-- Name ─ One section is always open, so the open one's name does nothing when selected. The name
                                 of a section with a single page opens that page, so it looks and behaves as an item does. -->
                            <h3 class="flex px-2">
                                <button
                                    v-if="section.hasSinglePage"
                                    :aria-current="section.id === currentSection?.id ? 'true' : undefined"
                                    class="flex min-w-0 flex-1 items-center gap-x-2 rounded-md p-2 text-left heading-section focus-visible:-outline-offset-2 disabled:opacity-50"
                                    :class="section.id === currentSection?.id ? 'state-selected hover:state-selected-hover' : 'not-disabled:hover:state-hover-row'"
                                    :disabled="section.isDisabled"
                                    type="button"
                                    @click="handleOpenSinglePage(section.id)"
                                >
                                    <component :is="section.icon" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                                    <span class="min-w-0 flex-1 truncate">{{ section.label }}</span>
                                </button>
                                <button
                                    v-else
                                    :aria-controls="constructSectionListId(section.id)"
                                    :aria-disabled="section.id === currentSection?.id"
                                    :aria-expanded="section.id === currentSection?.id"
                                    class="flex min-w-0 flex-1 items-center gap-x-2 rounded-md p-2 text-left heading-section focus-visible:-outline-offset-2 disabled:opacity-50"
                                    :class="section.id === currentSection?.id ? 'cursor-default' : 'not-disabled:hover:state-hover-row'"
                                    :disabled="section.isDisabled"
                                    type="button"
                                    @click="handleOpenSection(section.id)"
                                >
                                    <component :is="section.icon" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                                    <span class="min-w-0 flex-1 truncate">{{ section.label }}</span>
                                    <ChevronRightIcon
                                        aria-hidden="true"
                                        class="size-3.5 flex-none text-muted transition-transform duration-200 motion-reduce:transition-none"
                                        :class="{ 'rotate-90': section.id === currentSection?.id }"
                                        :stroke-width="2"
                                    />
                                </button>
                            </h3>

                            <!-- Items ─ Filled by the section, through 'ManageList'. It folds by its row's height. Folded, its
                                 items stay on the page, so 'inert' keeps them from the keyboard and screen readers. -->
                            <div
                                v-if="!section.hasSinglePage"
                                class="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
                                :class="section.id === currentSection?.id ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
                                :inert="section.id !== currentSection?.id"
                            >
                                <div :id="constructSectionListId(section.id)" class="flex min-h-0 flex-col overflow-hidden" />
                            </div>
                        </div>
                    </nav>
                </ScrollArea>
            </div>
        </template>

        <!-- Section ─ Kept alive while the dialog is open, so going to another section and back keeps the user's place. -->
        <template #detail>
            <KeepAlive>
                <component :is="currentSection.component" v-if="currentSection" :key="currentSection.id" />
            </KeepAlive>
        </template>
    </MasterDetailPanel>
</template>
