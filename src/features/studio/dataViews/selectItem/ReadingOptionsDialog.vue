<script setup lang="ts">
// ── External Dependencies & Registrations
import { ArrowLeftRightIcon, CheckIcon, LanguagesIcon, RefreshCwIcon, SlidersHorizontalIcon, XIcon } from '@lucide/vue';
import { computed, ref, useId } from 'vue';

// ── DPUse Framework
import type { DelimitedTextSettingId } from '@dpuse/dpuse-shared';

// ── Local Framework
import { PILL_CLASSES } from '@/components/ui/action/action';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { t } from '@/state/locale';
import { TEXT } from './ReadingOptionsDialog_.json';
import { AUTO_OPTION_ID, DEFAULT_OPTION_ID, NONE_OPTION_ID, OTHER_OPTION_ID } from './_readOptionIds';

// ── Static Components
import Checkbox from '@/components/ui/action/Checkbox.vue';
import ChipsInput from '@/components/ui/text/ChipsInput.vue';
import Dialog from '@/components/ui/dialog/Dialog.vue';
import IconButton from '@/components/ui/action/IconButton.vue';
import PillSegment from '@/components/ui/action/PillSegment.vue';
import SelectInput from '@/components/ui/SelectInput.vue';
import TextInput from '@/components/ui/text/TextInput.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One select: its options and the one in use as the dialog opens.
export interface ReadingOptionsChoice {
    optionId: string;
    options: SelectOption[];
}

// What the user changed in the dialog. A setting left as it was has no entry, so applying it changes nothing.
export interface ReadingOptionsChanges {
    commentLines?: { optionId: string; otherText: string }; // 'otherText' is the comment character typed for 'Other…', and empty for any other option.
    dataFormatOptionId?: string;
    encodingOptionId?: string;
    escape?: { optionId: string; otherText: string }; // 'otherText' is the escape character typed for 'Other…', and empty for any other option.
    hasRelaxedQuotes?: boolean;
    headersOptionId?: string;
    maxRecordLength?: number; // 0 for no limit.
    parserId?: string;
    recordLimit?: number; // 0 for every record.
    shouldSkipEmptyLines?: boolean;
    shouldSkipEmptyRecords?: boolean;
    skippedLineCount?: number;
    storeConnectorId?: string;
    trimSpacesOptionId?: string;
    unevenRecordsOptionId?: string;
    quote?: { optionId: string; otherText: string }; // 'otherText' is the quote character typed for 'Other…', and empty for any other option.
    recordDelimiter?: { optionId: string; otherText: string }; // 'otherText' is the delimiter typed for 'Other…', and empty for any other option.
    valueDelimiter?: { optionId: string; otherTexts: string[] }; // 'otherTexts' holds the delimiters typed for 'Other…', and is empty for any other option.
}

// A setting the item's source decides, shown read only.
export interface ReadingOptionsFixedSetting {
    label: string;
    value: string;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Layout ─ A dialog wide enough puts each setting's label beside its control, in a column 9rem wide, so the labels
// read as a list down the left and the dialog is about half as high. A narrower one keeps the label above. The label is
// the field's first child, and beside its control it takes the control's own text size.
const FIELD_ROW_CLASSES =
    '@xl:grid @xl:grid-cols-[9rem_minmax(0,1fr)] @xl:items-center @xl:gap-x-3 @xl:*:first:mb-0 @xl:*:first:text-sm @xl:*:first:font-normal @xl:*:first:text-content';
// A field for 'Other…' is named by the label of the select it follows once that label is beside the row, so its own
// label is left to screen readers there.
const OTHER_FIELD_CLASSES = 'min-w-44 flex-[1.2] @xl:*:first:sr-only';
const GROUP_CLASSES = 'flex min-w-0 flex-col gap-y-3 not-first:border-t not-first:border-separator not-first:pt-4';
const GROUP_LABEL_CLASSES = 'text-sm font-medium text-emphasis';
// A checkbox is centred under the icons of the selects in its group, and its text starts where their values do, so the
// group has one column of marks and one of text. An icon starts 10px into its select and is 18px or 20px wide, so the
// 14px box starts 12px in. Beside the labels' column it starts that far past the column.
const CHECKBOX_START_CLASSES = 'ml-3 @xl:ml-42';
const CHECKBOX_LABEL_CLASSES = 'flex items-start gap-x-2.75 text-sm text-content';
// A count needs a short field, so a number field is 6rem wide, plus the labels' column where the label is beside it.
// Its label does not wrap in the narrow field's width.
const NUMBER_FIELD_CLASSES = 'w-24 flex-none *:first:whitespace-nowrap @xl:w-63';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Every choice of how an item is read, in one place, so the user can set several and read the item once. Nothing
// changes outside the dialog until Apply. A setting the item does not have is left out by its caller. Mounted only
// while open.
const {
    canUseMultipleValueDelimiters,
    canUseSetting,
    commentLines,
    dataFormat,
    encoding,
    escape,
    fixedSettings = [],
    formatOtherValueDelimiter,
    hasRelaxedQuotes,
    headers,
    maxRecordLength,
    maxValueDelimiterByteLength,
    otherCommentText,
    otherEscapeText,
    otherQuoteText,
    otherRecordDelimiterText,
    otherValueDelimiterTexts,
    parser,
    quote,
    recordDelimiter,
    recordLimit,
    shouldSkipEmptyLines,
    shouldSkipEmptyRecords,
    skippedLineCount,
    store,
    trimSpaces,
    unevenRecords,
    validateOtherCharacter,
    validateOtherValueDelimiters,
    valueDelimiter
} = defineProps<{
    canUseMultipleValueDelimiters: (parserId: string | undefined) => boolean; // Whether the parser splits values with several delimiters at once.
    canUseSetting: (settingId: DelimitedTextSettingId, parserId: string | undefined) => boolean; // Whether the parser takes the setting. One it does not take stays in place, disabled.
    commentLines?: ReadingOptionsChoice | undefined; // The character that starts a comment line. With it come the lines to skip and the two settings that skip empty lines and records.
    dataFormat?: ReadingOptionsChoice | undefined;
    encoding?: ReadingOptionsChoice | undefined;
    escape?: ReadingOptionsChoice | undefined;
    fixedSettings?: ReadingOptionsFixedSetting[];
    formatOtherValueDelimiter: (text: string) => string; // What a typed delimiter's chip shows, such as a name for a space, which cannot be seen.
    hasRelaxedQuotes: boolean; // Whether a quote inside a value that is not quoted is read as part of the value.
    headers?: ReadingOptionsChoice | undefined;
    maxRecordLength: number; // The most characters a record may have before reading stops. 0 for no limit.
    maxValueDelimiterByteLength: (parserId: string | undefined) => number | undefined; // The longest value delimiter the parser reads, in bytes. Undefined for no limit.
    otherCommentText: string; // The comment character the user last typed for 'Other…'.
    otherEscapeText: string; // The escape character the user last typed for 'Other…'.
    otherQuoteText: string; // The quote character the user last typed for 'Other…'.
    otherRecordDelimiterText: string; // The record delimiter the user last typed for 'Other…'.
    otherValueDelimiterTexts: string[]; // The delimiters the user last typed for 'Other…'.
    parser?: ReadingOptionsChoice | undefined;
    previewAgainIsShown?: boolean; // The item's source cannot say whether the item changed, so the user can ask for it to be read again.
    quote?: ReadingOptionsChoice | undefined; // The quote character. With it come the escape character and the relaxed quotes setting.
    recordDelimiter?: ReadingOptionsChoice | undefined;
    recordLimit: number; // The records read before reading stops. 0 for every record.
    shouldSkipEmptyLines: boolean; // Whether a line with nothing on it is left out.
    shouldSkipEmptyRecords: boolean; // Whether a record whose values are all empty is left out.
    skippedLineCount: number; // The lines left out at the start of the item, before its headers or data.
    store?: ReadingOptionsChoice | undefined;
    trimSpaces?: ReadingOptionsChoice | undefined; // Which spaces around a value are left out. With it come the two limits.
    unevenRecords?: ReadingOptionsChoice | undefined; // Whether a record with fewer or more values than the first is kept or left out.
    validateOtherCharacter: (text: string, parserId: string | undefined) => string | undefined; // Why the parser cannot read with a typed quote, escape or comment character, if it cannot.
    validateOtherValueDelimiters: (texts: string[], parserId: string | undefined) => string | undefined; // Why the parser cannot read with the typed delimiters, if it cannot.
    valueDelimiter?: ReadingOptionsChoice | undefined;
}>();
// Each icon slot draws the icon of one option of its select: the one in use for the closed select, and each option's
// own in the open list. The caller fills them, because it knows what the option ids stand for. The encoding has one
// icon, whatever is chosen, so the dialog draws that itself.
// The encoding comparison is the caller's too, because it reads the item in each encoding. It opens over this dialog
// on the encoding chosen here, and hands back the one chosen in it.
defineSlots<{
    'comment-lines-icon'?(properties: { optionId: string; otherText: string }): unknown; // 'otherText' is what is typed for 'Other…' in the dialog, which the caller has not been told yet.
    'data-format-icon'?(properties: { optionId: string }): unknown;
    'encoding-comparison'?(properties: { choose: (optionId: string) => void; close: () => void; optionId: string }): unknown;
    'escape-icon'?(properties: { optionId: string; otherText: string }): unknown; // 'otherText' is what is typed for 'Other…' in the dialog, which the caller has not been told yet.
    'headers-icon'?(properties: { optionId: string }): unknown;
    'parser-icon'?(properties: { optionId: string }): unknown;
    'quote-icon'?(properties: { optionId: string; otherText: string }): unknown;
    'record-delimiter-icon'?(properties: { optionId: string }): unknown;
    'store-icon'?(properties: { optionId: string }): unknown;
    'trim-spaces-icon'?(properties: { optionId: string }): unknown;
    'uneven-records-icon'?(properties: { optionId: string }): unknown;
    'value-delimiter-icon'?(properties: { isClosedSelect: boolean; optionId: string }): unknown; // The closed select's icon is drawn boxed, as the toolbar's is.
}>();
const emit = defineEmits<{ apply: [changes: ReadingOptionsChanges]; close: []; previewAgain: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const elementIdPrefix = useId(); // Each group is named by its label, by id, which must be unique on the page.
const encodingComparisonIsOpen = ref(false);

// ── Drafts ─ Each select's value in the dialog, starting from the one in use.
const draftDataFormatOptionId = ref(dataFormat?.optionId ?? '');
const draftEncodingOptionId = ref(encoding?.optionId ?? '');
const draftValueDelimiterOptionId = ref(valueDelimiter?.optionId ?? '');
const draftRecordDelimiterOptionId = ref(recordDelimiter?.optionId ?? '');
const draftOtherRecordDelimiterText = ref(otherRecordDelimiterText);
const draftQuoteOptionId = ref(quote?.optionId ?? '');
const draftOtherQuoteText = ref(otherQuoteText);
const draftEscapeOptionId = ref(escape?.optionId ?? '');
const draftOtherEscapeText = ref(otherEscapeText);
const draftHasRelaxedQuotes = ref(hasRelaxedQuotes);
const draftSkippedLineCountText = ref(String(skippedLineCount)); // Text, because a number field's value is text and may be empty.
const draftCommentOptionId = ref(commentLines?.optionId ?? '');
const draftOtherCommentText = ref(otherCommentText);
const draftHeadersOptionId = ref(headers?.optionId ?? '');
const draftUnevenRecordsOptionId = ref(unevenRecords?.optionId ?? '');
const draftShouldSkipEmptyLines = ref(shouldSkipEmptyLines);
const draftShouldSkipEmptyRecords = ref(shouldSkipEmptyRecords);
const draftTrimSpacesOptionId = ref(trimSpaces?.optionId ?? '');
const draftRecordLimitText = ref(recordLimit === 0 ? '' : String(recordLimit)); // Empty for every record, so the placeholder says so.
const draftMaxRecordLengthText = ref(maxRecordLength === 0 ? '' : String(maxRecordLength)); // Empty for no limit, so the placeholder says so.
const draftParserId = ref(parser?.optionId ?? '');
const draftStoreConnectorId = ref(store?.optionId ?? '');

// ── Typed Value Delimiters ─ For 'Other…'. A parser that reads with one delimiter has a plain text field, which holds
// it as the text being typed. A parser that reads with several has a field of chips, and the text being typed there
// counts as one more delimiter, so Apply takes it without Enter being pressed first.
const hasChipsAtStart = canUseMultipleValueDelimiters(parser?.optionId) || otherValueDelimiterTexts.length > 1;
const draftOtherValueDelimiterChips = ref(hasChipsAtStart ? [...otherValueDelimiterTexts] : []);
const draftOtherValueDelimiterText = ref(hasChipsAtStart ? '' : (otherValueDelimiterTexts[0] ?? ''));

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// A new format decides which parsers, delimiters and headers apply, and none of them is known until the item is read
// as that format. So the settings that depend on the format are disabled, and keep their place, until it is applied.
const dataFormatIsChanged = computed(() => dataFormat != null && draftDataFormatOptionId.value !== dataFormat.optionId);
const parserIsChanged = computed(() => parser != null && draftParserId.value !== parser.optionId);

const otherValueDelimiterIsChosen = computed(() => valueDelimiter != null && draftValueDelimiterOptionId.value === OTHER_OPTION_ID);
const draftParserOptionId = computed(() => (draftParserId.value === '' ? undefined : draftParserId.value));
// The chips stay once there are any, even under a parser that reads with one delimiter, so the user can remove the
// ones it cannot read.
const otherValueDelimiterChipsAreShown = computed(() => canUseMultipleValueDelimiters(draftParserOptionId.value) || draftOtherValueDelimiterChips.value.length > 0);
const draftOtherValueDelimiterTexts = computed(() => {
    const text = draftOtherValueDelimiterText.value;
    const chips = draftOtherValueDelimiterChips.value;
    return text === '' || chips.includes(text) ? chips : [...chips, text];
});
// The plain field's placeholder says what the parser reads before the user types: one character when its longest
// delimiter is one byte, and any number otherwise. The chips field's says how a delimiter is added.
const otherValueDelimiterPlaceholder = computed(() =>
    t(TEXT, maxValueDelimiterByteLength(draftParserOptionId.value) === 1 ? 'valueDelimiter.otherText.oneCharacter.placeholder' : 'valueDelimiter.otherText.anyLength.placeholder')
);
const otherValueDelimiterError = computed(() => {
    if (!otherValueDelimiterIsChosen.value || dataFormatIsChanged.value) return;
    return validateOtherValueDelimiters(draftOtherValueDelimiterTexts.value, draftParserOptionId.value);
});

// 'Other…' with nothing typed leaves the delimiter as it was, as the toolbar's field does.
const valueDelimiterIsChanged = computed(() => {
    if (valueDelimiter == null || dataFormatIsChanged.value) return false;
    if (draftValueDelimiterOptionId.value !== OTHER_OPTION_ID) return draftValueDelimiterOptionId.value !== valueDelimiter.optionId;
    const texts = draftOtherValueDelimiterTexts.value;
    if (texts.length === 0) return false;
    if (valueDelimiter.optionId !== OTHER_OPTION_ID) return true;
    return texts.length !== otherValueDelimiterTexts.length || texts.some((text, index) => text !== otherValueDelimiterTexts[index]);
});

// 'Other…' with nothing typed leaves the record delimiter as it was, as it does for the value delimiter.
const otherRecordDelimiterIsChosen = computed(() => recordDelimiter != null && draftRecordDelimiterOptionId.value === OTHER_OPTION_ID);
const recordDelimiterIsDisabled = computed(() => isSettingDisabled('recordDelimiter'));
const recordDelimiterIsChanged = computed(() => {
    if (recordDelimiter == null || recordDelimiterIsDisabled.value) return false;
    if (draftRecordDelimiterOptionId.value !== OTHER_OPTION_ID) return draftRecordDelimiterOptionId.value !== recordDelimiter.optionId;
    if (draftOtherRecordDelimiterText.value === '') return false;
    return recordDelimiter.optionId !== OTHER_OPTION_ID || draftOtherRecordDelimiterText.value !== otherRecordDelimiterText;
});

// A parser that reads no quoted values takes none of the quote settings, and reading with no quote character leaves
// nothing to escape or relax. A setting that does not apply stays in place, disabled, and changes nothing.
const quoteIsDisabled = computed(() => isSettingDisabled('quotes'));
const escapeIsDisabled = computed(() => quoteIsDisabled.value || draftQuoteOptionId.value === NONE_OPTION_ID);
const relaxedQuotesAreDisabled = computed(() => escapeIsDisabled.value || isSettingDisabled('relaxedQuotes'));
const quoteIsChanged = computed(() => quote != null && !quoteIsDisabled.value && isTypedChoiceChanged(quote, draftQuoteOptionId.value, draftOtherQuoteText.value, otherQuoteText));
const escapeIsChanged = computed(
    () => escape != null && !escapeIsDisabled.value && isTypedChoiceChanged(escape, draftEscapeOptionId.value, draftOtherEscapeText.value, otherEscapeText)
);
// A character typed for 'Other…' that the chosen parser cannot read with is not applied. Nothing is checked while the
// field is disabled or empty, because its setting is then left as it was.
const otherQuoteError = computed(() => (draftQuoteOptionId.value === OTHER_OPTION_ID && !quoteIsDisabled.value ? validateOtherCharacterText(draftOtherQuoteText.value) : undefined));
const otherEscapeError = computed(() =>
    draftEscapeOptionId.value === OTHER_OPTION_ID && !escapeIsDisabled.value ? validateOtherCharacterText(draftOtherEscapeText.value) : undefined
);
const otherCommentError = computed(() =>
    draftCommentOptionId.value === OTHER_OPTION_ID && !isSettingDisabled('commentCharacter') ? validateOtherCharacterText(draftOtherCommentText.value) : undefined
);
const relaxedQuotesAreChanged = computed(() => quote != null && !relaxedQuotesAreDisabled.value && draftHasRelaxedQuotes.value !== hasRelaxedQuotes);

const draftSkippedLineCount = computed(() => parseCount(draftSkippedLineCountText.value));
const draftRecordLimit = computed(() => parseCount(draftRecordLimitText.value));
const draftMaxRecordLength = computed(() => parseCount(draftMaxRecordLengthText.value));
const commentLinesAreChanged = computed(
    () =>
        commentLines != null && !isSettingDisabled('commentCharacter') && isTypedChoiceChanged(commentLines, draftCommentOptionId.value, draftOtherCommentText.value, otherCommentText)
);

const changes = computed((): ReadingOptionsChanges => {
    const draftChanges: ReadingOptionsChanges = {};
    if (encoding != null && draftEncodingOptionId.value !== encoding.optionId) draftChanges.encodingOptionId = draftEncodingOptionId.value;
    if (store != null && draftStoreConnectorId.value !== store.optionId) draftChanges.storeConnectorId = draftStoreConnectorId.value;
    if (dataFormatIsChanged.value) return { ...draftChanges, dataFormatOptionId: draftDataFormatOptionId.value };
    if (valueDelimiterIsChanged.value) {
        const optionId = draftValueDelimiterOptionId.value;
        draftChanges.valueDelimiter = { optionId, otherTexts: optionId === OTHER_OPTION_ID ? draftOtherValueDelimiterTexts.value : [] };
    }
    if (recordDelimiterIsChanged.value) {
        const optionId = draftRecordDelimiterOptionId.value;
        draftChanges.recordDelimiter = { optionId, otherText: optionId === OTHER_OPTION_ID ? draftOtherRecordDelimiterText.value : '' };
    }
    if (quoteIsChanged.value) {
        const optionId = draftQuoteOptionId.value;
        draftChanges.quote = { optionId, otherText: optionId === OTHER_OPTION_ID ? draftOtherQuoteText.value : '' };
    }
    if (escapeIsChanged.value) {
        const optionId = draftEscapeOptionId.value;
        draftChanges.escape = { optionId, otherText: optionId === OTHER_OPTION_ID ? draftOtherEscapeText.value : '' };
    }
    if (relaxedQuotesAreChanged.value) draftChanges.hasRelaxedQuotes = draftHasRelaxedQuotes.value;
    if (commentLines != null && !isSettingDisabled('skippedLines') && draftSkippedLineCount.value !== skippedLineCount) {
        draftChanges.skippedLineCount = draftSkippedLineCount.value;
    }
    if (commentLinesAreChanged.value) {
        const optionId = draftCommentOptionId.value;
        draftChanges.commentLines = { optionId, otherText: optionId === OTHER_OPTION_ID ? draftOtherCommentText.value : '' };
    }
    if (unevenRecords != null && !isSettingDisabled('unevenRecords') && draftUnevenRecordsOptionId.value !== unevenRecords.optionId) {
        draftChanges.unevenRecordsOptionId = draftUnevenRecordsOptionId.value;
    }
    if (commentLines != null && !isSettingDisabled('emptyLines')) {
        if (draftShouldSkipEmptyLines.value !== shouldSkipEmptyLines) draftChanges.shouldSkipEmptyLines = draftShouldSkipEmptyLines.value;
        if (draftShouldSkipEmptyRecords.value !== shouldSkipEmptyRecords) draftChanges.shouldSkipEmptyRecords = draftShouldSkipEmptyRecords.value;
    }
    if (trimSpaces != null) {
        if (!isSettingDisabled('trimSpaces') && draftTrimSpacesOptionId.value !== trimSpaces.optionId) draftChanges.trimSpacesOptionId = draftTrimSpacesOptionId.value;
        if (!isSettingDisabled('recordLimit') && draftRecordLimit.value !== recordLimit) draftChanges.recordLimit = draftRecordLimit.value;
        if (!isSettingDisabled('recordLength') && draftMaxRecordLength.value !== maxRecordLength) draftChanges.maxRecordLength = draftMaxRecordLength.value;
    }
    if (headers != null && draftHeadersOptionId.value !== headers.optionId) draftChanges.headersOptionId = draftHeadersOptionId.value;
    if (parserIsChanged.value) draftChanges.parserId = draftParserId.value;
    return draftChanges;
});
// Applying nothing would change nothing, and a delimiter or character the parser cannot read with is not read.
const applyIsDisabled = computed(
    () =>
        Object.keys(changes.value).length === 0 ||
        otherValueDelimiterError.value != null ||
        otherQuoteError.value != null ||
        otherEscapeError.value != null ||
        otherCommentError.value != null
);

const sourceGroupIsShown = computed(() => dataFormat != null || encoding != null || parser != null || fixedSettings.length > 0);

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleApply(): void {
    if (applyIsDisabled.value) return;
    emit('apply', changes.value);
}

function handleCompareEncodings(): void {
    encodingComparisonIsOpen.value = true;
}

// The encoding chosen in the comparison becomes this dialog's choice, and is applied with the others.
function handleChooseComparedEncoding(optionId: string): void {
    encodingComparisonIsOpen.value = false;
    draftEncodingOptionId.value = optionId;
}

function handleCloseEncodingComparison(): void {
    encodingComparisonIsOpen.value = false;
}

function handlePreviewAgain(): void {
    emit('previewAgain');
}

function handleClose(): void {
    emit('close');
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Whether a setting cannot be changed: the chosen parser does not take it, or a new format has yet to be applied.
function isSettingDisabled(settingId: DelimitedTextSettingId): boolean {
    return dataFormatIsChanged.value || !canUseSetting(settingId, draftParserOptionId.value);
}

function validateOtherCharacterText(text: string): string | undefined {
    return text === '' ? undefined : validateOtherCharacter(text, draftParserOptionId.value);
}

// The whole number typed in a number field. An empty, unfinished or negative one counts as 0.
function parseCount(text: string): number {
    const count = Math.trunc(Number(text));
    return Number.isNaN(count) || count < 0 ? 0 : count;
}

// Whether a select with an 'Other…' field differs from the choice in use. 'Other…' with nothing typed leaves the
// choice as it was, as it does for the delimiters.
function isTypedChoiceChanged(choice: ReadingOptionsChoice, draftOptionId: string, draftOtherText: string, otherText: string): boolean {
    if (draftOptionId !== OTHER_OPTION_ID) return draftOptionId !== choice.optionId;
    if (draftOtherText === '') return false;
    return choice.optionId !== OTHER_OPTION_ID || draftOtherText !== otherText;
}
</script>

<template>
    <Dialog :icon="SlidersHorizontalIcon" is-centred is-open max-width="38rem" sizing="reserved" :title="t(TEXT, 'title')" @close="handleClose">
        <form class="relative flex min-h-0 flex-1 flex-col" @submit.prevent="handleApply">
            <!-- Groups ─ Each has a heading, and a line above it after the first, so a long list of settings reads as a few
                 short ones. The groups follow the toolbar's order: the format first, because it decides which of the
                 others apply. -->
            <div class="flex min-h-0 flex-1 flex-col gap-y-5 overflow-y-auto overscroll-y-none p-4 pb-[calc(var(--vertical-scroll-bottom-embedded-inset)+var(--dialog-foot-inset))]">
                <!-- Source ─ What the item is and what reads it. -->
                <div v-if="sourceGroupIsShown" :aria-labelledby="`${elementIdPrefix}-source`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-source`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'source.label') }}</p>
                    <!-- Fixed Settings ─ In place of the selects, for an item whose source says how it is read. -->
                    <dl v-if="fixedSettings.length > 0" class="flex flex-col gap-y-3">
                        <div v-for="fixedSetting in fixedSettings" :key="fixedSetting.label" :class="FIELD_ROW_CLASSES">
                            <dt class="mb-1 text-xs font-medium text-muted">{{ fixedSetting.label }}</dt>
                            <dd class="text-sm text-content">{{ fixedSetting.value }}</dd>
                        </div>
                    </dl>
                    <div v-if="dataFormat">
                        <SelectInput
                            v-model="draftDataFormatOptionId"
                            :class="FIELD_ROW_CLASSES"
                            :is-default="draftDataFormatOptionId === AUTO_OPTION_ID"
                            :label="t(TEXT, 'format.label')"
                            :options="dataFormat.options"
                            :tone="draftDataFormatOptionId === AUTO_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['data-format-icon']" #icon><slot name="data-format-icon" :option-id="draftDataFormatOptionId" /></template>
                            <template #option-icon="{ option }"><slot name="data-format-icon" :option-id="option.id" /></template>
                        </SelectInput>
                        <!-- Says why the settings under it are disabled. Always in the page, so a screen reader reads
                             it out when it gains its text. It starts where the select does, past the label's column. -->
                        <p aria-live="polite" class="text-xs text-muted @xl:ml-39" :class="{ 'mt-1': dataFormatIsChanged }">
                            {{ dataFormatIsChanged ? t(TEXT, 'format.changed.text') : '' }}
                        </p>
                    </div>
                    <!-- Compare Encodings ─ Beside its select as an icon alone, as in the toolbar, so the two share a row
                         at any width. Its tooltip names it. -->
                    <div v-if="encoding" class="flex items-end gap-x-1">
                        <SelectInput
                            v-model="draftEncodingOptionId"
                            class="min-w-0 flex-1"
                            :class="FIELD_ROW_CLASSES"
                            :is-default="draftEncodingOptionId === AUTO_OPTION_ID"
                            :label="t(TEXT, 'encoding.label')"
                            :options="encoding.options"
                            :tone="draftEncodingOptionId === AUTO_OPTION_ID ? undefined : 'info'"
                        >
                            <template #icon><LanguagesIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" /></template>
                        </SelectInput>
                        <IconButton
                            v-if="$slots['encoding-comparison']"
                            :accessible-label="t(TEXT, 'encoding.compare.label')"
                            class="flex-none"
                            size="sm"
                            :title="t(TEXT, 'encoding.compare.label')"
                            @click="handleCompareEncodings"
                        >
                            <ArrowLeftRightIcon aria-hidden="true" :stroke-width="1.5" />
                        </IconButton>
                    </div>
                    <!-- Parser ─ Before the value delimiter, because the parser decides which delimiters can be typed. -->
                    <SelectInput
                        v-if="parser"
                        v-model="draftParserId"
                        :class="FIELD_ROW_CLASSES"
                        :disabled="dataFormatIsChanged"
                        :label="t(TEXT, 'parser.label')"
                        :options="parser.options"
                    >
                        <template v-if="$slots['parser-icon']" #icon><slot name="parser-icon" :option-id="draftParserId" /></template>
                        <template #option-icon="{ option }"><slot name="parser-icon" :option-id="option.id" /></template>
                    </SelectInput>
                </div>

                <!-- Delimiters ─ How the item is split into records and values. -->
                <div v-if="valueDelimiter || recordDelimiter || quote" :aria-labelledby="`${elementIdPrefix}-delimiters`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-delimiters`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'delimiters.label') }}</p>
                    <!-- Value Delimiter ─ The field for 'Other…' sits beside its select, and under it where the dialog is
                         too narrow for both. It is always there, disabled until 'Other…' is chosen, so the select
                         keeps its width and the row does not move. It takes a little more of the row, so its
                         placeholder fits. The two align at the top, so an error under the field does not move the
                         select. With its label beside it, the select takes more of the row to make up for the label's
                         column. -->
                    <div v-if="valueDelimiter" class="flex flex-wrap items-start gap-2">
                        <SelectInput
                            v-model="draftValueDelimiterOptionId"
                            class="min-w-40 flex-1 @xl:flex-[2.4]"
                            :class="FIELD_ROW_CLASSES"
                            :disabled="dataFormatIsChanged"
                            :is-default="draftValueDelimiterOptionId === AUTO_OPTION_ID"
                            :label="t(TEXT, 'valueDelimiter.label')"
                            :options="valueDelimiter.options"
                            :tone="draftValueDelimiterOptionId === AUTO_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['value-delimiter-icon']" #icon
                                ><slot :is-closed-select="true" name="value-delimiter-icon" :option-id="draftValueDelimiterOptionId"
                            /></template>
                            <template #option-icon="{ option }"><slot :is-closed-select="false" name="value-delimiter-icon" :option-id="option.id" /></template>
                        </SelectInput>
                        <ChipsInput
                            v-if="otherValueDelimiterChipsAreShown"
                            v-model="draftOtherValueDelimiterChips"
                            v-model:pending-text="draftOtherValueDelimiterText"
                            :aria-invalid="otherValueDelimiterError ? 'true' : undefined"
                            :class="OTHER_FIELD_CLASSES"
                            :disabled="!otherValueDelimiterIsChosen || dataFormatIsChanged"
                            :errors="otherValueDelimiterError ? [otherValueDelimiterError] : []"
                            :format-chip="formatOtherValueDelimiter"
                            :label="t(TEXT, 'valueDelimiter.otherTexts.label')"
                            :placeholder="t(TEXT, 'valueDelimiter.otherTexts.placeholder')"
                        />
                        <TextInput
                            v-else
                            v-model="draftOtherValueDelimiterText"
                            :aria-invalid="otherValueDelimiterError ? 'true' : undefined"
                            :class="OTHER_FIELD_CLASSES"
                            :disabled="!otherValueDelimiterIsChosen || dataFormatIsChanged"
                            :errors="otherValueDelimiterError ? [otherValueDelimiterError] : []"
                            :label="t(TEXT, 'valueDelimiter.otherText.label')"
                            :placeholder="otherValueDelimiterPlaceholder"
                        />
                    </div>
                    <!-- Record Delimiter ─ Laid out as the value delimiter's row is, and before the headers, because the
                         item is split into records and values before its first record can be judged as headers. It is
                         disabled for a parser that finds the line endings itself, and keeps its place. -->
                    <div v-if="recordDelimiter" class="flex flex-wrap items-start gap-2">
                        <SelectInput
                            v-model="draftRecordDelimiterOptionId"
                            class="min-w-40 flex-1 @xl:flex-[2.4]"
                            :class="FIELD_ROW_CLASSES"
                            :disabled="recordDelimiterIsDisabled"
                            has-closed-label
                            :is-default="draftRecordDelimiterOptionId === AUTO_OPTION_ID"
                            :label="t(TEXT, 'recordDelimiter.label')"
                            :options="recordDelimiter.options"
                            :tone="draftRecordDelimiterOptionId === AUTO_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['record-delimiter-icon']" #icon><slot name="record-delimiter-icon" :option-id="draftRecordDelimiterOptionId" /></template>
                            <template #option-icon="{ option }"><slot name="record-delimiter-icon" :option-id="option.id" /></template>
                        </SelectInput>
                        <TextInput
                            v-model="draftOtherRecordDelimiterText"
                            :class="OTHER_FIELD_CLASSES"
                            :disabled="!otherRecordDelimiterIsChosen || recordDelimiterIsDisabled"
                            :label="t(TEXT, 'recordDelimiter.otherText.label')"
                            :placeholder="t(TEXT, 'recordDelimiter.otherText.placeholder')"
                        />
                    </div>
                    <!-- Quote Character ─ Laid out as the delimiters' rows are. It is disabled for a parser that reads no
                         quoted values, and keeps its place. -->
                    <div v-if="quote" class="flex flex-wrap items-start gap-2">
                        <SelectInput
                            v-model="draftQuoteOptionId"
                            class="min-w-40 flex-1 @xl:flex-[2.4]"
                            :class="FIELD_ROW_CLASSES"
                            :disabled="quoteIsDisabled"
                            has-closed-label
                            :is-default="draftQuoteOptionId === DEFAULT_OPTION_ID"
                            :label="t(TEXT, 'quote.label')"
                            :options="quote.options"
                            :tone="draftQuoteOptionId === DEFAULT_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['quote-icon']" #icon><slot name="quote-icon" :option-id="draftQuoteOptionId" :other-text="draftOtherQuoteText" /></template>
                            <template #option-icon="{ option }"><slot name="quote-icon" :option-id="option.id" :other-text="draftOtherQuoteText" /></template>
                        </SelectInput>
                        <TextInput
                            v-model="draftOtherQuoteText"
                            :aria-invalid="otherQuoteError ? 'true' : undefined"
                            :class="OTHER_FIELD_CLASSES"
                            :errors="otherQuoteError ? [otherQuoteError] : []"
                            :disabled="draftQuoteOptionId !== OTHER_OPTION_ID || quoteIsDisabled"
                            :label="t(TEXT, 'quote.otherText.label')"
                            :placeholder="t(TEXT, 'quote.otherText.placeholder')"
                        />
                    </div>
                    <!-- Escape Character ─ Disabled with no quote character, because only a quoted value has anything
                         to escape. -->
                    <div v-if="escape" class="flex flex-wrap items-start gap-2">
                        <SelectInput
                            v-model="draftEscapeOptionId"
                            class="min-w-40 flex-1 @xl:flex-[2.4]"
                            :class="FIELD_ROW_CLASSES"
                            :disabled="escapeIsDisabled"
                            has-closed-label
                            :is-default="draftEscapeOptionId === DEFAULT_OPTION_ID"
                            :label="t(TEXT, 'escape.label')"
                            :options="escape.options"
                            :tone="draftEscapeOptionId === DEFAULT_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['escape-icon']" #icon><slot name="escape-icon" :option-id="draftEscapeOptionId" :other-text="draftOtherEscapeText" /></template>
                            <template #option-icon="{ option }"><slot name="escape-icon" :option-id="option.id" :other-text="draftOtherEscapeText" /></template>
                        </SelectInput>
                        <TextInput
                            v-model="draftOtherEscapeText"
                            :aria-invalid="otherEscapeError ? 'true' : undefined"
                            :class="OTHER_FIELD_CLASSES"
                            :errors="otherEscapeError ? [otherEscapeError] : []"
                            :disabled="draftEscapeOptionId !== OTHER_OPTION_ID || escapeIsDisabled"
                            :label="t(TEXT, 'escape.otherText.label')"
                            :placeholder="t(TEXT, 'escape.otherText.placeholder')"
                        />
                    </div>
                    <!-- Relaxed Quotes ─ Only its text dims when disabled, because the checkbox dims itself. -->
                    <label v-if="quote" :class="[CHECKBOX_LABEL_CLASSES, CHECKBOX_START_CLASSES]">
                        <Checkbox v-model="draftHasRelaxedQuotes" :disabled="relaxedQuotesAreDisabled" />
                        <span :class="{ 'opacity-50': relaxedQuotesAreDisabled }">{{ t(TEXT, 'relaxedQuotes.label') }}</span>
                    </label>
                </div>

                <!-- Structure ─ Which lines are records, and what the records are made of, in the order the item is
                     read: the lines left out first, then the headers, then each record's length. The two on/off
                     settings end the group, as relaxed quotes ends the delimiters. -->
                <div v-if="headers || commentLines || unevenRecords" :aria-labelledby="`${elementIdPrefix}-structure`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-structure`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'structure.label') }}</p>
                    <!-- Lines To Skip ─ The words after the field say where the lines are. -->
                    <div v-if="commentLines" class="flex items-end gap-x-2 @xl:items-center">
                        <TextInput
                            v-model="draftSkippedLineCountText"
                            :class="[FIELD_ROW_CLASSES, NUMBER_FIELD_CLASSES]"
                            :disabled="isSettingDisabled('skippedLines')"
                            inputmode="numeric"
                            :label="t(TEXT, 'skippedLines.label')"
                            min="0"
                            step="1"
                            type="number"
                        />
                        <span class="pb-2 text-sm text-muted @xl:pb-0" :class="{ 'opacity-50': isSettingDisabled('skippedLines') }">
                            {{ t(TEXT, 'skippedLines.suffix.text') }}
                        </span>
                    </div>
                    <!-- Comment Lines ─ Laid out as the delimiters' rows are. -->
                    <div v-if="commentLines" class="flex flex-wrap items-start gap-2">
                        <SelectInput
                            v-model="draftCommentOptionId"
                            class="min-w-40 flex-1 @xl:flex-[2.4]"
                            :class="FIELD_ROW_CLASSES"
                            :disabled="isSettingDisabled('commentCharacter')"
                            has-closed-label
                            :is-default="draftCommentOptionId === DEFAULT_OPTION_ID"
                            :label="t(TEXT, 'commentLines.label')"
                            :options="commentLines.options"
                            :tone="draftCommentOptionId === DEFAULT_OPTION_ID ? undefined : 'info'"
                        >
                            <template v-if="$slots['comment-lines-icon']" #icon
                                ><slot name="comment-lines-icon" :option-id="draftCommentOptionId" :other-text="draftOtherCommentText"
                            /></template>
                            <template #option-icon="{ option }"><slot name="comment-lines-icon" :option-id="option.id" :other-text="draftOtherCommentText" /></template>
                        </SelectInput>
                        <TextInput
                            v-model="draftOtherCommentText"
                            :aria-invalid="otherCommentError ? 'true' : undefined"
                            :class="OTHER_FIELD_CLASSES"
                            :errors="otherCommentError ? [otherCommentError] : []"
                            :disabled="draftCommentOptionId !== OTHER_OPTION_ID || isSettingDisabled('commentCharacter')"
                            :label="t(TEXT, 'commentLines.otherText.label')"
                            :placeholder="t(TEXT, 'commentLines.otherText.placeholder')"
                        />
                    </div>
                    <SelectInput
                        v-if="headers"
                        v-model="draftHeadersOptionId"
                        :class="FIELD_ROW_CLASSES"
                        :disabled="dataFormatIsChanged"
                        :is-default="draftHeadersOptionId === AUTO_OPTION_ID"
                        :label="t(TEXT, 'hasHeaders.label')"
                        :options="headers.options"
                        :tone="draftHeadersOptionId === AUTO_OPTION_ID ? undefined : 'info'"
                    >
                        <template v-if="$slots['headers-icon']" #icon><slot name="headers-icon" :option-id="draftHeadersOptionId" /></template>
                        <template #option-icon="{ option }"><slot name="headers-icon" :option-id="option.id" /></template>
                    </SelectInput>
                    <SelectInput
                        v-if="unevenRecords"
                        v-model="draftUnevenRecordsOptionId"
                        :class="FIELD_ROW_CLASSES"
                        :disabled="isSettingDisabled('unevenRecords')"
                        :is-default="draftUnevenRecordsOptionId === DEFAULT_OPTION_ID"
                        :label="t(TEXT, 'unevenRecords.label')"
                        :options="unevenRecords.options"
                        :tone="draftUnevenRecordsOptionId === DEFAULT_OPTION_ID ? undefined : 'info'"
                    >
                        <template v-if="$slots['uneven-records-icon']" #icon><slot name="uneven-records-icon" :option-id="draftUnevenRecordsOptionId" /></template>
                        <template #option-icon="{ option }"><slot name="uneven-records-icon" :option-id="option.id" /></template>
                    </SelectInput>
                    <!-- Skip Settings ─ Side by side where there is room. Only a setting's text dims when disabled,
                         because the checkbox dims itself. -->
                    <div v-if="commentLines" class="flex flex-wrap gap-x-6 gap-y-2" :class="CHECKBOX_START_CLASSES">
                        <label :class="CHECKBOX_LABEL_CLASSES">
                            <Checkbox v-model="draftShouldSkipEmptyLines" :disabled="isSettingDisabled('emptyLines')" />
                            <span :class="{ 'opacity-50': isSettingDisabled('emptyLines') }">{{ t(TEXT, 'emptyLines.label') }}</span>
                        </label>
                        <label :class="CHECKBOX_LABEL_CLASSES">
                            <Checkbox v-model="draftShouldSkipEmptyRecords" :disabled="isSettingDisabled('emptyLines')" />
                            <span :class="{ 'opacity-50': isSettingDisabled('emptyLines') }">{{ t(TEXT, 'emptyRecords.label') }}</span>
                        </label>
                    </div>
                </div>

                <!-- Values ─ What is done to each value once the record is split. -->
                <div v-if="trimSpaces" :aria-labelledby="`${elementIdPrefix}-values`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-values`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'values.label') }}</p>
                    <SelectInput
                        v-model="draftTrimSpacesOptionId"
                        :class="FIELD_ROW_CLASSES"
                        :disabled="isSettingDisabled('trimSpaces')"
                        :is-default="draftTrimSpacesOptionId === DEFAULT_OPTION_ID"
                        :label="t(TEXT, 'trimSpaces.label')"
                        :options="trimSpaces.options"
                        :tone="draftTrimSpacesOptionId === DEFAULT_OPTION_ID ? undefined : 'info'"
                    >
                        <template v-if="$slots['trim-spaces-icon']" #icon><slot name="trim-spaces-icon" :option-id="draftTrimSpacesOptionId" /></template>
                        <template #option-icon="{ option }"><slot name="trim-spaces-icon" :option-id="option.id" /></template>
                    </SelectInput>
                </div>

                <!-- Limits ─ Where reading stops. An empty field is no limit, which its placeholder says. -->
                <div v-if="trimSpaces" :aria-labelledby="`${elementIdPrefix}-limits`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-limits`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'limits.label') }}</p>
                    <TextInput
                        v-model="draftRecordLimitText"
                        :class="[FIELD_ROW_CLASSES, NUMBER_FIELD_CLASSES]"
                        :disabled="isSettingDisabled('recordLimit')"
                        inputmode="numeric"
                        :label="t(TEXT, 'recordLimit.label')"
                        min="1"
                        :placeholder="t(TEXT, 'recordLimit.placeholder')"
                        step="1"
                        type="number"
                    />
                    <!-- Longest Record ─ The word after the field is its unit. -->
                    <div class="flex items-end gap-x-2 @xl:items-center">
                        <TextInput
                            v-model="draftMaxRecordLengthText"
                            :class="[FIELD_ROW_CLASSES, NUMBER_FIELD_CLASSES]"
                            :disabled="isSettingDisabled('recordLength')"
                            inputmode="numeric"
                            :label="t(TEXT, 'maxRecordLength.label')"
                            min="1"
                            :placeholder="t(TEXT, 'maxRecordLength.placeholder')"
                            step="1"
                            type="number"
                        />
                        <span class="pb-2 text-sm text-muted @xl:pb-0" :class="{ 'opacity-50': isSettingDisabled('recordLength') }">
                            {{ t(TEXT, 'maxRecordLength.suffix.text') }}
                        </span>
                    </div>
                </div>

                <!-- Destination ─ Where the item's records go, which is not part of how the item is read. -->
                <div v-if="store" :aria-labelledby="`${elementIdPrefix}-destination`" :class="GROUP_CLASSES" role="group">
                    <p :id="`${elementIdPrefix}-destination`" :class="GROUP_LABEL_CLASSES">{{ t(TEXT, 'destination.label') }}</p>
                    <SelectInput v-model="draftStoreConnectorId" :class="FIELD_ROW_CLASSES" :label="t(TEXT, 'store.label')" :options="store.options">
                        <template v-if="$slots['store-icon']" #icon><slot name="store-icon" :option-id="draftStoreConnectorId" /></template>
                        <template #option-icon="{ option }"><slot name="store-icon" :option-id="option.id" /></template>
                    </SelectInput>
                </div>
            </div>

            <!-- Actions ─ The dialog edits reading choices, so it has its own button to keep them. Cancel and the ✕ leave
                 them as they were. Preview again reads the item afresh with the choices in use, so it comes first,
                 before the two that close the dialog. The three are one pill that floats over the foot of the
                 settings, as a page's Discard and Save do, and the settings end with the same space a viewer leaves
                 under its last line, so the last one scrolls clear of it. 24px from the foot and 20px from the side, as the encoding comparison's pill is.
                 On a sheet the 24px is measured from the home indicator, and the settings end that much later.
                 The row lets presses through to the settings everywhere but on the pill. A narrow dialog shows
                 Cancel and Preview again as their icons alone. -->
            <div class="@container pointer-events-none absolute inset-x-0 bottom-[calc(1.5rem+var(--dialog-foot-inset))] flex justify-end pr-5">
                <!-- '-ml-px' moves the first segment's dividing line under the pill's border. -->
                <div :aria-label="t(TEXT, 'actions.aria')" class="pointer-events-auto h-10 overflow-hidden shadow-md" :class="PILL_CLASSES" role="group">
                    <div class="-ml-px flex h-full">
                        <PillSegment v-if="previewAgainIsShown" :icon="RefreshCwIcon" :label="t(TEXT, 'previewAgain.label')" @click="handlePreviewAgain" />
                        <PillSegment :icon="XIcon" :label="t(TEXT, 'cancel.label')" @click="handleClose" />
                        <PillSegment :disabled="applyIsDisabled" :icon="CheckIcon" icon-is-leading is-step-action :label="t(TEXT, 'apply.label')" type="submit" />
                    </div>
                </div>
            </div>
        </form>
        <!-- Encoding Comparison ─ Opens over this dialog, which stays open under it with its choices kept. Outside
             the form, so nothing in the comparison submits this dialog. Mounted only while open, so every opening
             starts on the encoding chosen here. -->
        <slot
            v-if="encodingComparisonIsOpen"
            :choose="handleChooseComparedEncoding"
            :close="handleCloseEncodingComparison"
            name="encoding-comparison"
            :option-id="draftEncodingOptionId"
        />
    </Dialog>
</template>
