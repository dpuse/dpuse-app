<script setup lang="ts">
// How the app looks and the language it is in. The session menu has the same settings for quick access. They are saved in
// the browser, not the user's account, so a guest can change them too. It is the section's only page, so the sidebar has no items for it.

// ── Local Framework
import { provideManageTrail } from '../_manage/manageSection';
import { t } from '@/state/locale';
import { TEXT } from './SessionGeneralPanel_.json';

// ── Static Components
import AppearanceChooser from '../_settings/AppearanceChooser.vue';
import LanguageSelect from '../_settings/LanguageSelect.vue';
import ManageHeader from '../_manage/ManageHeader.vue';
import RegionSelect from '../_settings/RegionSelect.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

provideManageTrail(() => ({ id: 'summary', label: t(TEXT, 'summary.label') }));
</script>

<template>
    <ManageHeader />

    <!-- Page ─ 'contain-inline-size' keeps the page to the width of the dialog, because a scroll area grows to fit its
         content's width. -->
    <ScrollArea class="flex-1" :label="t(TEXT, 'summary.label')" :scroll-area-padding-right="0">
        <div class="flex max-w-4xl flex-col px-page pt-4 pb-[calc(1.5rem+var(--dialog-foot-inset))] contain-inline-size" data-region="SessionGeneralPanel">
            <p class="text-sm text-muted">{{ t(TEXT, 'summary.text') }}</p>

            <!-- Appearance -->
            <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4">
                <h3 class="heading-section">{{ t(TEXT, 'appearance.label') }}</h3>
                <p class="text-sm text-muted">{{ t(TEXT, 'appearance.text') }}</p>
                <AppearanceChooser class="max-w-sm" />
            </section>

            <!-- Language & Region -->
            <section class="mt-5 flex flex-col gap-y-3 border-t border-separator pt-4">
                <h3 class="heading-section">{{ t(TEXT, 'language.label') }}</h3>
                <p class="text-sm text-muted">{{ t(TEXT, 'language.text') }}</p>
                <LanguageSelect class="max-w-sm" />
                <RegionSelect class="max-w-sm" />
            </section>
        </div>
    </ScrollArea>
</template>
