<script setup lang="ts">
// ── External Dependencies & Registrations
import { ArrowUpDownIcon } from '@lucide/vue';
import type { ColumnDef } from '@tanstack/vue-table';
import { computed, onBeforeUnmount, ref, shallowReactive, shallowRef, watch } from 'vue';
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from 'reka-ui';

// ── DPUse Framework
import { formatNumberAsDecimalNumber } from '@dpuse/dpuse-shared';

// ── Local Framework
import { constructFittedColumnWidth } from '@/components/ui/table/tableColumnWidth';
import type { DataSource } from '@/composables/useDataWindow';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import type { TableFeatureSet } from '@/components/ui/table/tableFeatures.ts';
import { TEXT } from './EncodingDialog_.json';
import { viewportIsWide } from '@/state/device';
import { localeId, t } from '@/state/locale';

// ── Static Components
import Dialog from '@/components/ui/dialog/Dialog.vue';
import OptionList from '@/components/ui/OptionList.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import Table from '@/components/ui/table/Table.vue';
import TextViewer from '@/components/ui/text/TextViewer.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The item's text as one encoding reads it, and the records that text parses into.
export interface EncodingPreview {
    columnLabels: string[]; // Empty for an item that is not a table, which then shows its text alone.
    rows: EncodingPreviewRow[]; // The records, without a header record.
    replacementCharacterCount: number | undefined; // How many characters the encoding could not read. Undefined when no text was decoded.
    text: string | undefined;
}

export type EncodingPreviewRow = Record<string, string | null>; // A record's values by column position, as the preview table holds them.

// ── Template Notes ─ The title's up and down arrows are the icon of the encoding select's entry that opens the dialog,
// and stand for stepping through the encodings.

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const GRIP_DOT_COUNT = 3; // As on the app's pane splitter.
const MINIMUM_COLUMN_WIDTH_PX = 72; // As in the preview table, so a column of short values keeps its label in view.
const CHARACTER_SEGMENTER = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const SAMPLE_CHARACTER_LIMIT = 40; // About what fits on one line of the list.
const SAMPLE_LEAD_CHARACTER_COUNT = 6; // Characters shown before the sample's first non-ASCII one, so it is seen in its word.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Shows an item's text as each encoding reads it, so the user can step through the encodings and pick the one that
// reads best. Nothing changes outside the dialog until 'Use encoding'. Mounted only while open.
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

const selectedOptionId = ref(initialOptionId);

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
    return t(TEXT, count === 1 ? 'unreadable.one.text' : 'unreadable.other.text', { count: formatNumberAsDecimalNumber(count, 0, 0, localeId.value) });
});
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

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Enter in the list also comes here, so an encoding that could not be read is never chosen.
function handleChoose(): void {
    if (previewHasFailed.value) return;
    emit('choose', selectedOptionId.value);
}

function handleClose(): void {
    emit('close');
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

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
    <!-- As wide as the screen allows, less the 24px a dialog keeps clear above and below, so its margins match all round
         and the text and the table have the most room. -->
    <Dialog :icon="ArrowUpDownIcon" is-open max-width="calc(100vw - 3rem)" sizing="full" :title="t(TEXT, 'compare.title')" @close="handleClose">
        <!-- Body ─ The encodings beside the text from 'md' up, and above it on a narrow screen, where the list takes at
             most three fifths of the height so the text is always in view. A narrow screen has no table, which leaves
             the list more room. -->
        <div class="flex min-h-0 flex-1 flex-col md:flex-row">
            <OptionList
                v-model="selectedOptionId"
                class="max-h-3/5 flex-none border-b border-separator md:max-h-none md:w-80 md:border-r md:border-b-0"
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
                 between the two parts is for screen readers, which would otherwise run them together. The head is light
                 grey, as a table's column headers are, so it reads as the start of the preview rather than one more row
                 of the list above it on a narrow screen. -->
            <section :aria-label="t(TEXT, 'preview.aria')" class="flex min-h-0 min-w-0 flex-1 flex-col">
                <p aria-live="polite" class="flex flex-none flex-wrap items-baseline gap-x-3 border-b border-separator bg-surface-muted px-4 py-2 text-sm">
                    <span class="text-emphasis">{{ selectedOptionLabel }}</span>
                    {{ ' ' }}
                    <span :class="previewHasWarning ? 'text-warning-text' : 'text-muted'">{{ previewStatusText }}</span>
                </p>
                <!-- Text over Table ─ Half the height each to start with, and the bar between them is dragged, or moved
                     with the arrow keys, to give either more room. Each keeps at least a fifth of the height. An item
                     that is not a table shows its text alone, with no bar, and so does a narrow screen, where a table
                     would get a few narrow columns. A wrong encoding shows in the text itself, so the text alone is
                     enough to choose. The panels have an id and an order because the table's comes and goes, and Reka
                     UI needs both to place it. -->
                <SplitterGroup class="min-h-0 flex-1" direction="vertical">
                    <SplitterPanel id="text" class="flex min-h-0 flex-col" :default-size="50" :min-size="20" :order="1">
                        <TextViewer class="min-h-0 flex-1" :text="preview?.text" />
                    </SplitterPanel>
                    <template v-if="viewportIsWide && tableColumnDefinitions.length > 0">
                        <!-- Bar ─ Looks as the app's own pane splitter does, turned on its side: a thin bar that darkens on
                             hover and drag, with three grip dots. It shows keyboard focus by filling with the focus
                             ring's colour, not by a ring, because it is only a few pixels tall. 'outline-hidden' keeps
                             an outline in forced-colors mode, where the fill is not drawn. -->
                        <SplitterResizeHandle
                            :aria-label="t(TEXT, 'splitter.aria')"
                            class="group relative h-(--pane-splitter-width) flex-none border-y border-boundary transition-colors hover:bg-separator focus-visible:bg-focus-ring focus-visible:outline-hidden data-[state=drag]:bg-separator"
                        >
                            <div aria-hidden="true" class="pointer-events-none absolute top-1/2 left-1/2 flex -translate-1/2 gap-0.75">
                                <span
                                    v-for="dot in GRIP_DOT_COUNT"
                                    :key="dot"
                                    class="size-0.75 rounded-full bg-boundary-hover transition-colors group-hover:bg-subtle group-focus-visible:bg-surface group-data-[state=drag]:bg-subtle"
                                />
                            </div>
                        </SplitterResizeHandle>
                        <SplitterPanel id="table" class="flex min-h-0 flex-col" :default-size="50" :min-size="20" :order="2">
                            <Table
                                class="min-h-0 flex-1"
                                :column-definitions="tableColumnDefinitions"
                                :data-source="tableDataSource"
                                is-column-menu-hidden
                                is-column-picker-hidden
                                :label="t(TEXT, 'table.aria')"
                                scroll-area-padding-bottom="var(--vertical-scroll-bottom-embedded-inset)"
                            />
                        </SplitterPanel>
                    </template>
                </SplitterGroup>
            </section>
        </div>

        <!-- Actions ─ The dialog edits a reading choice, so it has its own button to keep it. The ✕ and Cancel leave the
             encoding as it was. -->
        <div class="flex flex-none justify-end gap-x-2 border-t border-separator p-4">
            <RectangleButton variant="outline" @click="handleClose">{{ t(TEXT, 'cancel.label') }}</RectangleButton>
            <RectangleButton :disabled="previewHasFailed" variant="primary" @click="handleChoose">{{ t(TEXT, 'use.label') }}</RectangleButton>
        </div>
    </Dialog>
</template>
