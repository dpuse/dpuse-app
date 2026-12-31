<script setup lang="ts">
// How the app looks and the language it is in. The session menu has the same settings for quick access. They are saved in
// the browser, not the user's account, so a guest can change them too.

// ── External Dependencies & Registrations
import { computed, ref } from 'vue';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { provideManageTrail } from '../_manage/manageSection';
import { t } from '@/state/locale';
import { TEXT } from './SessionAppearancePanel_.json';

// ── Static Components
import AppearanceChooser from '../_settings/AppearanceChooser.vue';
import LanguageSelect from '../_settings/LanguageSelect.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import ManageList from '../_manage/ManageList.vue';
import ManageListItem from '../_manage/ManageListItem.vue';
import RegionSelect from '../_settings/RegionSelect.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Page {
    id: 'appearance' | 'language';
    labelKey: keyof typeof TEXT;
    textKey: keyof typeof TEXT;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PAGES: Page[] = [
    { id: 'appearance', labelKey: 'appearance.label', textKey: 'appearance.text' },
    { id: 'language', labelKey: 'language.label', textKey: 'language.text' }
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPageId = ref<Page['id']>('appearance');

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const currentPage = computed(() => assertDefined(PAGES.find((page) => page.id === currentPageId.value)));
provideManageTrail(() => ({ id: currentPage.value.id, label: t(TEXT, currentPage.value.labelKey) }));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleSelectPage(pageId: Page['id']): void {
    currentPageId.value = pageId;
}
</script>

<template>
    <!-- Items -->
    <ManageList section-id="appearance">
        <ManageListItem v-for="page in PAGES" :key="page.id" :is-current="page.id === currentPageId" :label="t(TEXT, page.labelKey)" @select="handleSelectPage(page.id)" />
    </ManageList>

    <ManageHeader />

    <!-- Page ─ 'contain-inline-size' keeps the page to the width of the dialog, because a scroll area grows to fit its
         content's width. Keyed by page, so each one opens at its top. -->
    <ScrollArea :key="currentPageId" class="flex-1" :label="t(TEXT, currentPage.labelKey)" :scroll-area-padding-right="0">
        <div class="flex max-w-4xl flex-col gap-y-4 px-page pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" data-region="SessionAppearancePanel">
            <p class="text-sm text-muted">{{ t(TEXT, currentPage.textKey) }}</p>
            <AppearanceChooser v-if="currentPageId === 'appearance'" class="max-w-sm" />
            <template v-else>
                <LanguageSelect class="max-w-sm" />
                <RegionSelect class="max-w-sm" />
            </template>
        </div>
    </ScrollArea>
</template>
