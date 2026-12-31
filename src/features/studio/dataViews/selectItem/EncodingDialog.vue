<script setup lang="ts">
// ── External Dependencies & Registrations
import type { ColumnDef } from '@tanstack/vue-table';
import { ArrowLeftRightIcon, CheckIcon, SheetIcon, TextAlignStartIcon, XIcon } from '@lucide/vue';
import { type Component, computed, markRaw, onBeforeUnmount, ref, shallowReactive, shallowRef, useId, watch } from 'vue';

// ── DPUse Framework
import { formatNumberAsDecimalNumber } from '@dpuse/dpuse-shared';

// ── Local Framework
import { constructFittedColumnWidth } from '@/components/ui/table/tableColumnWidth';
import type { DataSource } from '@/composables/useDataWindow';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import type { TableFeatureSet } from '@/components/ui/table/tableFeatures.ts';
import { TEXT } from './EncodingDialog_.json';
import { viewportIsWide } from '@/state/device';
import { formatLocaleId, t } from '@/state/locale';
import { PILL_CLASSES, SEGMENT_GROUP_CLASSES } from '@/components/ui/action/action';

// ── Static Components
import Dialog from '@/components/ui/dialog/Dialog.vue';
import OptionList from '@/components/ui/OptionList.vue';
import PillSegment from '@/components/ui/action/PillSegment.vue';
import SegmentButton from '@/components/ui/action/SegmentButton.vue';
import Table from '@/components/ui/table/Table.vue';
import TextViewer from '@/components/ui/text/TextViewer.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type PreviewTabId = 'table' | 'text';

// The item's text as one encoding reads it, and the records that text parses into.
export interface EncodingPreview {
    columnLabels: string[]; // Empty for an item that is not a table, which then shows its text alone.
    rows: EncodingPreviewRow[]; // The records, without a header record.
    replacementCharacterCount: number | undefined; // How many characters the encoding could not read. Undefined when no text was decoded.
    text: string | undefined;
}

export type EncodingPreviewRow = Record<string, string | null>; // A record's values by column position, as the preview table holds them.

// ── Template Notes ─ The title's up and down arrows are the icon of the button that opens the dialog, and stand for
// stepping through the encodings.

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const PREVIEW_TABS: { icon: Component; id: PreviewTabId; labelKey: 'tab.table.label' | 'tab.text.label' }[] = [
    { icon: markRaw(SheetIcon), id: 'table', labelKey: 'tab.table.label' },
    { icon: markRaw(TextAlignStartIcon), id: 'text', labelKey: 'tab.text.label' }
]; // In the order, and with the icons, of the item's own preview tabs.
const MINIMUM_COLUMN_WIDTH_PX = 72; // As in the preview table, so a column of short values keeps its label in view.
const CHARACTER_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const SAMPLE_CHARACTER_LIMIT = 40; // About what fits on one line of the list.
const SAMPLE_LEAD_CHARACTER_COUNT = 6; // Characters shown before the sample's first non-ASCII one, so it is seen in its word.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Shows an item's text as each encoding reads it, so the user can step through the encodings and pick the one that
// reads best. Nothing changes outside the dialog until 'Apply'. Mounted only while open.
const {
    initialOptionId,
    options,
    readPreview,
    sampledOptionIds = []
} = defineProps<{
    initialOptionId: string; // The encoding in use as the dialog opens.
    options: SelectOption[]; // The encodings, as the encoding select lists them.
    readPreview: (optionId: string) => Promise<EncodingPreview>;
    sampledOptionIds?: string[]; // The encodings that show a sample of the text in the list, such as those detected. Each costs a read as the dialog opens.
}>();
const emit = defineEmits<{ choose: [optionId: string]; close: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const elementIdPrefix = useId();
const selectedOptionId = ref(initialOptionId);
const selectedPreviewTabId = ref<PreviewTabId>('text'); // The text first, because every item has it and a wrong encoding shows in it.

// ── Preview ─ The last text read stays on show while the next encoding's is read, so the view does not blink as the
// user steps through the list.
const preview = shallowRef<EncodingPreview>();
const previewHasFailed = ref(false);
const previewRequestNumber = ref(0); // Counts the reads, so a slow one that finishes after a later one is ignored.

// ── Reads ─ Each encoding is read once. Going back to one shows its text at once, and its sample in the list comes from
// the same read.
const previewReadsByOptionId = new Map<string, Promise<EncodingPreview>>(); // Reads under way or finished, so two askers share one.
const previewsByOptionId = shallowReactive(new Map<string, EncodingPreview>());
const dialogIsClosed = ref(false); // Stops the sample reads once the dialog has gone.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const selectedOptionLabel = computed(() => options.find((option) => option.id === selectedOptionId.value)?.label ?? '');
const previewStatusText = computed(() => {
    if (previewHasFailed.value) return t(TEXT, 'preview.failed.error');
    if (preview.value == null) return t(TEXT, 'preview.pending.text');
    const count = preview.value.replacementCharacterCount;
    if (count == null || count === 0) return t(TEXT, 'unreadable.none.text');
    return t(TEXT, count === 1 ? 'unreadable.one.text' : 'unreadable.other.text', { count: formatNumberAsDecimalNumber(count, 0, 0, formatLocaleId.value) });
});
const useIsDisabled = computed(() => previewHasFailed.value || selectedOptionId.value === initialOptionId); // Using the encoding already in use would change nothing, and one that could not be read cannot be used.
// ── Table ─ The records under the text, so the user sees the names and values as the table will show them. Columns are
// keyed by position, as in the preview table, because two columns can share a label.
const tableColumnDefinitions = computed<ColumnDef<TableFeatureSet, EncodingPreviewRow>[]>(() => {
    const rows = preview.value?.rows ?? [];
    return (preview.value?.columnLabels ?? []).map((label, index) => ({
        accessorKey: String(index),
        header: label,
        minSize: MINIMUM_COLUMN_WIDTH_PX,
        size: Math.max(
            constructFittedColumnWidth(
                label,
                rows.map((row) => row[String(index)] ?? '')
            ),
            MINIMUM_COLUMN_WIDTH_PX
        )
    }));
});
const tableDataSource = computed<DataSource<EncodingPreviewRow>>(() => {
    const rows = preview.value?.rows ?? [];
    return { getRows: (start: number, end: number): Promise<{ rows: EncodingPreviewRow[] }> => Promise.resolve({ rows: rows.slice(start, end) }), rowCount: rows.length };
});

// A sample for each encoding read so far that is asked to show one.
const sampleTextsByOptionId = computed(() => {
    const sampleTexts = new Map<string, string>();
    for (const optionId of sampledOptionIds) {
        const sampleText = constructSampleText(previewsByOptionId.get(optionId)?.text);
        if (sampleText != null) sampleTexts.set(optionId, sampleText);
    }
    return sampleTexts;
});
const previewHasWarning = computed(() => previewHasFailed.value || (preview.value?.replacementCharacterCount ?? 0) > 0);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// Immediate, so the encoding in use is read as the dialog opens.
watch(
    selectedOptionId,
    async (optionId) => {
        const requestNumber = ++previewRequestNumber.value;
        try {
            const newPreview = await readOptionPreview(optionId);
            if (requestNumber !== previewRequestNumber.value) return;
            preview.value = newPreview;
            previewHasFailed.value = false;
        } catch {
            // The failure is shown in the dialog. The text of the last encoding read is cleared, so it is not taken for
            // this one's.
            if (requestNumber !== previewRequestNumber.value) return;
            preview.value = undefined;
            previewHasFailed.value = true;
        }
    },
    { immediate: true }
);

// Samples ─ Read one at a time after the encoding in use, so they never hold up the text the user is looking at. An
// encoding that fails to read shows no sample, and says so only if it is selected.
watch(
    () => sampledOptionIds,
    async (optionIds) => {
        for (const optionId of optionIds) {
            if (dialogIsClosed.value) return;
            try {
                await readOptionPreview(optionId);
            } catch {
                continue;
            }
        }
    },
    { immediate: true }
);

onBeforeUnmount(() => {
    dialogIsClosed.value = true;
});

// ── Preview Tabs ─ A wide screen shows the text or the table, one at a time, so each has the whole height. A narrow
// screen shows the text alone, with no tabs, because a table there would get a few narrow columns. The table tab is
// disabled for an item that is not a table, and for an encoding that could not be read.
const tableIsAvailable = computed(() => tableColumnDefinitions.value.length > 0);
const currentPreviewTabId = computed<PreviewTabId>(() => (viewportIsWide.value && tableIsAvailable.value ? selectedPreviewTabId.value : 'text'));

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// The arrow keys, Home and End move between the tabs and show the tab they land on, as the item's own preview tabs do.
function handleNavigatePreviewTabs(event: KeyboardEvent): void {
    if (!tableIsAvailable.value) return;
    const otherTabId = currentPreviewTabId.value === 'table' ? 'text' : 'table';
    const nextTabIdByKey: Partial<Record<string, PreviewTabId>> = { ArrowLeft: otherTabId, ArrowRight: otherTabId, End: 'text', Home: 'table' };
    const nextTabId = nextTabIdByKey[event.key];
    if (nextTabId === undefined) return;
    event.preventDefault();
    selectedPreviewTabId.value = nextTabId;
    const tabElements = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabElements?.[PREVIEW_TABS.findIndex((previewTab) => previewTab.id === nextTabId)]?.focus();
}

// Enter in the list also comes here, so it uses an encoding only when the button would.
function handleChoose(): void {
    if (useIsDisabled.value) return;
    emit('choose', selectedOptionId.value);
}

function handleClose(): void {
    emit('close');
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function createPreviewTabElementId(previewTabId: PreviewTabId): string {
    return `${elementIdPrefix}-tab-${previewTabId}`;
}

function readOptionPreview(optionId: string): Promise<EncodingPreview> {
    const heldRead = previewReadsByOptionId.get(optionId);
    if (heldRead != null) return heldRead;
    const read = readAndKeepPreview(optionId);
    previewReadsByOptionId.set(optionId, read);
    return read;
}

// A failed read is forgotten, so selecting the encoding again tries again.
async function readAndKeepPreview(optionId: string): Promise<EncodingPreview> {
    try {
        const newPreview = await readPreview(optionId);
        previewsByOptionId.set(optionId, newPreview);
        return newPreview;
    } catch (error) {
        previewReadsByOptionId.delete(optionId);
        throw error;
    }
}

// A short piece of the text around its first non-ASCII character, kept to that character's line. ASCII characters read
// the same in almost every encoding, so text without any other shows no sample. Cut by whole characters as a reader
// sees them, so a letter is never parted from its accent.
function constructSampleText(text: string | undefined): string | undefined {
    if (text == null) return;
    const firstIndex = text.search(/\P{ASCII}/u);
    if (firstIndex === -1) return;
    const lineStartIndex = Math.max(text.lastIndexOf('\n', firstIndex), text.lastIndexOf('\r', firstIndex)) + 1;
    const lineEndOffset = text.slice(firstIndex).search(/[\r\n]/u);
    const lineEndIndex = lineEndOffset === -1 ? text.length : firstIndex + lineEndOffset;
    const leadCharacters = segmentCharacters(text.slice(lineStartIndex, firstIndex)).slice(-SAMPLE_LEAD_CHARACTER_COUNT);
    const characters = [...leadCharacters, ...segmentCharacters(text.slice(firstIndex, lineEndIndex))].slice(0, SAMPLE_CHARACTER_LIMIT);
    return characters.join('').trim();
}

function segmentCharacters(text: string): string[] {
    return Array.from(CHARACTER_SEGMENTER.segment(text), ({ segment }) => segment);
}
</script>

<template>
    <!-- The same width as the Workspace dialog, because both are a list beside the detail of what is selected in it. -->
    <Dialog :icon="ArrowLeftRightIcon" is-open max-width="72rem" sizing="full" :title="t(TEXT, 'compare.title')" @close="handleClose">
        <!-- Body ─ The encodings beside the text from 'md' up, and above it on a narrow screen, where the list takes at
             most three fifths of the height so the text is always in view. A narrow screen has no table, which leaves
             the list more room. -->
        <div class="flex min-h-0 flex-1 flex-col md:flex-row">
            <OptionList
                v-model="selectedOptionId"
                class="max-h-3/5 flex-none border-b border-separator md:max-h-none md:w-master-list md:border-r md:border-b-0"
                :label="t(TEXT, 'encodings.aria')"
                :options="options"
                @confirm="handleChoose"
            >
                <!-- Sample ─ The text as this encoding reads it, to rule encodings out at a glance. Indented under its name
                     with a line down its left side, and paler than the names, so it reads as belonging to the name and the
                     list still reads as a list of names. On a hovered or selected row it takes the darker muted grey,
                     because the paler one is too faint over a row's fill. Seen only: read aloud it would be noise before
                     every option's name, and the text beside the list is read out instead. '<bdi>' keeps right-to-left
                     text from reordering the row. -->
                <template #option-note="{ option }">
                    <span
                        v-if="sampleTextsByOptionId.has(option.id)"
                        aria-hidden="true"
                        class="mt-0.5 mb-1 ml-1 block truncate border-l-2 border-separator pl-2 font-mono text-xs text-subtle in-data-[state=checked]:text-muted in-[[role=option]:hover]:text-muted"
                    >
                        <bdi>{{ sampleTextsByOptionId.get(option.id) }}</bdi>
                    </span>
                </template>
            </OptionList>

            <!-- Preview ─ Names the encoding and how cleanly it read, and is read out as the selection moves. The space
                 between the two parts is for screen readers, which would otherwise run them together. The head takes the
                 grey of the table's column headers under it, as a toolbar over a table does. -->
            <section :aria-label="t(TEXT, 'preview.aria')" class="relative flex min-h-0 min-w-0 flex-1 flex-col">
                <!-- Head ─ The status, and on a wide screen the tabs that choose what is shown under it, as icon
                     buttons with the item's own preview icons, in a segmented control, because a head bar is not the
                     top edge of what it switches. The head has no padding at its end, so the last segment meets the
                     dialog's edge. The head is 40px high with its line, as the table's column headers under it are, and
                     grows when a long status wraps. -->
                <div class="flex min-h-10 flex-none items-stretch gap-x-4 border-b border-separator bg-backdrop pl-4 text-sm" :class="{ 'pr-5': !viewportIsWide }">
                    <p aria-live="polite" class="flex min-w-0 flex-1 flex-wrap content-center items-baseline gap-x-3 py-2">
                        <span class="text-emphasis">{{ selectedOptionLabel }}</span>
                        {{ ' ' }}
                        <span :class="previewHasWarning ? 'text-warning-text' : 'text-muted'">{{ previewStatusText }}</span>
                    </p>
                    <div v-if="viewportIsWide" :aria-label="t(TEXT, 'previewTabs.aria')" :class="SEGMENT_GROUP_CLASSES" role="tablist">
                        <SegmentButton
                            v-for="previewTab in PREVIEW_TABS"
                            :id="createPreviewTabElementId(previewTab.id)"
                            :key="previewTab.id"
                            :accessible-label="t(TEXT, previewTab.labelKey)"
                            :aria-controls="`${elementIdPrefix}-panel`"
                            :aria-selected="previewTab.id === currentPreviewTabId"
                            :disabled="previewTab.id === 'table' && !tableIsAvailable"
                            :is-selected="previewTab.id === currentPreviewTabId"
                            role="tab"
                            :tabindex="previewTab.id === currentPreviewTabId ? 0 : -1"
                            :title="t(TEXT, previewTab.labelKey)"
                            @click="selectedPreviewTabId = previewTab.id"
                            @keydown="handleNavigatePreviewTabs"
                        >
                            <component :is="previewTab.icon" aria-hidden="true" :stroke-width="1.5" />
                        </SegmentButton>
                    </div>
                </div>

                <!-- Text or Table ─ A tab panel only where there are tabs. -->
                <div
                    :id="`${elementIdPrefix}-panel`"
                    :aria-labelledby="viewportIsWide ? createPreviewTabElementId(currentPreviewTabId) : undefined"
                    class="flex min-h-0 flex-1 flex-col"
                    :role="viewportIsWide ? 'tabpanel' : undefined"
                >
                    <Table
                        v-if="currentPreviewTabId === 'table'"
                        class="min-h-0 flex-1"
                        :column-definitions="tableColumnDefinitions"
                        :data-source="tableDataSource"
                        is-column-menu-hidden
                        is-column-picker-hidden
                        :label="t(TEXT, 'table.aria')"
                        scroll-area-padding-bottom="calc(var(--vertical-scroll-bottom-embedded-inset) + var(--dialog-foot-inset))"
                    />
                    <TextViewer
                        v-else
                        class="min-h-0 flex-1"
                        scroll-area-padding-bottom="calc(var(--vertical-scroll-bottom-embedded-inset) + var(--dialog-foot-inset))"
                        :text="preview?.text"
                    />
                </div>

                <!-- Actions ─ The dialog edits a reading choice, so it has its own button to keep it. Cancel and the ✕
                     leave the encoding as it was. The two are one pill that floats over the foot of the preview, as a
                     page's Discard and Save do, so the list and the preview keep the height a row of buttons would
                     take. The text and the table each end with the space that lets their last lines scroll clear of
                     it. 24px from the foot, where a page's is 48px, because a dialog has no status bar under it, and
                     20px from the side, in line with the cross of the ✕ and the last tab. On a sheet the 24px is
                     measured from the home indicator, and the text and the table end that much later. The row lets
                     presses through to the preview everywhere but on the pill. A narrow preview shows Cancel as its
                     icon alone. -->
                <div class="@container pointer-events-none absolute inset-x-0 bottom-[calc(1.5rem+var(--dialog-foot-inset))] flex justify-end pr-5">
                    <!-- '-ml-px' moves the first segment's dividing line under the pill's border. -->
                    <div :aria-label="t(TEXT, 'actions.aria')" class="pointer-events-auto h-10 overflow-hidden shadow-md" :class="PILL_CLASSES" role="group">
                        <div class="-ml-px flex h-full">
                            <PillSegment :icon="XIcon" :label="t(TEXT, 'cancel.label')" @click="handleClose" />
                            <PillSegment
                                :disabled="useIsDisabled"
                                :disabled-reason="t(TEXT, previewHasFailed ? 'preview.failed.error' : 'apply.unchanged.text')"
                                :icon="CheckIcon"
                                icon-is-leading
                                is-step-action
                                :label="t(TEXT, 'apply.label')"
                                @click="handleChoose"
                            />
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </Dialog>
</template>
