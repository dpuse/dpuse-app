<script setup lang="ts">
// ── External Dependencies & Registrations
import DOMPurify from 'dompurify';
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';

// ── DPUse Framework
import { AppError, loadPresenter, localiseReference } from '@dpuse/dpuse-shared';
import type { ComponentReferenceConfig, LocalisedReference, PresenterInterface } from '@dpuse/dpuse-shared';

// ── Local Framework
import { appearanceIsDark } from '@/state/appearance';
import type { DataSource } from '@/composables/useDataWindow';
import { GRID_DETAIL_MASTER_LIST_WIDTH } from '@/components/ui/grid/gridDetail';
import { hasReportedAppError } from '@/observability/errorTracking';
import { t } from '@/state/locale';
import { TEXT } from './PresentationsPanel_.json';
import { type AppFailure, raiseAppFailure, raiseFailure } from '@/state/errors';
import { presenterConfigs, toolConfigs, useConfigsReady } from '@/state/configs';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import SelectPlaceholder from '@/components/ui/placeholder/SelectPlaceholder.vue';
import Separator from '@/components/ui/Separator.vue';
import StudioHeader from '@/features/studio/_components/StudioHeader.vue';
import StudioLayout from '@/features/studio/_components/StudioLayout.vue';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const activePresentationReference = shallowRef<LocalisedReference<ComponentReferenceConfig>>();
const container = useTemplateRef<HTMLDivElement>('container');
const presentationReferences = shallowRef<LocalisedReference<ComponentReferenceConfig>[]>();
const presenters: PresenterInterface[] = [];
// Keyed by reference object, so entries for references dropped on a retry become unreachable and need no explicit clear.
const presenterByPresentationReference = new WeakMap<LocalisedReference<ComponentReferenceConfig>, PresenterInterface>();

// A render failure is confined to the detail pane, so it is held separately and presented there.
const renderFailure = shallowRef<AppFailure | undefined>();
const renderIsPending = ref(false); // The detail is blank while the presenter draws, so the wait is shown.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const presentationReferencesDataSource = computed((): DataSource<LocalisedReference<ComponentReferenceConfig>> => ({
    rowCount: presentationReferences.value?.length,
    getRows: (start: number, end: number): Promise<{ rows: LocalisedReference<ComponentReferenceConfig>[] }> =>
        Promise.resolve({ rows: (presentationReferences.value ?? []).slice(start, end) })
}));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

watch(appearanceIsDark, (isDark) => {
    for (const presenter of presenters) presenter.setColorMode(isDark ? 'dark' : 'light');
});

// Each selection gets a new detail container, which mounts only after the previous one has faded out. Rendering when the
// container appears, rather than straight after the click, means the presentation always lands in the visible one.
watch(container, (element) => {
    if (element) void renderPresentation(element);
});

onMounted(() => {
    void loadPresenters();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleRetryRender(): void {
    if (container.value) void renderPresentation(container.value);
}

function handleSelectPresentation(presentationReference: LocalisedReference<ComponentReferenceConfig> | undefined): void {
    renderFailure.value = undefined;
    activePresentationReference.value = presentationReference;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

async function renderPresentation(element: HTMLDivElement): Promise<void> {
    renderFailure.value = undefined;
    const presentationReference = activePresentationReference.value;
    if (!presentationReference) return;
    const presenter = presenterByPresentationReference.get(presentationReference);
    if (!presenter) return;

    renderIsPending.value = true;
    try {
        await presenter.render(presentationReference, element);
    } catch (error) {
        const data = { presentationReferenceId: presentationReference.id };
        renderFailure.value = raiseFailure(new AppError('Failed to render presentation.', 'dpuse-app.PresentationsPanel.renderPresentation', { data, cause: error }));
    } finally {
        if (container.value === element) renderIsPending.value = false; // A newer selection has its own container and owns the busy state.
    }
}

// Each presenter is loaded independently so that one unavailable module costs only its own presentations.
async function loadPresenters(): Promise<void> {
    presenters.length = 0;
    presentationReferences.value = undefined;

    await useConfigsReady();

    const failedPresenterIds: string[] = [];
    for (const presenterConfig of presenterConfigs.value) {
        try {
            const presenter = await loadPresenter(presenterConfig, toolConfigs.value, appearanceIsDark.value ? 'dark' : 'light', (html) => DOMPurify.sanitize(html));
            presenters.push(presenter);

            const newPresentationReferences = presenter.list().map((presentationReference) => localiseReference(presentationReference, 'en')); // TODO: Could also use 'presenterConfig.presentations', though it is a map, not an array.
            for (const presentationReference of newPresentationReferences) presenterByPresentationReference.set(presentationReference, presenter);
            presentationReferences.value = [...(presentationReferences.value ?? []), ...newPresentationReferences];
        } catch (error) {
            failedPresenterIds.push(presenterConfig.id);
            const data = { presenterConfigId: presenterConfig.id };
            void hasReportedAppError(new AppError('Failed to load presenter.', 'dpuse-app.PresentationsPanel.loadPresenters', { data, cause: error }));
        }
    }

    // An undefined count reads as 'not yet known' and leaves the grid busy indefinitely, so confirm an empty result.
    presentationReferences.value ??= [];

    if (failedPresenterIds.length === 0) return;

    // Individual failures are reported above; this one drives the notice, so it names the presenters rather than a cause.
    const data = { failedPresenterIds };
    // Announced rather than shown above the list: the presenters that did load are in it, so this has taken no space
    // here. Covering the list to report two failures would hide the three that work.
    raiseAppFailure(
        new AppError(`Failed to load ${String(failedPresenterIds.length)} of ${String(presenterConfigs.value.length)} presenters.`, 'dpuse-app.PresentationsPanel.loadPresenters', {
            data
        }),
        { retry: () => void loadPresenters() }
    );
}
</script>

<template>
    <StudioLayout>
        <!-- Header -->
        <StudioHeader class="flex-none px-page" :title="t(TEXT, 'explorePresentations.title')" />

        <!-- Body -->
        <Separator />
        <GridDetailPanel
            :selected-item="activePresentationReference"
            class="min-h-0 flex-1"
            :data-source="presentationReferencesDataSource"
            :is-compact="true"
            :max-grid-width="GRID_DETAIL_MASTER_LIST_WIDTH"
            scroll-area-padding-top="8px"
        >
            <template #item="{ item }">
                <ConfigCard v-if="item" :config="item" :is-compact="true" :selected="item.id === activePresentationReference?.id" @click="handleSelectPresentation(item)" />
            </template>

            <template #detail>
                <ErrorNotice v-if="renderFailure" :failures="[renderFailure]" @retry="handleRetryRender" />
                <BusyBar v-if="renderIsPending" class="mx-page" />
                <!-- 'relative' keeps the charts' hidden screen-reader announcers inside the scroll area. Without it they are
                     placed against an outer element, escape the clipping and make the whole page scroll. The 'math'
                     variant stops maths fractions using a smaller font. -->
                <div
                    v-show="!renderFailure"
                    ref="container"
                    :aria-busy="renderIsPending"
                    class="dpuse-prose relative min-h-0 flex-1 overflow-y-scroll overscroll-y-none px-page pt-4 focus-visible:-outline-offset-2 [&_math_*]:[font-size:inherit]"
                    data-markdown
                />
            </template>

            <template #no-selection>
                <SelectPlaceholder :message="'Select a presentation from the list.'" />
            </template>
        </GridDetailPanel>
    </StudioLayout>
</template>
