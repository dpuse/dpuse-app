<script setup lang="ts">
// The document of a data view's item, shown beside the data views on the overview and on the item step's Details tab,
// so both say the same thing in the same words. Each section shows only when it has something to show. The caller
// sets the heading and adds the sections only it has after the shared ones, such as deleting the data view. The
// document shows no records: the sample saved with a data view is not what its store holds, which a load converts and
// can leave values out of, and reading the store for every data view browsed would be too slow. The Explore Data step
// shows them.

// ── External Dependencies & Registrations
import { type Component, computed, ref } from 'vue';
import { DatabaseIcon, LanguagesIcon } from '@lucide/vue';
import { type RouteLocationRaw, useRoute } from 'vue-router';

// ── DPUse Framework
import { listParserReaderConfigs } from '@dpuse/dpuse-shared';
import type { ConnectionNodeConfig, ContentAuditConfig, EncodingDetectionConfig } from '@dpuse/dpuse-shared';
import { formatNumberAsDecimalNumber, formatNumberAsStorageSize, getEncodingTypeConfigs, localiseConfigs } from '@dpuse/dpuse-shared';
import type { ReadingChoiceConfig, ReadingConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { assertDefined } from '@/utilities/index.ts';
import { constructDataViewTaskLabel } from '@/features/studio/dataViews/_useDataViewTasks';
import { DATA_FORMAT_ICON_CONFIGS } from './dataFormatIcons';
import type { DataViewLoadTiming } from '@/state/dataViewLoads';
import { isDerivedColumn } from '@/features/studio/dataViews/_state/dataViewColumns';
import { resolveDataViewStore } from '@/features/studio/dataViews/_state/dataViewStore';
import type { SavedItemReading } from '@/features/studio/dataViews/_state/dataViewColumns';
import { selectShownEncodingCandidates } from './encodingCandidates';
import { TASK_CONFIGS } from '@/features/studio/dataViews/_useDataViewTasks_.json';
import { TEXT } from './DataViewDocument_.json';
import { toolConfigs } from '@/state/configs';
import { COMPLETE_AMOUNT_COLOR_CLASS, formatStatusPercentage, PART_AMOUNT_COLOR_CLASS } from './_statusBar';
import { constructDataFormatLabel, constructRecordDelimiterLabel, constructValueDelimiterLabel } from './readingLabels';
import { constructLoadTimingParts, findDataViewLoadTiming } from '@/features/studio/dataViews/_state/dataViewStore';
import type { DataViewConnection, DataViewStepId } from '@/features/studio/dataViews/_state/dataViewSummary';
import { dateLocaleId, localeId, t } from '@/state/locale';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';
import DataViewSource from './DataViewSource.vue';
import HeadersIcon from '@/features/studio/dataViews/selectItem/HeadersIcon.vue';
import PreviewColumnTable from '@/features/studio/dataViews/_columns/PreviewColumnTable.vue';
import RecordDelimiterIcon from './RecordDelimiterIcon.vue';
import SegmentBar from '@/components/ui/SegmentBar.vue';
import StudioDocumentPanel from '@/features/studio/_components/StudioDocumentPanel.vue';
import StudioDocumentSection from '@/features/studio/_components/StudioDocumentSection.vue';
import ValueDelimiterIcon from '@/features/studio/dataViews/selectItem/ValueDelimiterIcon.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A link at the end of one of the heading's lines, to the step that changes what the line names.
interface StepLink {
    label: string;
    stepLabel: string; // The step's name as the task bar shows it, such as 'Select Item'.
    stepNumber: number;
    to: RouteLocationRaw | undefined; // Undefined for a step that cannot be opened from here, which shows the link disabled.
}

// A part of the item's section and its facts. A fact that is undefined is not known, and shows as 'Unknown'. One that is
// null does not apply to this item, such as a delimiter for a format that has none, and shows as 'Not applicable', muted.
// A part with nothing to list yet, or that does not apply, shows a note in place of its facts. A fact's own note sits
// under its value in smaller text, such as the encodings detected under the encoding used. An optional fact is one an
// item need not have, such as a description, and is left blank when there is none. A value's icon goes before it, drawn
// as the item step's toolbar draws the same setting. A setting's tag follows its value and says how it was set, such as 'Auto'. A duration has a bar of its parts under its value, and a legend under the bar that
// names each part, with a dot in its colour and its time.
interface DetailSection {
    id: string;
    title: string;
    details: {
        barSegments?: { colorClass: string; count: number; id: string }[];
        indentLevel?: 1;
        isMuted?: boolean;
        isOptional?: boolean;
        labelKey: keyof typeof TEXT;
        legend?: { colorClass: string; id: string; label: string; value: string }[];
        value: string | null | undefined;
        valueIcon?: DetailValueIcon | undefined;
        valueNote?: string | undefined;
        valueTag?: string | undefined;
    }[];
    note?: string;
}

// An icon component and the props it is drawn with.
interface DetailValueIcon {
    component: Component;
    props: Record<string, unknown>;
}

// A fact's value with its tag, for a setting.
type DetailValue = Pick<DetailSection['details'][number], 'value' | 'valueTag'>;

// A part of a duration, which its bar and its legend show.
interface DurationPart {
    labelKey: DurationPartLabelKey;
    milliseconds: number | undefined; // Undefined for a part that was not timed apart, which has no share of the bar.
}

type DurationPartLabelKey = keyof typeof DURATION_PART_COLOR_CLASSES;

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const COLLAPSED_COLUMN_COUNT = 10;
const UNDECODABLE_ENCODING_IDS = new Set<string>(
    getEncodingTypeConfigs()
        .filter(({ isDecodable }) => !isDecodable)
        .map(({ id }) => id)
); // From the encoding table, which knows which encodings the browser or iconv-lite can decode. // Columns the table shows until the user asks for the rest.
const NON_BROWSER_ENCODING_IDS = new Set<string>(
    getEncodingTypeConfigs()
        .filter(({ textDecoderId }) => textDecoderId == null)
        .map(({ id }) => id)
); // Detection passes over those nothing decodes, and those only iconv-lite decodes when it is under 10% sure of them.
// Each part of a duration in a chart colour of its own, so a part keeps its colour in both the audit's and the load's
// bars. Starting is slate, set apart from the work on the records. Other is grey, because its time is not put down to
// any one task.
const DURATION_PART_COLOR_CLASSES = {
    'detail.starting.label': 'bg-series-6',
    'detail.sourceWait.label': 'bg-series-1',
    'detail.parsing.label': 'bg-series-2',
    'detail.converting.label': 'bg-series-3',
    'detail.storing.label': 'bg-series-4',
    'detail.columnAudit.label': 'bg-series-5',
    'detail.other.label': 'bg-subtle'
} as const satisfies Partial<Record<keyof typeof TEXT, string>>;
const CONTAINER_FILE_TYPE_EXTENSIONS = new Set(['cfb']); // Detected types that only name a container, e.g. a legacy Office file, so the item's own extension names it better.

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const {
    connectionId,
    connectionNodeConfig,
    contentAuditConfig,
    currentStepId,
    dataViewConnection,
    dataViewId,
    detectedReadingConfig,
    encodingCandidates,
    isDraft,
    isLoaded,
    itemReading,
    readingChoiceConfig,
    storeConnectorId
} = defineProps<{
    connectionId: string | undefined;
    connectionNodeConfig: ConnectionNodeConfig | undefined; // Undefined until an item is chosen.
    contentAuditConfig?: ContentAuditConfig | undefined;
    currentStepId?: DataViewStepId | undefined; // The step the document is shown on, which its heading does not link to.
    dataViewConnection: DataViewConnection | undefined;
    dataViewId: string | undefined; // Finds the data view's last load, for its timings.
    detectedReadingConfig?: Pick<ReadingConfig, 'encodingConfidenceLevel' | 'encodingSourceId'> | undefined; // How detection found the encoding.
    encodingCandidates?: EncodingDetectionConfig[] | undefined; // Every encoding detection found, best first. Undefined when no text was decoded.
    isDraft?: boolean; // The data view shown is the unsaved draft, whose load is kept apart from the saved one's.
    isLoaded?: boolean; // The records are in the store and still match the columns.
    itemReading: SavedItemReading | undefined; // Undefined until the item has been read.
    overline?: string;
    readingChoiceConfig?: ReadingChoiceConfig | undefined; // The settings the user chose in the item step. One left undefined was found automatically.
    storeConnectorId?: string | undefined; // Undefined for the default store.
    title: string;
}>();

defineSlots<{
    actions?(): unknown; // Beside the title.
    default?(): unknown; // Sections after all the others.
    description?(): unknown; // Under the title, above the heading's lines.
    intro?(): unknown; // Under the heading's lines.
}>();

defineEmits<{ close: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const route = useRoute();
const columnTableIsExpanded = ref(false); // A long table starts with its first rows only, so the document stays short until the user asks for more.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Step Links ─ The heading's connection, item and store lines end in links to the steps that change them, as the task
// bar's steps do.
// A step that cannot be opened yet has its link disabled, never hidden: an item is chosen from a connection, and the
// records can only be explored once the item has been previewed. The link to the step on screen is disabled too. A new
// data view is not saved yet, so it is named as the route names it.
const linkedDataViewId = computed(() => dataViewId ?? (typeof route.params.dataViewId === 'string' ? route.params.dataViewId : undefined));
const connectionStepLink = computed(() => constructStepLink('connection', 'step.connection.aria', true));
const itemStepLink = computed(() => constructStepLink('item', connectionNodeConfig == null ? 'step.itemSelect.aria' : 'step.itemChange.aria', connectionId != null));
const dataStepLink = computed(() => constructStepLink('data', 'step.data.aria', connectionNodeConfig != null && itemReading != null));

// ── Store ─ Where the records are loaded, and whether they are there yet.
const storeLine = computed(() => ({ ...resolveDataViewStore({ storeConnectorId }), isLoaded }));

// ── Item
const itemIsFile = computed(() => dataViewConnection?.itemTypeId === 'file');
const itemSubject = computed(() => dataViewConnection?.itemTypeId ?? 'item'); // Messages name the connector's kind of item, e.g. 'No file selected yet', and fall back to 'item' when the connection has gone.

// The connector's description of the item, such as what a sample file holds. Without one, the item's title is shown only
// when it says more than its name, as a series title does. A file's title is its name, so a file shows none.
const itemDescription = computed(() => {
    if (!connectionNodeConfig) return null;
    if (connectionNodeConfig.description !== '') return connectionNodeConfig.description;
    const name = connectionNodeConfig.extension == null ? connectionNodeConfig.name : `${connectionNodeConfig.name}.${connectionNodeConfig.extension}`;
    return connectionNodeConfig.label === name ? null : connectionNodeConfig.label;
});

// Only a file has a type and a way of being read. A table or an API endpoint has neither.
const itemDetailSection = computed<DetailSection | undefined>(() => {
    if (!connectionNodeConfig) return;
    return {
        id: 'details',
        title: t(TEXT, 'detail.details.title'),
        details: [
            { isOptional: true, labelKey: 'detail.description.label', value: itemDescription.value },
            { labelKey: 'detail.fileType.label', value: itemIsFile.value ? (itemReading?.fileType?.mime ?? connectionNodeConfig.mimeType) : null },
            { labelKey: 'detail.size.label', value: connectionNodeConfig.size == null ? undefined : formatNumberAsStorageSize(connectionNodeConfig.size) },
            { labelKey: 'detail.lastModified.label', value: connectionNodeConfig.lastModifiedAt == null ? undefined : formatDateTime(connectionNodeConfig.lastModifiedAt) }
        ]
    };
});

// ── Item Parts ─ How the item is read, then a part for each thing done to it: its audit and its load. An item is
// audited as soon as it is chosen, so that part is always there. How it is read does not apply to an item that is not a
// file, and a data view not loaded yet says so.
const parserToolConfig = computed(() => {
    const parserId = itemReading?.parserId;
    if (parserId == null) return;
    const parserToolConfigs = localiseConfigs(
        toolConfigs.value.filter((toolConfig) => toolConfig.parser != null),
        localeId.value
    );
    return parserToolConfigs.find((parserToolConfig) => parserToolConfig.id === parserId);
});
const loadTiming = computed(() => (dataViewId == null || !isLoaded ? undefined : findDataViewLoadTiming({ id: dataViewId, storeConnectorId }, isDraft))); // A load made out of date, such as by a new audit, is no longer shown.
const sections = computed(() => {
    const readingTitle = t(TEXT, 'detail.reading.title');
    let readingSection: DetailSection | undefined;
    if (!itemIsFile.value) readingSection = constructNoteSection('reading', readingTitle, t(TEXT, 'detail.notApplicable.text'));
    else if (itemReading != null) {
        readingSection = {
            id: 'reading',
            title: readingTitle,
            // The settings of the item step's toolbar, in its order, so the reader knows them and where to change them.
            // The record delimiter is not in the toolbar, because it cannot be chosen, and sits with the value delimiter.
            details: [
                {
                    labelKey: 'detail.dataFormat.label',
                    ...constructSettingValue(constructDataFormatText(itemReading), readingChoiceConfig?.dataFormatId != null),
                    valueIcon: constructDataFormatIcon(itemReading)
                },
                {
                    labelKey: 'detail.encoding.label',
                    ...constructEncodingValue(itemReading),
                    valueIcon: { component: LanguagesIcon, props: { 'aria-hidden': 'true', class: 'size-4', strokeWidth: 1.75 } },
                    valueNote: constructEncodingCandidatesText()
                },
                {
                    labelKey: 'detail.parser.label',
                    ...constructParserValue(),
                    valueIcon: constructConfigIcon(parserToolConfig.value)
                },
                ...constructReaderDetails(itemReading),
                {
                    labelKey: 'detail.recordDelimiter.label',
                    ...constructRecordDelimiterValue(itemReading),
                    valueIcon: itemReading.recordDelimiterId == null ? undefined : { component: RecordDelimiterIcon, props: { recordDelimiterId: itemReading.recordDelimiterId } }
                },
                {
                    labelKey: 'detail.valueDelimiter.label',
                    ...constructValueDelimiterValue(itemReading),
                    valueIcon: itemReading.valueDelimiterId == null ? undefined : { component: ValueDelimiterIcon, props: { valueDelimiterId: itemReading.valueDelimiterId } }
                },
                {
                    labelKey: 'detail.hasHeaders.label',
                    ...constructHeadersValue(itemReading),
                    valueIcon: itemReading.hasHeaders == null ? undefined : { component: HeadersIcon, props: { class: 'size-4', hasHeaders: itemReading.hasHeaders } }
                }
            ]
        };
    }
    return [
        readingSection,
        contentAuditConfig ? constructAuditSection(contentAuditConfig) : undefined,
        loadTiming.value ? constructLoadSection(loadTiming.value) : constructNoteSection('load', t(TEXT, 'detail.load.title'), t(TEXT, 'detail.load.pending.text'))
    ];
});

// ── Columns
const columnCount = computed(() => itemReading?.columnConfigs.filter((columnConfig) => !isDerivedColumn(columnConfig)).length ?? 0); // The columns the table lists, which leaves out derived ones.

// ── Item Section ─ The item's details, how it was read, what the audit found and the last load, as parts of one section
// about the item. Every fact is listed, and one that does not apply or is not known says so, because a missing row
// reads as "not there".
const itemSectionTitle = computed(() => dataViewConnection?.itemTypeLabel ?? t(TEXT, 'item.title'));
const shownItemParts = computed(() => [itemDetailSection.value, ...sections.value].filter((section) => section != null).map((section) => resolveShownDetails(section)));

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The link shows the step's number from the task bar, so the reader can find the step there too.
function constructStepLink(stepId: DataViewStepId, labelKey: keyof typeof TEXT, canBeOpened: boolean): StepLink {
    const stepNumber = assertDefined(TASK_CONFIGS.find((taskConfig) => taskConfig.id === stepId)).number;
    const isLinked = canBeOpened && stepId !== currentStepId && linkedDataViewId.value != null;
    const to: RouteLocationRaw | undefined = isLinked ? { name: stepId, params: { dataViewId: linkedDataViewId.value }, query: route.query } : undefined;
    const stepLabel = constructDataViewTaskLabel(stepId);
    return { label: t(TEXT, labelKey, { number: String(stepNumber) }), stepLabel, stepNumber, to };
}

// Every fact keeps its row, so the list is the same for every item. One that does not apply says so, muted, and one
// that is not known says that.
// A value not known, or that does not apply, has no icon.
function resolveShownDetails(section: DetailSection): DetailSection {
    const details = section.details.map((knownDetail) => {
        const detail = knownDetail.value == null || knownDetail.value === '' ? { ...knownDetail, valueIcon: undefined } : knownDetail;
        if (detail.isOptional === true && (detail.value == null || detail.value === '')) return { ...detail, value: '' };
        if (detail.value === null) return { ...detail, isMuted: true, value: t(TEXT, 'detail.notApplicable.text') };
        return { ...detail, value: detail.value == null || detail.value === '' ? t(TEXT, 'detail.unknown.text') : detail.value };
    });
    return { ...section, details };
}

function constructNoteSection(id: string, title: string, note: string): DetailSection {
    return { id, title, details: [], note };
}

// The parser, tagged as the user's choice or as the format's default. Never as found automatically, because no parser
// is detected.
// The reader row, only for a parser with more than one reader, as the item step's toolbar only shows the choice then.
function constructReaderDetails(reading: SavedItemReading): DetailSection['details'] {
    const readerConfigs = listParserReaderConfigs(reading.parserId);
    if (readerConfigs.length < 2) return [];
    const chosenReaderConfig = readerConfigs.find(({ id }) => id === readingChoiceConfig?.readerId);
    const readerConfig = chosenReaderConfig ?? readerConfigs.find(({ isDefault }) => isDefault);
    const valueTag = t(TEXT, chosenReaderConfig == null ? 'detail.default.text' : 'detail.chosen.text');
    return [{ labelKey: 'detail.reader.label', value: readerConfig?.label, valueTag }];
}

function constructParserValue(): DetailValue {
    const value = parserToolConfig.value?.label;
    if (value == null || value === '') return { value };
    return { value, valueTag: t(TEXT, readingChoiceConfig?.parserId == null ? 'detail.default.text' : 'detail.chosen.text') };
}

// A setting's value, tagged with whether the user chose it or it was found automatically, as the item step's toolbar
// words it. The tag is apart from the value, because a value such as 'Newline (LF)' has brackets of its own. A value
// that is not known or does not apply has no tag.
function constructSettingValue(value: string | null | undefined, isChosen: boolean): DetailValue {
    if (value == null || value === '') return { value };
    return { value, valueTag: t(TEXT, isChosen ? 'detail.chosen.text' : 'detail.auto.text') };
}

// The encoding the sample was decoded with, and why: the user's choice, or how detection found it. A chosen encoding that
// cannot be decoded is named, because the text was decoded as UTF-8 instead.
function constructEncodingValue(reading: SavedItemReading): DetailValue {
    const encoding = reading.decodedEncodingId ?? reading.encodingId;
    if (encoding == null) return { value: undefined };
    const chosenEncodingId = readingChoiceConfig?.encodingId;
    if (chosenEncodingId != null && chosenEncodingId !== encoding) return { value: t(TEXT, 'detail.encoding.undecodable.text', { encoding: chosenEncodingId }) };
    if (chosenEncodingId != null) return constructSettingValue(encoding, true);
    const sourceText = constructEncodingSourceText(detectedReadingConfig?.encodingSourceId, detectedReadingConfig?.encodingConfidenceLevel);
    if (sourceText == null) return constructSettingValue(encoding, false);
    const isBetterSkipped = detectedReadingConfig?.encodingSourceId === 'detection' && hasBetterNonBrowserCandidate(encoding);
    if (!isBetterSkipped) return { value: encoding, valueTag: t(TEXT, 'detail.autoSourced.text', { source: sourceText }) };
    // An encoding only iconv-lite decodes was not decoded by the browser, so the wording must not say it was.
    const textKey = NON_BROWSER_ENCODING_IDS.has(encoding) ? 'detail.encoding.highestDecodable.text' : 'detail.encoding.highestBrowserDecodable.text';
    return { value: encoding, valueTag: t(TEXT, textKey, { source: sourceText }) };
}

// Whether detection ranked an encoding the browser cannot decode above the one used, so a less likely one was used.
// Detection passes over an encoding nothing decodes, and one only iconv-lite decodes when it is under 10% sure of it.
// Every encoding ranked above the one used is one of those.
function hasBetterNonBrowserCandidate(encoding: string): boolean {
    const candidates = encodingCandidates ?? [];
    const usedIndex = candidates.findIndex(({ id }) => id === encoding);
    return candidates.slice(0, usedIndex === -1 ? candidates.length : usedIndex).some(({ id }) => NON_BROWSER_ENCODING_IDS.has(id));
}

// The encodings detection found, best first, each with how sure it was and whether it can be decoded, as the item step's
// encoding list shows and words them. They explain why the encoding used was picked, so they sit under it. An item whose
// encoding was not detected, such as XML, which states its own, has none, and neither has text that is all ASCII.
function constructEncodingCandidatesText(): string | undefined {
    if (encodingCandidates == null || encodingCandidates.length === 0) return;
    const candidateTexts = selectShownEncodingCandidates(encodingCandidates).map(({ confidenceLevel, id }) => constructEncodingCandidateText(id, confidenceLevel));
    const candidates = new Intl.ListFormat(localeId.value, { style: 'short', type: 'unit' }).format(candidateTexts);
    return t(TEXT, 'detail.encodingCandidates.text', { candidates });
}

// An encoding only the decoder tool reads says it is Iconv, as the item step's encoding list tags it, because the
// encoding's own tag can say a better one was passed over for being one of them.
function constructEncodingCandidateText(id: string, confidenceLevel: number | undefined): string {
    let kindId: 'candidate' | 'extended' | 'undecodable' = 'candidate';
    if (UNDECODABLE_ENCODING_IDS.has(id)) kindId = 'undecodable';
    else if (NON_BROWSER_ENCODING_IDS.has(id)) kindId = 'extended';
    if (confidenceLevel == null) return kindId === 'candidate' ? id : t(TEXT, `detail.encodingCandidates.${kindId}Unrated.text`, { encoding: id });
    const confidence = new Intl.NumberFormat(localeId.value, { style: 'percent', maximumFractionDigits: 0 }).format(confidenceLevel);
    return t(TEXT, `detail.encodingCandidates.${kindId}.text`, { confidence, encoding: id });
}

function constructEncodingSourceText(encodingSourceId: ReadingConfig['encodingSourceId'], confidenceLevel: number | undefined): string | undefined {
    if (encodingSourceId == null) return;
    if (encodingSourceId !== 'detection' || confidenceLevel == null) return t(TEXT, `encodingSource.${encodingSourceId}.text`);
    const confidence = new Intl.NumberFormat(localeId.value, { style: 'percent', maximumFractionDigits: 0 }).format(confidenceLevel);
    return t(TEXT, 'encodingSource.detection.text', { confidence });
}

// A file recognised as something other than data, such as a PDF or an image, has no format, so the type the preview
// detected names it instead. A container type names it by the item's extension, so a legacy Excel file reads 'XLS'.
function constructDataFormatText({ dataFormatId, fileType }: SavedItemReading): string {
    if (fileType == null || dataFormatId !== 'unknown') return constructDataFormatLabel(dataFormatId);
    const itemExtension = connectionNodeConfig?.extension;
    const isNamedByItem = itemExtension != null && itemExtension !== '' && CONTAINER_FILE_TYPE_EXTENSIONS.has(fileType.ext);
    return (isNamedByItem ? itemExtension : fileType.ext).toUpperCase();
}

// A format that has an icon shows it, as the item step's format select does.
function constructDataFormatIcon({ dataFormatId }: SavedItemReading): DetailValueIcon | undefined {
    if (dataFormatId === 'unknown') return;
    return constructConfigIcon(DATA_FORMAT_ICON_CONFIGS[dataFormatId]);
}

// A config's own icon, such as a parser's or a store's. Undefined when it has none.
function constructConfigIcon(config: { icon?: string | null; iconDark?: string | null } | undefined): DetailValueIcon | undefined {
    if (config == null || [config.icon, config.iconDark].every((svg) => svg == null || svg === '')) return;
    return { component: ConfigIcon, props: { class: 'size-4', icon: config.icon, iconDark: config.iconDark } };
}

// Headers and delimiters only apply to delimited text. There they always show, and a parse that found none says so.
function constructHeadersValue({ dataFormatId, hasHeaders }: SavedItemReading): DetailValue {
    if (dataFormatId !== 'dtv') return { value: null };
    if (hasHeaders == null) return { value: t(TEXT, 'detail.notDetected.text') };
    return constructSettingValue(t(TEXT, hasHeaders ? 'detail.hasHeaders.yes.text' : 'detail.hasHeaders.no.text'), readingChoiceConfig?.hasHeaders != null);
}

function constructRecordDelimiterValue({ dataFormatId, recordDelimiterId }: SavedItemReading): DetailValue {
    if (dataFormatId !== 'dtv') return { value: null };
    return recordDelimiterId == null ? { value: t(TEXT, 'detail.notDetected.text') } : constructSettingValue(constructRecordDelimiterLabel(recordDelimiterId), false);
}

function constructValueDelimiterValue({ dataFormatId, valueDelimiterId }: SavedItemReading): DetailValue {
    if (dataFormatId !== 'dtv') return { value: null };
    return valueDelimiterId == null
        ? { value: t(TEXT, 'detail.notDetected.text') }
        : constructSettingValue(constructValueDelimiterLabel(valueDelimiterId), readingChoiceConfig?.valueDelimiterId != null);
}

// How much of the item the audit read, and what share of the item that is when its size is known. An item not read as
// bytes, such as a table, has no amount.
function constructAuditedAmountText(auditConfig: ContentAuditConfig): string | null {
    if (auditConfig.byteCount === 0) return null;
    const itemSize = connectionNodeConfig?.size ?? 0;
    if (itemSize === 0) return formatNumberAsStorageSize(auditConfig.byteCount);
    if (auditConfig.isComplete) return t(TEXT, 'detail.auditedAmount.complete.text', { amount: formatNumberAsStorageSize(itemSize), percentage: formatStatusPercentage(100) });
    const percentage = formatStatusPercentage(Math.min((auditConfig.byteCount / itemSize) * 100, 100));
    return t(TEXT, 'detail.auditedAmount.part.text', {
        amount: formatNumberAsStorageSize(auditConfig.byteCount),
        percentage,
        total: formatNumberAsStorageSize(itemSize)
    });
}

// The audited share of the item and the rest, green when the whole item was audited and blue for part of it, as in the
// audit's status bar. Only for an item whose size is known.
function constructAuditedAmountBarSegments(auditConfig: ContentAuditConfig): DetailSection['details'][number]['barSegments'] {
    const itemSize = connectionNodeConfig?.size ?? 0;
    if (itemSize === 0 || auditConfig.byteCount === 0) return;
    const auditedByteCount = auditConfig.isComplete ? itemSize : Math.min(auditConfig.byteCount, itemSize);
    return [
        {
            colorClass: auditConfig.isComplete ? COMPLETE_AMOUNT_COLOR_CLASS : PART_AMOUNT_COLOR_CLASS,
            count: auditedByteCount,
            id: 'audited'
        },
        { colorClass: 'bg-separator/50', count: itemSize - auditedByteCount, id: 'notAudited' }
    ];
}

// How many of the item's lines are its header line: one or none. Only delimited text has one, and it is not known until
// the item has been read.
function constructHeaderLineCountText(): string | null | undefined {
    if (itemReading == null) return;
    if (itemReading.dataFormatId !== 'dtv') return null;
    return itemReading.hasHeaders == null ? undefined : formatCount(itemReading.hasHeaders ? 1 : 0);
}

function constructAuditSection(auditConfig: ContentAuditConfig): DetailSection {
    return {
        id: 'audit',
        title: t(TEXT, 'detail.audit.title'),
        details: [
            { barSegments: constructAuditedAmountBarSegments(auditConfig), labelKey: 'detail.auditedAmount.label', value: constructAuditedAmountText(auditConfig) },
            // The lines audited, with each kind of line indented under them so they add up to the total. The record
            // lines are the records counted, one line each, so they come up short only where a quoted value runs over
            // several lines.
            { labelKey: 'detail.lines.label', value: formatOptionalCount(auditConfig.lineCount) },
            { labelKey: 'detail.headerLines.label', value: constructHeaderLineCountText(), indentLevel: 1 },
            { labelKey: 'detail.emptyLines.label', value: formatOptionalCount(auditConfig.emptyLineCount), indentLevel: 1 },
            { labelKey: 'detail.commentLines.label', value: formatOptionalCount(auditConfig.commentLineCount), indentLevel: 1 },
            { labelKey: 'detail.recordLines.label', value: formatCount(auditConfig.recordCount), indentLevel: 1 },
            { labelKey: 'detail.unevenRecordLines.label', value: formatOptionalCount(auditConfig.invalidFieldLengthCount) },
            { labelKey: 'detail.unreadableCharacters.label', value: formatApplicableCount(auditConfig.replacementCharacterCount) },
            { isMuted: auditConfig.issueCount === 0, labelKey: 'detail.issues.label', value: constructProblemCountText(auditConfig.issueCount, 'issue') }, // 'None' is muted, as a fact that does not apply is.
            constructDurationDetail(auditConfig.duration, [
                { labelKey: 'detail.starting.label', milliseconds: auditConfig.startDuration },
                { labelKey: 'detail.sourceWait.label', milliseconds: auditConfig.sourceWaitDuration },
                { labelKey: 'detail.parsing.label', milliseconds: auditConfig.parseDuration },
                { labelKey: 'detail.columnAudit.label', milliseconds: auditConfig.columnAuditDuration },
                { labelKey: 'detail.other.label', milliseconds: constructAuditOtherDuration(auditConfig) } // The rest of the duration.
            ]),
            { labelKey: 'detail.audited.label', value: formatDateTime(auditConfig.asAt) }
        ]
    };
}

// How many of something an audit or a load counted. A count that was not taken does not apply to the item, such as
// unreadable characters in a table, which has no text to decode.
function formatApplicableCount(count: number | undefined): string | null {
    return count == null ? null : formatCount(count);
}

// The records a parser could not read: issues to an audit, which is working out how the item reads, and errors to a
// load, which reads it against a definition already fixed. A count that was not taken does not apply, as for a table,
// which no parser reads.
function constructProblemCountText(count: number | undefined, kindId: 'error' | 'issue'): string | null {
    if (count == null) return null;
    if (count === 0) return t(TEXT, `${kindId}.none.text`);
    return t(TEXT, count === 1 ? `${kindId}.one.text` : `${kindId}.other.text`, { count: formatCount(count) });
}

// What is left of an audit's duration once its timed parts are taken off. The duration is the time the user waited, so
// the rest is the time outside the connector's own parts: reaching the worker and getting its connector ready, reporting
// progress, and handing the result back to the app. Undefined for an audit whose parts were not timed.
function constructAuditOtherDuration(auditConfig: ContentAuditConfig): number | undefined {
    const { columnAuditDuration, duration, parseDuration, sourceWaitDuration = 0, startDuration = 0 } = auditConfig;
    return parseDuration == null || columnAuditDuration == null ? undefined : Math.max(0, duration - startDuration - sourceWaitDuration - parseDuration - columnAuditDuration);
}

// Where the data view's last load spent its time. Starting, waiting, parsing, converting, storing and other add up to
// the duration. Uneven records and unreadable characters do not apply to a source that does not parse, such as a
// database.
function constructLoadSection(timing: DataViewLoadTiming): DetailSection {
    const parts = constructLoadTimingParts(timing);
    return {
        id: 'load',
        title: t(TEXT, 'detail.load.title'),
        details: [
            {
                labelKey: 'detail.store.label',
                value: storeLine.value.label,
                valueIcon: constructConfigIcon(storeLine.value) ?? { component: DatabaseIcon, props: { 'aria-hidden': 'true', class: 'size-4', strokeWidth: 1.75 } }
            },
            { labelKey: 'detail.records.label', value: formatCount(timing.recordCount) },
            { labelKey: 'detail.unevenRecords.label', value: formatApplicableCount(timing.invalidFieldLengthCount) },
            { labelKey: 'detail.unreadableCharacters.label', value: formatApplicableCount(timing.replacementCharacterCount) },
            { isMuted: timing.issueCount === 0, labelKey: 'detail.errors.label', value: constructProblemCountText(timing.issueCount, 'error') }, // 'None' is muted, as a fact that does not apply is.
            constructDurationDetail(parts.total, [
                { labelKey: 'detail.starting.label', milliseconds: parts.starting },
                { labelKey: 'detail.sourceWait.label', milliseconds: parts.waiting },
                { labelKey: 'detail.parsing.label', milliseconds: parts.parsing },
                { labelKey: 'detail.converting.label', milliseconds: parts.converting },
                { labelKey: 'detail.storing.label', milliseconds: parts.storing },
                { labelKey: 'detail.other.label', milliseconds: parts.other }
            ]),
            { labelKey: 'detail.loaded.label', value: formatDateTime(timing.loadedAt) }
        ]
    };
}

// A duration, with a bar of its parts and a legend naming each part with its time, so the parts take one row rather
// than one each. The bar shows how the timed parts compare, so it fills its width even in the rare case where the parts
// add up to more than the duration, as the 'Other' part is never less than zero. Every part stays in the legend, a part
// that was not timed apart as zero.
function constructDurationDetail(milliseconds: number, parts: DurationPart[]): DetailSection['details'][number] {
    const barSegments = parts.map(({ labelKey, milliseconds: partMilliseconds = 0 }) => ({
        colorClass: DURATION_PART_COLOR_CLASSES[labelKey],
        count: partMilliseconds,
        id: labelKey
    }));
    const legend = parts.map(({ labelKey, milliseconds: partMilliseconds }) => ({
        colorClass: DURATION_PART_COLOR_CLASSES[labelKey],
        id: labelKey,
        label: t(TEXT, labelKey),
        value: formatTimingDuration(partMilliseconds)
    }));
    return { barSegments, labelKey: 'detail.duration.label', legend, value: formatTimingDuration(milliseconds) };
}

function formatCount(count: number): string {
    return formatNumberAsDecimalNumber(count, 0, 0, localeId.value);
}

function formatOptionalCount(count: number | undefined): string | undefined {
    return count == null ? undefined : formatCount(count);
}

// Every timing shows two decimal places, so the parts of a duration can be added up by eye. A part that was not timed
// apart took none of its own, so it shows as zero: an item's first audit has no wait, because its bytes were fetched
// before it started, and a source that holds typed values has no parser. A time under 0.01 seconds reads as under that
// limit, so a quick step does not read as 0.
function formatTimingDuration(milliseconds: number | undefined): string {
    const secondsFormat = new Intl.NumberFormat(localeId.value, { maximumFractionDigits: 2, minimumFractionDigits: 2, style: 'unit', unit: 'second' });
    if (milliseconds == null) return secondsFormat.format(0);
    const seconds = milliseconds / 1000;
    return seconds < 0.01 ? `<${secondsFormat.format(0.01)}` : secondsFormat.format(seconds);
}

function formatDateTime(timestamp: number): string {
    return new Intl.DateTimeFormat(dateLocaleId.value, { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp);
}
</script>

<template>
    <StudioDocumentPanel :overline="overline" :title="title" @close="$emit('close')">
        <template v-if="$slots.actions" #actions>
            <slot name="actions" />
        </template>

        <!-- Description ─ First, as what the reader most needs, before where the data comes from. The text, the source
             lines, the section headings and the lists end at one reading width, 'max-w-3xl', so on a wide screen a line
             never runs far past its content and a step link stays near the line it belongs to. The columns table alone
             takes the full width, so a wide screen shows more of its columns. -->
        <div v-if="$slots.description" class="mt-1 mb-3 max-w-3xl">
            <slot name="description" />
        </div>

        <!-- Source ─ Names the connection, the folder, the item and the store, so the document stands alone, and links to the
             steps that change them. -->
        <DataViewSource
            class="mt-1 mb-4 max-w-3xl text-sm"
            :connection-id="connectionId"
            :connection-node-config="connectionNodeConfig"
            :connection-link="connectionStepLink"
            :data-format-id="itemReading?.dataFormatId"
            :data-view-connection="dataViewConnection"
            is-folder-line-shown
            is-wrapped
            :item-link="itemStepLink"
            :item-type-id="dataViewConnection?.itemTypeId"
            :store="storeLine"
            :store-link="dataStepLink"
        />

        <div v-if="$slots.intro" class="max-w-3xl">
            <slot name="intro" />
        </div>

        <!-- Columns ─ First, as what the reader most needs. The section heading names the table on screen, so its label is
             for screen readers only. -->
        <StudioDocumentSection v-if="itemReading && columnCount > 0" is-reading-width :title="t(TEXT, 'detail.columns.title')">
            <PreviewColumnTable
                :is-audit-complete="contentAuditConfig?.isComplete === true"
                :item-reading="itemReading"
                :row-limit="columnTableIsExpanded ? undefined : COLLAPSED_COLUMN_COUNT"
            />
            <div v-if="columnCount > COLLAPSED_COLUMN_COUNT" class="mt-2 px-3 text-sm">
                <ActionWrapper :aria-expanded="columnTableIsExpanded" class="text-left text-accent hover:underline" @click="columnTableIsExpanded = !columnTableIsExpanded">
                    {{ columnTableIsExpanded ? t(TEXT, 'column.showFewer.label') : t(TEXT, 'column.showAll.label', { count: columnCount }) }}
                </ActionWrapper>
            </div>
        </StudioDocumentSection>

        <!-- Item ─ After the columns, because it is about where they come from. One section, named for the kind of
             item, with a part each for its details, how it is read, its audit and its last load. An
             item not chosen yet keeps the heading and says so in one line, so the document's shape never changes.
             Every list is laid out the same way. A line under every row shows where a value that wraps ends, except
             under a part's last row. The label column is 11rem wide where there is room, so the values line up
             across the parts. On a narrow screen it takes at most 40% of the width, down to 6rem, and long labels
             and values wrap. -->
        <StudioDocumentSection is-reading-width :title="itemSectionTitle">
            <template v-if="connectionNodeConfig">
                <div v-for="part in shownItemParts" :key="part.id" class="mb-5 last:mb-0">
                    <h3 class="mb-1.5 text-base">{{ part.title }}</h3>
                    <p v-if="part.note" class="text-sm text-muted">{{ part.note }}</p>
                    <dl
                        v-else
                        class="grid max-w-3xl grid-cols-[minmax(6rem,min(11rem,40%))_minmax(0,1fr)] text-sm *:border-b *:border-separator *:py-1 [&>:nth-last-child(-n+2)]:border-b-0 [&>dt]:pr-4 [&>dt]:wrap-break-word"
                    >
                        <template v-for="detail in part.details" :key="detail.labelKey">
                            <dt class="text-muted" :class="{ 'pl-4': detail.indentLevel === 1 }">{{ t(TEXT, detail.labelKey) }}</dt>
                            <!-- Value Note ─ Under the value, smaller, such as the encodings detected under the encoding. A
                                 duration's bar sits there too, the same size as a column's value bar, and only once a part
                                 has taken some time. -->
                            <dd class="m-0 min-w-0 wrap-break-word" :class="{ 'text-muted': detail.isMuted }">
                                <!-- Value Tag ─ How the value was set, such as 'Auto', in a filled pill with a
                                     border, so it does not rely on its colour. The hidden comma, straight after the
                                     value, makes a screen reader say 'Comma, Auto' rather than run the two
                                     together. -->
                                <!-- Value Icon ─ Before the value, as the item step's toolbar draws the same setting. Every
                                     icon sits in the same 18px box, the size of a delimiter's mark, so the values beside
                                     them line up. A long value, its note and its legend wrap at the width of prose, so
                                     their lines stay easy to read. The icon is centred on the value's first line. -->
                                <div class="flex max-w-prose items-start gap-x-1.5">
                                    <span v-if="detail.valueIcon" class="mt-[calc((1lh-1.125rem)/2)] flex size-4.5 flex-none items-center justify-center text-muted">
                                        <component :is="detail.valueIcon.component" v-bind="detail.valueIcon.props" />
                                    </span>
                                    <span class="min-w-0">
                                        {{ detail.value }}<span v-if="detail.valueTag" class="sr-only">, </span>
                                        <span v-if="detail.valueTag" class="ml-1 inline-block rounded-full border border-separator bg-surface-muted px-2 text-xs text-content">{{
                                            detail.valueTag
                                        }}</span>
                                    </span>
                                </div>
                                <span v-if="detail.valueNote" class="mt-0.5 block max-w-prose text-xs text-subtle">{{ detail.valueNote }}</span>
                                <SegmentBar
                                    v-if="detail.barSegments?.some(({ count }) => count > 0)"
                                    class="mt-1 h-2 w-40 max-w-full rounded-full"
                                    :segments="detail.barSegments"
                                />
                                <!-- Legend ─ Under a duration's bar, each part's name and time beside a dot in its
                                     colour, wrapping onto more lines as the panel narrows. Spaced and coloured as the
                                     columns table's bars and counts are. 'my-0' and 'text-xs' on each item undo the
                                     prose list items' margins and taller lines, which would push the legend away from
                                     the bar. -->
                                <ul v-if="detail.legend" class="mt-0.5 flex max-w-prose flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted tabular-nums">
                                    <li v-for="item in detail.legend" :key="item.id" class="my-0 flex items-center gap-x-1 text-xs whitespace-nowrap">
                                        <span aria-hidden="true" class="size-2 flex-none rounded-full" :class="item.colorClass" />
                                        <span>{{ item.label }}</span>
                                        <span>{{ item.value }}</span>
                                    </li>
                                </ul>
                            </dd>
                        </template>
                    </dl>
                </div>
            </template>
            <p v-else class="text-muted">{{ t(TEXT, `${itemSubject}.pending.text`) }}</p>
        </StudioDocumentSection>

        <slot />
    </StudioDocumentPanel>
</template>
