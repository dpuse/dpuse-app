<script setup lang="ts">
// ── Template Notes ─ TODO: Revisit later. These belong beside their elements in the template, but a comment at the
// template's root breaks the fade between route views in development: Vue never reports the old view as gone, so the
// next one never appears. Production builds strip comments, so only development is affected.
// - List error notice: covers the region, because without the list there is nothing to choose from. An item's error
//   covers only the detail, so the list stays usable.
// - Held store message: covers the region too, because nothing in a store another tab has can be listed or read.

// ── External Dependencies & Registrations
import type { ColumnDef } from '@tanstack/vue-table';
import {
    ArrowLeftRightIcon,
    ArrowLeftToLineIcon,
    ArrowRightToLineIcon,
    BanIcon,
    BracesIcon,
    CheckIcon,
    ChevronDownIcon,
    CircleAlertIcon,
    CircleOffIcon,
    CircleStopIcon,
    DatabaseIcon,
    DiffIcon,
    EllipsisIcon,
    FileIcon,
    FileTextIcon,
    FolderIcon,
    FoldHorizontalIcon,
    InfoIcon,
    LanguagesIcon,
    ListTreeIcon,
    MinusIcon,
    MoveRightIcon,
    PlusIcon,
    RefreshCwIcon,
    ScanTextIcon,
    SeparatorVerticalIcon,
    SheetIcon,
    TextIcon,
    TriangleAlertIcon
} from '@lucide/vue';
import { BAR_CELL_CLASSES, BAR_CLASSES, SEGMENT_GROUP_CLASSES } from '@/components/ui/action/action';
import { type Component, type ComponentPublicInstance, computed, markRaw, nextTick, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { until, useConfirmDialog, useElementSize } from '@vueuse/core';
import { useRoute, useRouter } from 'vue-router';

// ── DPUse Framework
import {
    AppError,
    canParserUseSetting,
    constructOtherValueDelimiterId,
    DATA_FORMAT_CONFIGS,
    DEFAULT_DELIMITED_TEXT_READING_CONFIG,
    findStoreErrorId,
    findValueDelimiterIssue,
    formatNumberAsDecimalNumber,
    formatNumberAsStorageSize,
    getEncodingTypeConfigs,
    isCharacterTooLong,
    isLocalFolderAccessSupported,
    isOtherValueDelimiterId,
    listParserToolConfigs,
    listValueDelimiterCharacters,
    localiseConfigs,
    removeLocalFolder,
    resolveDelimitedTextReadingConfig,
    resolveParserToolConfig,
    VALUE_DELIMITER_CONFIGS
} from '@dpuse/dpuse-shared';
import type {
    AuditObjectContentResult,
    ClassifyPreviewValuesOptions,
    ColumnAuditConfig,
    ConnectionConfig,
    ConnectionNodeConfig,
    ContentAuditConfig,
    DataFormatId,
    DataFormatSourceId,
    DataViewConfig,
    DateOrderId,
    DecimalSeparatorId,
    DelimitedTextReadingConfig,
    DelimitedTextSettingId,
    EncodingDetectionConfig,
    EncodingSourceId,
    ListNodesOptions,
    ListNodesResult,
    LocalisedConfig,
    PreviewObjectOptions,
    PreviewObjectResult,
    PreviewValueStateId,
    ReadingChoiceConfig,
    ReadingConfig,
    RecordDelimiterId,
    RecountPreviewColumnsOptions,
    SampleIssue,
    SampleIssueSeverityId,
    StructureIndex,
    StructurePath,
    ToolConfig,
    ValueDelimiterId
} from '@dpuse/dpuse-shared';

// ── Local Framework
import type { Action } from '@/components/ui/config/configCard';
import { applyPreviewHeaders } from './_previewHeaders';
import { assertDefined } from '@/utilities/index.ts';
import type { AuditChoice } from './AuditMenu.vue';
import AuditMenu from './AuditMenu.vue';
import { changeDataView } from '@/features/studio/dataViews/_state/dataViewDraft';
import { constructValueDelimiterLabel } from '@/features/studio/dataViews/_components/readingLabels';
import type { DataSource } from '@/composables/useDataWindow';
import { establishEngineWorker } from '@/services/engine';
import { getColumnTypeIcon } from '@/features/studio/dataViews/_columns/columnTypeIcons';
import { GRID_DETAIL_MASTER_LIST_WIDTH } from '@/components/ui/grid/gridDetail';
import { ignoreReportedNavigationFailure } from '@/router';
import { renderMarkdown } from '@/services/useMarkedTool';
import { selectShownEncodingCandidates } from '@/features/studio/dataViews/_components/encodingCandidates';
import { TEXT } from './SelectItemPanel_.json';
import { useItemAudit } from './useItemAudit';
import { useItemStepTrail } from '@/features/studio/dataViews/_state/itemStepTrail';
import { abortConnectionRequest, connectorHasAction, createConnectionFolder, dropConnectionNode } from './_fileActions';
import { addPickedLocalFolder, findAccessNeededFolderName, LOCAL_FILES_CONNECTOR_ID, requestLocalFolderAccessByName } from '@/features/studio/dataViews/_localFolders';
import { type AppFailure, raiseAppFailure, raiseFailure } from '@/state/errors';
import {
    applyPreviewColumnType,
    applyPreviewColumnTypes,
    applyPreviewDateOrder,
    applyPreviewDateOrders,
    applyPreviewDecimalSeparator,
    applyPreviewDecimalSeparators,
    applyPreviewNullWordChoice,
    applyPreviewNullWordChoices,
    CHOOSABLE_COLUMN_TYPES,
    constructColumnEnding,
    constructDecimalPadding,
    type DetectedColumnType
} from './_previewColumnTypes';
import { areItemColumnsUnchanged, type ItemColumns } from '@/features/studio/dataViews/_components/itemChange';
import { AUTO_OPTION_ID, DEFAULT_OPTION_ID, NONE_OPTION_ID, OTHER_OPTION_ID } from './_readOptionIds';
import {
    type ChosenBlankValues,
    type ChosenColumnTypes,
    type ChosenDateOrders,
    type ChosenDecimalSeparators,
    type ChosenIgnoredColumns,
    type ChosenNullWords,
    constructAppliedReading,
    constructChosenBlankValues,
    constructChosenColumnTypes,
    constructChosenDateOrders,
    constructChosenDecimalSeparators,
    constructChosenIgnoredColumns,
    constructChosenNullWords,
    constructColumnChoiceConfigs,
    constructColumnTypeId,
    constructDataTypeCellClass,
    constructItemReading,
    constructPreviewContentAuditConfig,
    constructSampleConfig,
    isDerivedColumn,
    type ItemReading
} from '@/features/studio/dataViews/_state/dataViewColumns';
import {
    type ColumnFacts,
    constructColumnFacts,
    constructColumnTypeLabel,
    constructColumnValueCounts,
    constructDataTypeLabel,
    constructPreviewColumnRows,
    countChosenTypeMisfits,
    PREVIEW_COLUMN_MARKS_WIDTH_PX
} from '@/features/studio/dataViews/_columns/previewColumnRows';
import { combineIssues, constructIssueLabels } from '@/features/studio/dataViews/_components/issueLabels';
import { constructDataFormatLabel, constructRecordDelimiterLabel, constructTypedTextLabel } from '@/features/studio/dataViews/_components/readingLabels';
import { constructDataViewConnection, constructItemPath } from '@/features/studio/dataViews/_state/dataViewSummary';
import { constructFittedColumnWidth, HEADER_TAB_INSET_PX } from '@/components/ui/table/tableColumnWidth';
import { DATA_FORMAT_ICON_CONFIGS, type DataFormatIconConfig } from '@/features/studio/dataViews/_components/dataFormatIcons';
import { DATA_VIEW_ADD_ACTION_ID, DATA_VIEW_SCROLL_ACTIONS_ID, DATA_VIEW_STEP_ACTION_ID, useCurrentDataView } from '@/features/studio/dataViews/_state/dataViews';
import { type DataViewStoreConfig, INVESTIGATE_STORE_CONNECTOR_ID } from '@/features/studio/dataViews/_state/dataViewStore';
import { type DecoderLoadStateId, decoderLoadStateId, recordDecoderLoaded, trackDecoderRead } from './_decoderLoad';
import { findConnectionLocalisedConfig, toolConfigs } from '@/state/configs';
import { formatElapsedDuration, formatFinishedDuration, formatStatusPercentage } from '@/features/studio/dataViews/_components/_statusBar';
import { holdStore, isStoreConnection, openStore, storeTakeover } from '@/services/storeUse';
import { isDataViewLoaded, listDataViewStoreConfigs, parseDataViewSampleRecords, resolveStoreConnectorId } from '@/features/studio/dataViews/_state/dataViewStore';
import { localeId, t } from '@/state/locale';
import { renameConnectionNode, writeConnectionFile } from './_fileActions';
import { useItemChange, wasItemRefreshRequested } from '@/features/studio/dataViews/_components/itemChange';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import AddFilesDialog from './AddFilesDialog.vue';
import BusyBar from '@/components/ui/BusyBar.vue';
import CharacterIcon from './CharacterIcon.vue';
import ColumnDetail from '@/features/studio/dataViews/_columns/ColumnDetail.vue';
import ColumnSearch from '@/features/studio/dataViews/_columns/ColumnSearch.vue';
import type { ColumnSearchOption } from '@/features/studio/dataViews/_columns/ColumnSearch.vue';
import ColumnTabMarks from '@/features/studio/dataViews/_columns/ColumnTabMarks.vue';
import ColumnValueBar from '@/features/studio/dataViews/_columns/ColumnValueBar.vue';
import ConfigCard from '@/components/ui/config/ConfigCard.vue';
import ConfigIcon from '@/components/ui/config/ConfigIcon.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import DataViewDocument from '@/features/studio/dataViews/_components/DataViewDocument.vue';
import EncodingDialog from './EncodingDialog.vue';
import type { EncodingPreview } from './EncodingDialog.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import GridDetailPanel from '@/components/ui/grid/GridDetailPanel.vue';
import HeadersIcon from './HeadersIcon.vue';
import ItemChangedNotice from '@/features/studio/dataViews/_components/ItemChangedNotice.vue';
import { Menu } from '@/components/ui/menu';
import PillSegment from '@/components/ui/action/PillSegment.vue';
import type { ReadingOptionsChanges } from './ReadingOptionsDialog.vue';
import ReadingOptionsDialog from './ReadingOptionsDialog.vue';
import RecordDelimiterIcon from '@/features/studio/dataViews/_components/RecordDelimiterIcon.vue';
import RenameNodeDialog from './RenameNodeDialog.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';
import ScrollEndButtons from '@/components/ui/scroll/ScrollEndButtons.vue';
import SegmentButton from '@/components/ui/action/SegmentButton.vue';
import SelectInput from '@/components/ui/SelectInput.vue';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import SelectPlaceholder from '@/components/ui/placeholder/SelectPlaceholder.vue';
import StatusBar from '@/features/studio/dataViews/_components/StatusBar.vue';
import StructureTree from './StructureTree.vue';
import Table from '@/components/ui/table/Table.vue';
import type { TableFeatureSet } from '@/components/ui/table/tableFeatures';
import type { TaskConfig } from '@/components/ui/taskBar';
import TextInput from '@/components/ui/text/TextInput.vue';
import ValueDelimiterIcon from './ValueDelimiterIcon.vue';
import TextViewer, { type LineHighlightId } from '@/components/ui/text/TextViewer.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface PreviewTab {
    icon: Component;
    id: PreviewTabId;
    labelKey: keyof typeof TEXT;
}

type PreviewTabId = 'table' | 'structure' | 'text' | 'details';

// A read setting shown as text, for an item whose source says how it is read.
type DataFormatGroupId = 'binary' | 'document' | 'spreadsheet' | 'text';

interface FixedReadSetting {
    icon: Component;
    iconProps?: Record<string, unknown>;
    id: ReadChoiceId; // The choice whose place the setting takes in the toolbar.
    labelKey: keyof typeof TEXT; // Read out before the value, because the icon alone does not name the setting.
    value: string;
}

interface FormatSupport {
    ariaKey: keyof typeof TEXT;
    colorClass: string;
    icon?: Component; // Shown when the format has no icon of its own in the toolbar.
    id: FormatSupportId;
}

type FormatSupportId = 'supported' | 'planned' | 'unsupported';

interface PreviewToolbarStage {
    auditStatusIsShort: boolean;
    foldedReadChoiceCount: number; // How many of the toolbar's read choices, counted from its right, are left out of it. The reading options dialog has them all.
    previewTabsAreFolded: boolean;
    readChoiceValuesAreHidden: boolean;
}

type ReadChoiceId = 'encoding' | 'format' | 'headers' | 'previewAgain' | 'valueDelimiter';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Preview Tabs ─ Ways to show the item. Only data has a table of records and of columns to show. Only a nested
// format, such as JSON, has a structure to choose the table from, so its tab comes first. It always shows, disabled for
// any other format, so the tabs stay in the same places.
const PREVIEW_TABS: PreviewTab[] = [
    { icon: markRaw(ListTreeIcon), id: 'structure', labelKey: 'tab.structure.label' },
    { icon: markRaw(SheetIcon), id: 'table', labelKey: 'tab.table.label' },
    { icon: markRaw(TextIcon), id: 'text', labelKey: 'tab.text.label' },
    { icon: markRaw(InfoIcon), id: 'details', labelKey: 'tab.details.label' }
];

// ── Data Formats ─ The formats the app can read today. Delimited text, JSON and JSON Lines are data. Markdown is a
// document, so it is not parsed and its table tab is disabled. The other planned formats wait for their own reader, so
// they show as text and cannot be selected.
const TEXT_DATA_FORMAT_IDS = new Set<DataFormatId>(DATA_FORMAT_CONFIGS.filter(({ isText }) => isText).map(({ id }) => id));
const DETECTED_ENCODING_OPTION_PREFIX = 'detected:';

const TABLE_DATA_FORMAT_IDS = new Set<DataFormatId>(DATA_FORMAT_CONFIGS.filter(({ isTable }) => isTable).map(({ id }) => id));
const READABLE_DATA_FORMAT_IDS = new Set<DataFormatId>(DATA_FORMAT_CONFIGS.filter(({ supportId }) => supportId === 'supported').map(({ id }) => id)); // Marked as supported in the toolbar, and the formats the user can choose to read an item as data.
const PLANNED_DATA_FORMAT_IDS = new Set<DataFormatId>(DATA_FORMAT_CONFIGS.filter(({ supportId }) => supportId === 'planned').map(({ id }) => id)); // Data the app means to read once each has a reader.
// The kind of file each format is, which the format select groups by. Text has an encoding to choose, a spreadsheet has
// sheets, a binary file says itself how it is read, and a document is not data. Every format but 'unknown' must have one.
const DATA_FORMAT_GROUP_IDS: Record<Exclude<DataFormatId, 'unknown'>, DataFormatGroupId> = {
    arrow: 'binary',
    avro: 'binary',
    dtv: 'text',
    json: 'text',
    jsonl: 'text',
    markdown: 'document',
    ods: 'spreadsheet',
    parquet: 'binary',
    sav: 'binary',
    sqlite: 'binary',
    xlsx: 'spreadsheet',
    xml: 'text'
};
const DATA_FORMAT_GROUPS: { id: DataFormatGroupId; labelKey: keyof typeof TEXT }[] = [
    { id: 'text', labelKey: 'formatGroup.text.label' },
    { id: 'spreadsheet', labelKey: 'formatGroup.spreadsheet.label' },
    { id: 'binary', labelKey: 'formatGroup.binary.label' },
    { id: 'document', labelKey: 'formatGroup.document.label' }
]; // In the order the format select lists the groups.
const STRUCTURED_DATA_FORMAT_IDS = new Set<DataFormatId>(
    DATA_FORMAT_CONFIGS.filter(({ isStructured, supportId }) => isStructured && supportId === 'supported').map(({ id }) => id)
); // Nested formats the app can read, which show their structure.

// ── Format Supports ─ How the toolbar marks the format: readable, planned but with no reader yet, or not data at all.
const FORMAT_SUPPORTS: FormatSupport[] = [
    { ariaKey: 'format.supported.aria', colorClass: 'text-success-text', icon: markRaw(CheckIcon), id: 'supported' },
    { ariaKey: 'format.planned.aria', colorClass: 'text-warning-text', id: 'planned' },
    { ariaKey: 'format.unsupported.aria', colorClass: 'text-danger-text', icon: markRaw(CircleOffIcon), id: 'unsupported' }
];

// ── Issues ─ The wording of the app's own issues. A parser's issues are worded by 'constructIssueLabels'. Each severity
// has its own icon and colour, as status tags do.
const COLUMN_TYPES_RESET_ISSUE_ID = 'columnTypesReset'; // The app's own issue, because a new reading can change the columns the user's choices were for.
const COLUMNS_CHANGED_ISSUE_ID = 'columnsChanged'; // The app's own issue, for a changed item that no longer has the columns the data view read.
const APP_ISSUE_IDS = new Set([COLUMN_TYPES_RESET_ISSUE_ID, COLUMNS_CHANGED_ISSUE_ID]); // Notes about the reading, not records the parser could not read, so an audit does not count them.
const APP_ISSUE_TEXT_KEYS: Partial<Record<string, keyof typeof TEXT>> = {
    [COLUMN_TYPES_RESET_ISSUE_ID]: 'issue.columnTypesReset.text',
    [COLUMNS_CHANGED_ISSUE_ID]: 'issue.columnsChanged.text'
};
const SAMPLE_ISSUE_SEVERITIES: Record<SampleIssueSeverityId, { bandClass: string; colorClass: string; icon: Component; lineHighlightId: LineHighlightId }> = {
    error: { bandClass: 'bg-danger', colorClass: 'text-danger-text', icon: markRaw(CircleAlertIcon), lineHighlightId: 'danger' },
    info: { bandClass: 'bg-info', colorClass: 'text-info-text', icon: markRaw(InfoIcon), lineHighlightId: 'info' },
    warning: { bandClass: 'bg-warning', colorClass: 'text-warning-text', icon: markRaw(TriangleAlertIcon), lineHighlightId: 'warning' }
};
const SAMPLE_ISSUE_SEVERITY_IDS: SampleIssueSeverityId[] = ['error', 'warning', 'info']; // Most serious first.

const ICONV_ENCODING_IDS = new Set<string>(
    getEncodingTypeConfigs()
        .filter(({ iconvLiteDecoderId, textDecoderId }) => textDecoderId == null && iconvLiteDecoderId != null)
        .map(({ id }) => id)
); // The encodings the browser has no decoder for, which iconv reads. Each is tagged in the encoding select and the compare dialog with whether the decoder tool is loaded.
const DECODER_LOAD_TEXT_KEYS: Record<DecoderLoadStateId, keyof typeof TEXT> = {
    loaded: 'encoding.decoder.loaded.text',
    loading: 'encoding.decoder.loading.text',
    notLoaded: 'encoding.decoder.notLoaded.text'
};
const HEADERS_OPTION_IDS = { no: 'no', yes: 'yes' }; // The headers select's other values.
const CONTAINER_FILE_TYPE_EXTENSIONS = new Set(['cfb']); // Detected types that only name a container, e.g. a legacy Excel or Word file, so the item's own extension names it better.

// useDataWindow's retry-with-backoff (~900ms total) is tuned for transient blips, not a cold app boot — on a fresh
// deploy in particular, downloading new bundles, waking configMonitor/accountMonitor's Durable Objects, and then
// resolving the active connection via the data view's own engine round-trip can easily take longer than that. So instead of a short fixed retry, wait directly on the value itself.
// Deciding whether the connection has genuinely disappeared (vs. just not resolved yet) is DataViewsLayout's
// job, not this function's — it redirects away (unmounting this component) once that's confirmed, so this only
// needs a generous timeout as a last-resort bail-out for the case where neither ever happens.
const ACTIVE_CONNECTION_CONFIG_WAIT_TIMEOUT_MS = 20_000;
// The preview grows with the audit up to this size, because it is held in memory and saved with the data view. Anything
// beyond it is only audited.
const PREVIEW_BYTE_LIMIT = 64_000;
const AUDIT_BYTE_LIMITS = [PREVIEW_BYTE_LIMIT, 1_000_000, 10_000_000, 100_000_000]; // Decimal, as sizes are shown, so each reads as a round number.
const MINIMUM_FITTED_PREVIEW_COLUMN_WIDTH_PX = 72; // A column of short values with a short label stays wide enough to click its type icon and name.
const MINIMUM_PREVIEW_COLUMN_WIDTH_PX = 72; // Keeps the header's type icon and the start of its name in view.
const PREVIEW_INVALID_ICON_WIDTH_PX = 20; // The icon beside an invalid value: 14px and the cell's 'gap-x-1.5'.
const PREVIEW_SCROLL_PADDING_BOTTOM = 'calc(var(--vertical-scroll-bottom-screen-inset) - var(--status-bar-height))'; // The usual room after the last row, less the status bar's height, because the preview already ends above it.

// ── Quotes ─ The quote and escape characters offered. Each list's first option is the one every parser reads with
// when the user chooses nothing.
// 'mark' is the character an option reads with, drawn as its icon. An escape character the same as the quote is drawn
// as two quotes, because that is how a quote inside a quoted value is then written.
const BACKSLASH_OPTION_ID = 'backslash';
const QUOTE_OPTIONS: { id: string; labelKey: keyof typeof TEXT; mark?: string }[] = [
    { id: DEFAULT_OPTION_ID, labelKey: 'quote.option.default.label', mark: '"' },
    { id: 'single', labelKey: 'quote.option.single.label', mark: "'" },
    { id: NONE_OPTION_ID, labelKey: 'quote.option.none.label' }
];
// 'closedLabelKey' is a shorter label for the closed select, where the whole label does not fit beside its field.
const ESCAPE_OPTIONS: { closedLabelKey?: keyof typeof TEXT; id: string; labelKey: keyof typeof TEXT; mark?: string }[] = [
    { closedLabelKey: 'escape.option.defaultClosed.label', id: DEFAULT_OPTION_ID, labelKey: 'escape.option.default.label', mark: '""' },
    { id: BACKSLASH_OPTION_ID, labelKey: 'escape.option.backslash.label', mark: '\\' }
];

// ── Structure ─ The comment characters offered, and whether a record that has fewer or more values than the first is
// kept or left out. Each list's first option is what every parser does when the user chooses nothing. The other uneven
// records options have the ids dpuse-shared gives them. The first comment
// option has no mark, because it stands for no comment character.
const COMMENT_OPTIONS: { id: string; labelKey: keyof typeof TEXT; mark?: string }[] = [
    { id: DEFAULT_OPTION_ID, labelKey: 'commentLines.option.default.label' },
    { id: 'hash', labelKey: 'commentLines.option.hash.label', mark: '#' }
];
const UNEVEN_RECORDS_OPTIONS: { icon: Component; id: string; labelKey: keyof typeof TEXT }[] = [
    { icon: TriangleAlertIcon, id: DEFAULT_OPTION_ID, labelKey: 'unevenRecords.option.default.label' },
    { icon: MinusIcon, id: 'skipShorter', labelKey: 'unevenRecords.option.skipShorter.label' },
    { icon: PlusIcon, id: 'skipLonger', labelKey: 'unevenRecords.option.skipLonger.label' },
    { icon: DiffIcon, id: 'skipBoth', labelKey: 'unevenRecords.option.skipBoth.label' }
];

// ── Values ─ Which spaces around a value are left out. The first option is what every parser does when the user
// chooses nothing. An arrow points the way a value moves once the spaces before or after it are gone.
const TRIM_SPACES_OPTIONS: { icon: Component; id: string; labelKey: keyof typeof TEXT }[] = [
    { icon: BanIcon, id: DEFAULT_OPTION_ID, labelKey: 'trimSpaces.option.default.label' },
    { icon: FoldHorizontalIcon, id: 'both', labelKey: 'trimSpaces.option.both.label' },
    { icon: ArrowLeftToLineIcon, id: 'start', labelKey: 'trimSpaces.option.start.label' },
    { icon: ArrowRightToLineIcon, id: 'end', labelKey: 'trimSpaces.option.end.label' }
];

// ── Shared Ids ─ The id dpuse-shared gives each uneven records and trim spaces option, which a request and a saved data
// view carry. The first of each is the default, which the dialog knows by its own id.
const UNEVEN_RECORDS_ID_OPTIONS: { optionId: string; unevenRecordsId: DelimitedTextReadingConfig['unevenRecordsId'] }[] = [
    { optionId: DEFAULT_OPTION_ID, unevenRecordsId: 'keep' },
    { optionId: 'skipShorter', unevenRecordsId: 'skipShorter' },
    { optionId: 'skipLonger', unevenRecordsId: 'skipLonger' },
    { optionId: 'skipBoth', unevenRecordsId: 'skipBoth' }
];
const TRIM_SPACES_ID_OPTIONS: { optionId: string; trimSpacesId: DelimitedTextReadingConfig['trimSpacesId'] }[] = [
    { optionId: DEFAULT_OPTION_ID, trimSpacesId: 'none' },
    { optionId: 'both', trimSpacesId: 'both' },
    { optionId: 'start', trimSpacesId: 'start' },
    { optionId: 'end', trimSpacesId: 'end' }
];

// ── Record Delimiters ─ The ones offered, most common first. Each option has a plain id, because a line ending is no
// id for a select's option. 'name' is the standard abbreviation, the same in every language. The closed select shows
// it in place of the whole label, which is too long for the half a row the select has.
const RECORD_DELIMITER_OPTIONS: { id: string; name: string; recordDelimiterId: RecordDelimiterId }[] = [
    { id: 'lf', name: 'LF', recordDelimiterId: '\n' },
    { id: 'crlf', name: 'CRLF', recordDelimiterId: '\r\n' },
    { id: 'cr', name: 'CR', recordDelimiterId: '\r' }
];

// ── Toolbar Stages ─ The toolbar is one row, so as it runs short of room it gives some up, a step at a time. First
// the format's name truncates, down to a few letters. Then the values go, leaving the icons, the audit status
// shortens and the tabs fold into a menu. Last the read choices leave the row, one at a time from the right, so the
// choices changed most stay in it longest. The reading options dialog has every choice, so none is out of reach. The first stage that fits is shown, measured rather
// than set by width, because what fits depends on the values and the language.
const READ_CHOICE_IDS: ReadChoiceId[] = ['format', 'encoding', 'valueDelimiter', 'headers', 'previewAgain']; // In the toolbar's order.
const PREVIEW_TOOLBAR_STAGES: PreviewToolbarStage[] = [
    { auditStatusIsShort: false, foldedReadChoiceCount: 0, previewTabsAreFolded: false, readChoiceValuesAreHidden: false },
    { auditStatusIsShort: false, foldedReadChoiceCount: 0, previewTabsAreFolded: false, readChoiceValuesAreHidden: true },
    { auditStatusIsShort: true, foldedReadChoiceCount: 0, previewTabsAreFolded: false, readChoiceValuesAreHidden: true },
    { auditStatusIsShort: true, foldedReadChoiceCount: 0, previewTabsAreFolded: true, readChoiceValuesAreHidden: true },
    ...READ_CHOICE_IDS.map((_, index) => ({ auditStatusIsShort: true, foldedReadChoiceCount: index + 1, previewTabsAreFolded: true, readChoiceValuesAreHidden: true }))
];

// Local Files reads folders on the user's computer, which only Chromium browsers can open. A browser can't gain a folder
// picker while the page is open, so support is checked once.
const CAN_OPEN_LOCAL_FOLDERS = isLocalFolderAccessSupported();

// ── Value Tints ─ Each a layer inset from the cell's edges, so neighbouring marked values stay apart and nothing in the cell
// moves. Red is the strongest, because only an invalid value is a problem. Blank, empty and null take the colours of the
// header's value bar.
const VALUE_TINT_CLASSES: Partial<Record<PreviewValueStateId, string>> = {
    blank: 'before:pointer-events-none before:absolute before:inset-0.5 before:rounded-sm before:bg-blank-tint',
    empty: 'before:pointer-events-none before:absolute before:inset-0.5 before:rounded-sm before:bg-empty-tint',
    invalid: 'before:pointer-events-none before:absolute before:inset-0.5 before:rounded-sm before:bg-invalid-tint',
    null: 'before:pointer-events-none before:absolute before:inset-0.5 before:rounded-sm before:bg-null-tint'
};
const VALUE_TITLE_KEYS: Partial<Record<PreviewValueStateId, keyof typeof TEXT>> = {
    blank: 'value.blank.aria',
    empty: 'value.empty.aria',
    invalid: 'value.invalid.text',
    null: 'value.null.aria'
};

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { taskLocalisedConfig } = defineProps<{ taskLocalisedConfig: LocalisedConfig<TaskConfig> }>();

const emit = defineEmits<{
    'task-completed': [taskLocalisedConfig: LocalisedConfig<TaskConfig>];
}>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const activeConnectionObjectConfig = shallowRef<ConnectionNodeConfig | undefined>();

// ── Failures ─ A folder that cannot be listed leaves nothing to choose from, so its failure covers the panel. An item
// that cannot be previewed or read only fails that item, so its failure covers the detail and the list stays usable.
const listFailure = shallowRef<AppFailure | undefined>();
const listAttempt = ref(0); // Bumped on retry, which rebuilds the data source and makes the window fetch again.
const itemFailure = shallowRef<AppFailure | undefined>();
const itemAttempt = ref(0); // Bumped on retry, which previews the same item again.

// ── Held Store ─ A connection that is a store, such as SQLite, can be open in another tab or window, which then has it
// alone. Using it here closes it there, which loses the records loaded there but not saved, so the user is asked first.
const storeIsHeldElsewhere = ref(false);
const { cancel: cancelTakeOver, confirm: confirmTakeOver, isRevealed: takeOverConfirmIsOpen, reveal: revealTakeOverConfirm } = useConfirmDialog();

// ── Files ─ A connection whose connector can write files, such as Browser Files, takes new files and folders, and the
// files and folders in its list can be renamed and deleted.
const addFilesDialogIsOpen = ref(false);
const renamingNodeConfig = shallowRef<ConnectionNodeConfig>();
const deletingNodeConfig = shallowRef<ConnectionNodeConfig>();
const { cancel: cancelDeleteNode, confirm: confirmDeleteNode, isRevealed: deleteNodeConfirmIsOpen, reveal: revealDeleteNodeConfirm } = useConfirmDialog();

// ── Local Folders ─ The browser can forget the user's permission to read a folder, e.g. once the tab is closed. Only a
// click can ask for it again, so the panel shows the folder's name with a button that asks, then retries what failed.
const accessNeeded = shallowRef<{ folderName: string; retry: (() => void) | undefined }>();
const removingFolderConfig = shallowRef<ConnectionNodeConfig>();
const { cancel: cancelRemoveFolder, confirm: confirmRemoveFolder, isRevealed: removeFolderConfirmIsOpen, reveal: revealRemoveFolderConfirm } = useConfirmDialog();

const currentFolderNodes = shallowRef<ConnectionNodeConfig[]>([]);

const currentFolderPath = ref('');

const previewRequestId = ref(0);
const valueStateRequestId = ref(0);
const selectedColumnIndex = ref<number>(); // The column whose detail is showing over the table.
const previewTableComponent = useTemplateRef<{ scrollColumnIntoView: (columnId: string) => void }>('previewTable'); // Typed by what it exposes, because 'Table' is generic.
const activeItemReading = shallowRef<ItemReading>(); // Goes into the draft with the item.
const activeContentAuditConfig = shallowRef<ContentAuditConfig>(); // What the latest audit found, starting from what opening the item read. Its columns are as detected, before any choice of the user's.
const readingIsChanged = ref(false); // The user changed the item or how it is read. Opening the step, or a preview arriving, does not count.

// ── Read Choices ─ How the user chose to read the item, in place of what the preview detected. A saved item opens with
// its saved choices, and any other item starts with none. What was detected is kept apart and saved unchanged, so the
// selects' Auto option always names what detection found.
const selectedDataFormatId = ref<DataFormatId>();
const selectedEncodingId = ref<string>();
const encodingDialogIsOpen = ref(false);
const readingOptionsDialogIsOpen = ref(false);
const selectedParserId = ref<string>(); // The config id of the tool chosen to read the item.
const selectedValueDelimiterId = ref<ValueDelimiterId>();
const draftOtherValueDelimiter = ref(''); // The delimiter being typed, applied on Enter or on leaving the field.
const otherValueDelimiterIsShown = ref(false); // 'Other…' was chosen, so its field shows before anything is typed.
// ── Delimited Text Settings ─ Each is held as the reading options dialog shows it: an option's id, and the text typed
// for 'Other…'. 'chosenDelimitedTextReadingConfig' turns them into what the preview, the audit and the load read with.
const selectedRecordDelimiterOptionId = ref(AUTO_OPTION_ID);
const otherRecordDelimiterText = ref(''); // The record delimiter typed for 'Other…'.
const selectedQuoteOptionId = ref(DEFAULT_OPTION_ID);
const otherQuoteText = ref(''); // The quote character typed for 'Other…'.
const selectedEscapeOptionId = ref(DEFAULT_OPTION_ID);
const otherEscapeText = ref(''); // The escape character typed for 'Other…'.
const hasRelaxedQuotes = ref(false);
const skippedLineCount = ref(0);
const selectedCommentOptionId = ref(DEFAULT_OPTION_ID);
const otherCommentText = ref(''); // The comment character typed for 'Other…'.
const selectedUnevenRecordsOptionId = ref(DEFAULT_OPTION_ID);
const shouldSkipEmptyLines = ref(false);
const shouldSkipEmptyRecords = ref(false);
const selectedTrimSpacesOptionId = ref(DEFAULT_OPTION_ID);
const recordLimit = ref(0); // 0 for every record.
const maxRecordLength = ref(0); // 0 for no limit.
const selectedHasHeaders = ref<boolean>();
const selectedStructurePath = shallowRef<StructurePath>(); // The part of a nested item the user chose to read as the table.
const detectedDataFormatId = ref<DataFormatId>();
const detectedEncodingId = ref<string>();
const detectedEncodingIsAssumed = ref(false);
const detectedValueDelimiterId = ref<ValueDelimiterId>();
const detectedHasHeaders = ref<boolean>();
const detectedReadingConfig = shallowRef<ReadingConfig>(); // The latest preview's detection, saved as the data view's reading.
const detectedEncodingCandidates = shallowRef<EncodingDetectionConfig[]>(); // Every encoding detected, from a preview or from the saved reading of an item opened without one.
const detectedStructureIndex = shallowRef<StructureIndex>(); // Only from a preview, so a saved item opened without one has none.

// ── Column Types ─ The type, date order and decimal separator the user chose for a column, by its id in the table,
// which is its position. Cleared by every new reading. What was detected is kept apart, so Auto can return to it.
const selectedColumnTypes = ref<ChosenColumnTypes>({});
const selectedDateOrders = ref<ChosenDateOrders>({});
const selectedDecimalSeparators = ref<ChosenDecimalSeparators>({});
const selectedNullWords = ref<ChosenNullWords>({});
const selectedBlankValues = ref<ChosenBlankValues>({});
const selectedIgnoredColumns = ref<ChosenIgnoredColumns>({});
const detectedColumnTypes = shallowRef<DetectedColumnType[]>([]);

// ── Preview Tabs ─ Tabs and their panel reference each other by id, which must be unique on the page. In a narrow
// toolbar the tabs fold into a menu.
const elementIdPrefix = useId();
const currentPreviewTabId = ref<PreviewTabId>('table');
const textViewerComponent = useTemplateRef<InstanceType<typeof TextViewer>>('textViewer');

// ── Toolbar ─ Folds by its own width rather than the screen's, because the panel beside the list can be narrow on any
// screen.
const previewToolbarElement = useTemplateRef<HTMLDivElement>('previewToolbar');
const otherValueDelimiterComponent = useTemplateRef<ComponentPublicInstance>('otherValueDelimiter');
const { width: previewToolbarWidth } = useElementSize(previewToolbarElement);
const previewToolbarStageIndex = ref(0);
const previewToolbarFitId = ref(0); // Counts fits, so a fit that a newer one overtook stops.

const previewIsPending = ref(false); // The preview table is empty until the engine answers, which reads as an empty item unless the wait is shown.
const hasLastPreviewSucceeded = ref(false); // Whether the last preview to finish loaded, so the Audit button stays in place while the next item loads.
const previewTableColumnDefinitions = shallowRef<ColumnDef<TableFeatureSet, Record<string, string | null>>[]>([]);
const previewTableDataSource = shallowRef<DataSource<Record<string, string | null>>>({
    rowCount: 0,
    getRows: (): Promise<{ rows: Record<string, string | null>[] }> => Promise.resolve({ rows: [] })
});

const route = useRoute();
const router = useRouter();

// ── Data View
const { data: dataViewConfig, draftIsCurrent } = useCurrentDataView(() => route.params.dataViewId);

// ── Audit
const { abortAudit, auditedByteCount, auditedRecordCount, auditElapsedDuration, auditIsRunning, auditTotalRecordCount, startAudit, stopAudit } = useItemAudit(
    constructEditedDataViewConfig,
    handleItemAudited,
    areHeadersChosen,
    handleStoreHeldElsewhere,
    handleAccessNeeded
);

// ── Item Change ─ Whether the data view's item has changed in its source since the data view last read it.
const { currentItemConfig, ignoreItemChange, itemChangedAt, itemChangeId, itemChangeIsShown } = useItemChange(dataViewConfig);
const itemRefreshIsRequested = ref(wasItemRefreshRequested()); // Chosen on Explore, and run once the item has been checked.

const text = ref<string | undefined>();

// ── Scrolling
const documentScrollElement = shallowRef<HTMLElement>();

// ── Trail
const gridDetailPanelComponent = useTemplateRef<{ detailPaneIsVisible: boolean; gridPaneIsVisible: boolean; isNarrow: boolean; revealSelectedItem: () => void }>('gridDetailPanel'); // Typed by what it exposes, because 'GridDetailPanel' is generic.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The saved connection, which this step lists the items of. Looked up again from the list, so it follows a change of
// language.
const activeConnectionConfig = computed(() => findConnectionLocalisedConfig(dataViewConfig.value?.connectionId));
const activeDataViewConnection = computed(() => (activeConnectionConfig.value ? constructDataViewConnection(activeConnectionConfig.value, localeId.value) : undefined));
const itemSubject = computed(() => activeConnectionConfig.value?.connectorConfig.itemTypeId ?? 'item');

// ── Files ─ Only a connector that writes files offers the file controls, so a store's tables are never dropped from here.
// Local Files writes nothing, so its pill adds folders at the top instead, and a folder there can be removed from the list.
// The add pill sits under the list, as on the connection list. When the list fills the pane, that spot is under the data
// view's pill, so the add action joins that pill instead.
const filesCanBeAdded = computed(() => connectorHasAction(activeConnectionConfig.value, 'writeObjectContent'));
const connectionReadsLocalFolders = computed(() => activeConnectionConfig.value?.connectorConfig.id === LOCAL_FILES_CONNECTOR_ID);
const foldersCanBeAdded = computed(() => connectionReadsLocalFolders.value && currentFolderPath.value === ''); // Folders are added at the top, which lists them.
const addLabel = computed(() => {
    if (filesCanBeAdded.value) return t(TEXT, 'addFiles.label');
    return foldersCanBeAdded.value ? t(TEXT, 'addFolder.label') : undefined;
});
const addPillIsInActionRow = computed(() => gridDetailPanelComponent.value?.isNarrow === true);
const addPillIsShownInActionRow = computed(() => addLabel.value != null && addPillIsInActionRow.value && gridDetailPanelComponent.value?.gridPaneIsVisible === true);
const currentFolderLabel = computed(() => currentFolderNodes.value.at(-1)?.label ?? activeConnectionConfig.value?.label ?? ''); // Wording names the connector's kind of item, e.g. 'File', and falls back to 'item' until a connection is chosen.
// Only the data view's own item opens from what was saved, so only it can be out of date. Undefined until its source has
// been checked, so 'Preview again' does not flash up while the check runs.
const savedItemChangeId = computed(() => {
    const connectionNodeConfig = activeConnectionObjectConfig.value;
    return connectionNodeConfig != null && isDataViewItem(connectionNodeConfig) ? itemChangeId.value : undefined;
});
const savedItemChangeIsShown = computed(() => savedItemChangeId.value === 'changed' && itemChangeIsShown.value);

// Only a file has text to show, and settings to choose such as its format or encoding. A table or an API endpoint comes
// from an application or a database, which says how it is read and gives its values already typed.
const itemIsFile = computed(() => activeConnectionConfig.value?.connectorConfig.itemTypeId === 'file');

// An item's source can also say how it is read, such as a resource file beside a file. The toolbar then shows the
// settings as text rather than as choices that would change nothing.
const readingIsFixed = computed(() => !itemIsFile.value || activeItemReading.value?.isDeclared === true);

// Every item shows the icon for the connector's kind of item, as the summary row does. A file's real format is only
// known once it is previewed, so its name extension is not used to guess one.
const itemTypeIcon = computed(() => {
    const itemTypeId = activeConnectionConfig.value?.connectorConfig.itemTypeId;
    if (itemTypeId === 'apiEndpoint') return BracesIcon;
    return itemTypeId === 'file' ? FileIcon : SheetIcon;
});

const backLabel = computed(() => currentFolderNodes.value.at(-1)?.label ?? t(TEXT, 'home.label')); // Names the folder the back button returns to.

// ── Preview ─ A file the preview could not read as text says so on the details tab.
const previewIsUnsupported = computed(() => itemIsFile.value && activeItemReading.value != null && !TEXT_DATA_FORMAT_IDS.has(activeItemReading.value.dataFormatId));
const previewIsMarkdown = computed(() => activeItemReading.value?.dataFormatId === 'markdown'); // The text tab shows markdown rendered rather than as source.
const previewIsStructured = computed(() => itemIsFile.value && activeItemReading.value != null && STRUCTURED_DATA_FORMAT_IDS.has(activeItemReading.value.dataFormatId));

const previewFormatText = computed(() => (activeItemReading.value == null ? undefined : constructDataFormatText(activeItemReading.value.dataFormatId)));
const previewFormatIconConfig = computed(() => {
    const dataFormatId = activeItemReading.value?.dataFormatId;
    return dataFormatId == null || dataFormatId === 'unknown' ? undefined : DATA_FORMAT_ICON_CONFIGS[dataFormatId]; // A file the app cannot place shows no data, so it has no format icon.
});
const previewFormatSupport = computed(() => {
    const dataFormatId = activeItemReading.value?.dataFormatId;
    if (dataFormatId == null || dataFormatId === 'markdown' || !itemIsFile.value) return; // Only a file has a format. Markdown is a document, not data, so it is not marked either way.
    let id: FormatSupportId = 'unsupported';
    if (READABLE_DATA_FORMAT_IDS.has(dataFormatId)) id = 'supported';
    else if (PLANNED_DATA_FORMAT_IDS.has(dataFormatId)) id = 'planned';
    return assertDefined(
        FORMAT_SUPPORTS.find((formatSupport) => formatSupport.id === id),
        `Expected a format support with id '${id}'.`
    );
});

// ── Issues ─ Not failures: the preview still holds what was read, so the toolbar, text and details stay usable and the
// user can try another reading. A connector that does not report issues sends none. The band behind the list takes the
// colour of the most serious one. An audit that read past the preview adds the issues it found there. Those the preview
// already found are not listed twice.
const sampleIssues = computed(() => combineIssues(activeItemReading.value?.issues ?? [], activeContentAuditConfig.value?.issues ?? []));
const sampleHasErrorIssue = computed(() => sampleIssues.value.some((issue) => issue.severityId === 'error'));
// An audit keeps only its first issues, so the list says how many more it counted.
const unlistedIssueCount = computed(() => Math.max(0, (activeContentAuditConfig.value?.issueCount ?? 0) - (activeContentAuditConfig.value?.issues.length ?? 0)));
// The lines of the item the text tab holds. An issue past them, from an audit that read further, cannot be shown there.
const previewTextLineCount = computed(() => activeItemReading.value?.text?.split('\n').length ?? 0);
// Each issue says all it can about where it is and what it is. Only a line the text tab holds links to it.
const sampleIssueItems = computed(() =>
    sampleIssues.value.map((issue, index) => {
        const appTextKey = APP_ISSUE_TEXT_KEYS[issue.id];
        const issueLabels = constructIssueLabels(issue);
        return {
            ...SAMPLE_ISSUE_SEVERITIES[issue.severityId],
            ...issueLabels,
            isLineShown: issue.lineNumber != null && issue.lineNumber <= previewTextLineCount.value,
            key: `${String(index)}-${issue.id}`,
            lineNumber: issue.lineNumber,
            severityId: issue.severityId,
            text: appTextKey ? t(TEXT, appTextKey) : issueLabels.text,
            textIsParserMessage: appTextKey == null && issueLabels.textIsParserMessage
        };
    })
);
// A parser's warning on a line is a record it could not read and left out, so the table does not hold it. On the table
// tab those warnings are one line that opens the text, where each is listed beside its highlighted line.
const skippedRecordIssueItems = computed(() => sampleIssueItems.value.filter((issueItem) => issueItem.severityId === 'warning' && issueItem.lineNumber != null));
const skippedRecordsAreSummarised = computed(() => currentPreviewTabId.value === 'table' && skippedRecordIssueItems.value.length > 0);
const listedIssueItems = computed(() =>
    skippedRecordsAreSummarised.value ? sampleIssueItems.value.filter((issueItem) => !skippedRecordIssueItems.value.includes(issueItem)) : sampleIssueItems.value
);
const sampleIssueBandClass = computed(() => {
    const severityId = SAMPLE_ISSUE_SEVERITY_IDS.find((id) => sampleIssues.value.some((issue) => issue.severityId === id));
    return severityId == null ? undefined : SAMPLE_ISSUE_SEVERITIES[severityId].bandClass;
});
// The text tab colours each line an issue names. A line with several issues takes the colour of the most serious.
// Every line an issue covers, from where it starts to where it ends, e.g. all the lines a quote never closed runs over.
const previewLineHighlights = computed(() => {
    const lineHighlights = new Map<number, LineHighlightId>();
    for (const severityId of SAMPLE_ISSUE_SEVERITY_IDS.toReversed()) {
        for (const issue of sampleIssues.value) {
            if (issue.severityId !== severityId || issue.lineNumber == null) continue;
            for (let lineNumber = issue.lineNumber; lineNumber <= (issue.endLineNumber ?? issue.lineNumber); lineNumber++) {
                lineHighlights.set(lineNumber, SAMPLE_ISSUE_SEVERITIES[severityId].lineHighlightId);
            }
        }
    }
    return lineHighlights;
});

// ── Read Options ─ What the toolbar's format and encoding selects offer. Auto comes first, set apart by a line: it
// returns to what detection found, and names it, so a detected value missing from a list, such as a PDF's type, still
// shows. The formats are grouped by the kind of file each is. A format the app has no reader for yet is listed in its
// group but cannot be chosen. Markdown can be, so a file read another way can be shown rendered again.
const dataFormatOptions = computed<SelectOption[]>(() => {
    const options = DATA_FORMAT_GROUPS.flatMap(({ id: groupId, labelKey }) => {
        const groupLabel = t(TEXT, labelKey);
        const groupOptions = DATA_FORMAT_CONFIGS.filter(({ id }) => findDataFormatGroupId(id) === groupId).map(({ id, supportId }): SelectOption => ({
            groupLabel,
            id,
            isDisabled: supportId === 'planned',
            label: constructDataFormatLabel(id)
        }));
        return sortOptionsByLabel(groupOptions);
    });
    const detectedText = detectedDataFormatId.value == null ? undefined : constructDataFormatText(detectedDataFormatId.value);
    return [constructAutoOption(detectedText, false, constructDataFormatSourceText(detectedReadingConfig.value?.dataFormatSourceId)), ...options];
});

// Every encoding, and those that cannot be decoded are disabled and say so. Each shows its code alone, because its
// group label names the language, so the closed select stays short. Auto says how the encoding was found. The best few
// decodable candidates detection found come first, each with its confidence, after any better ones that cannot be
// decoded, so the reader sees why those were passed over. Their ids carry a prefix, because each encoding is also
// listed in its own group below.
const encodingOptions = computed<SelectOption[]>(() => {
    const encodingTypeConfigs = getEncodingTypeConfigs(localeId.value);
    const decodableIds = new Set<string>(encodingTypeConfigs.filter(({ isDecodable }) => isDecodable).map(({ id }) => id));
    const detectedGroupLabel = t(TEXT, 'encodingGroup.detected.label');
    const candidateOptions: SelectOption[] = selectShownEncodingCandidates(detectedEncodingCandidates.value ?? []).map(({ confidenceLevel, id }) => {
        const isDisabled = !decodableIds.has(id);
        const confidence = confidenceLevel == null ? undefined : formatPercent(confidenceLevel);
        let label: string = id;
        if (isDisabled)
            label = confidence == null ? t(TEXT, 'encoding.undecodable.label', { encoding: id }) : t(TEXT, 'encodingCandidate.undecodable.label', { confidence, encoding: id });
        else if (confidence != null) label = t(TEXT, 'encodingCandidate.label', { confidence, encoding: id });
        return { groupLabel: detectedGroupLabel, id: `${DETECTED_ENCODING_OPTION_PREFIX}${id}`, isDisabled, label, ...constructIconvTag(id) };
    });
    const options: SelectOption[] = encodingTypeConfigs.map(({ groupLabel, id, isDecodable }) => ({
        groupLabel,
        id,
        isDisabled: !isDecodable,
        label: isDecodable ? id : t(TEXT, 'encoding.undecodable.label', { encoding: id }),
        ...constructIconvTag(id)
    }));
    const detectedReading = detectedReadingConfig.value;
    const sourceText = constructEncodingSourceText(detectedReading?.encodingSourceId, detectedReading?.encodingConfidenceLevel);
    const autoOption = { ...constructAutoOption(detectedEncodingId.value, detectedEncodingIsAssumed.value, sourceText), ...constructIconvTag(detectedEncodingId.value) };
    return [autoOption, ...candidateOptions, ...options];
});
// The decodable encodings detection found, which each show a sample of the text in the compare dialog.
const sampledEncodingOptionIds = computed(() => {
    const optionIds: string[] = [];
    for (const { id, isDisabled } of encodingOptions.value as { id: string; isDisabled?: boolean }[]) {
        if (isDisabled !== true && id.startsWith(DETECTED_ENCODING_OPTION_PREFIX)) optionIds.push(id);
    }
    return optionIds;
});

// The tools that read the previewed format, and every tool that parses any format. The select lists them all, so the
// user sees what the app can parse, grouped by the format each reads. A parser that does not read the previewed format
// cannot be chosen. The format's default parser is tagged as the default and reads the item until the user chooses
// another. No parser is detected, so the select has no Auto. The select shows for any format that has a parser, even a
// single one, so the parser in use is always seen.
const parserToolConfigs = computed(() => {
    const dataFormatId = activeItemReading.value?.dataFormatId;
    return dataFormatId == null ? [] : localiseConfigs(listParserToolConfigs(toolConfigs.value, dataFormatId), localeId.value);
});
const allParserToolConfigs = computed(() =>
    localiseConfigs(
        toolConfigs.value.filter((toolConfig) => toolConfig.parser != null),
        localeId.value
    )
);
const defaultParserId = computed(() => {
    const dataFormatId = activeItemReading.value?.dataFormatId;
    return dataFormatId == null || parserToolConfigs.value.length === 0 ? undefined : resolveParserToolConfig(toolConfigs.value, dataFormatId).id;
});
const parserOptions = computed<SelectOption[]>(() => {
    const dataFormatId = activeItemReading.value?.dataFormatId;
    if (dataFormatId == null || parserToolConfigs.value.length === 0) return [];
    const defaultTag = t(TEXT, 'default.label');
    const usableParserIds = new Set(parserToolConfigs.value.map(({ id }) => id));
    // Each parser goes under the first format, in the formats' own order, that it reads, so one that reads several is
    // listed once.
    const groupedParserIds = new Set<string>();
    return DATA_FORMAT_CONFIGS.flatMap(({ id: groupDataFormatId }) => {
        const groupToolConfigs = allParserToolConfigs.value.filter(
            (toolConfig) => !groupedParserIds.has(toolConfig.id) && toolConfig.parser?.dataFormatIds.some((id) => id === groupDataFormatId) === true
        );
        for (const { id } of groupToolConfigs) groupedParserIds.add(id);
        const groupLabel = constructDataFormatLabel(groupDataFormatId);
        return sortOptionsByLabel(
            groupToolConfigs.map(({ id, label }): SelectOption => ({ groupLabel, id, isDisabled: !usableParserIds.has(id), label, tag: id === defaultParserId.value ? defaultTag : undefined }))
        );
    });
});
const parserIsChoosable = computed(() => itemIsFile.value && parserToolConfigs.value.length > 0);

// A warning when the text did not decode cleanly, or a chosen encoding could not be used. Otherwise a chosen encoding is
// the user's call, and left on Auto, an encoding the preview only assumed is the one value in doubt.
const encodingSelectTone = computed(() => {
    const itemReading = activeItemReading.value;
    const isChosenUndecodable = selectedEncodingId.value != null && itemReading?.decodedEncodingId != null && itemReading.decodedEncodingId !== selectedEncodingId.value;
    if (isChosenUndecodable || (itemReading?.replacementCharacterCount ?? 0) > 0) return 'warning';
    if (selectedEncodingId.value != null) return 'info';
    return detectedEncodingIsAssumed.value ? 'warning' : undefined;
});

// Delimited text is the only format split by a value delimiter. Auto names the one detected. 'Other…' lets the user type
// one, and once typed it shows what they typed.
const valueDelimiterOptions = computed<SelectOption[]>(() => {
    const detectedId = detectedValueDelimiterId.value;
    const selectedId = selectedValueDelimiterId.value;
    // A line after the last offered delimiter sets 'Other…' apart, as one after Auto sets the offered ones apart.
    const options: SelectOption[] = VALUE_DELIMITER_CONFIGS.map(({ id }, index) => ({
        hasSeparatorAfter: index === VALUE_DELIMITER_CONFIGS.length - 1,
        id,
        label: constructValueDelimiterLabel(id)
    }));
    const otherOption: SelectOption = {
        closedLabel: selectedId != null && isOtherValueDelimiterId(selectedId) ? constructValueDelimiterLabel(selectedId) : undefined,
        id: OTHER_OPTION_ID,
        label: t(TEXT, 'valueDelimiter.option.other.label')
    };
    return [constructAutoOption(detectedId == null ? undefined : constructValueDelimiterLabel(detectedId)), ...options, otherOption];
});
const valueDelimiterIsChoosable = computed(() => !readingIsFixed.value && activeItemReading.value?.dataFormatId === 'dtv');
// The delimiters typed for 'Other…' and in use. Several can only be typed in the reading options dialog.
const selectedOtherValueDelimiterTexts = computed(() => {
    const selectedId = selectedValueDelimiterId.value;
    return selectedId != null && isOtherValueDelimiterId(selectedId) ? listValueDelimiterCharacters(selectedId) : [];
});
// The toolbar's field holds one delimiter. With several in use it is left out, because the select beside it already
// names each of them, and they are changed in the reading options dialog.
const otherValueDelimiterFieldIsShown = computed(
    () => valueDelimiterIsChoosable.value && (otherValueDelimiterIsShown.value || selectedOtherValueDelimiterTexts.value.length === 1)
);

// Each parser declares the value delimiters it can read with: the longest, the characters none may hold, and whether
// several can be used at once. A parser that declares none of these has no limits. Typed delimiters the parser in use
// cannot read with are not read, and the field says why.
// The longest is in bytes, and a character is at least one byte, so the field never needs more characters than that.
const maxValueDelimiterLength = computed(() => findParserToolConfig(resolvedParserId.value)?.parser?.maxValueDelimiterByteLength);
const otherValueDelimiterError = computed(() => {
    const texts = selectedOtherValueDelimiterTexts.value;
    return texts.length === 0 ? undefined : constructOtherValueDelimitersError(texts, resolvedParserId.value);
});
// The typed delimiters the reading options dialog opens on: the ones in use, or else the one typed in the toolbar's field.
const readingOptionsOtherValueDelimiterTexts = computed(() => {
    if (selectedOtherValueDelimiterTexts.value.length > 0) return selectedOtherValueDelimiterTexts.value;
    return draftOtherValueDelimiter.value === '' ? [] : [draftOtherValueDelimiter.value];
});
const previewHeadersAreChoosable = computed(() => !readingIsFixed.value && activeItemReading.value?.dataFormatId === 'dtv' && activeItemReading.value.parsedRecords.length > 0);

// Delimited text is the only format split into records by a delimiter. Auto names the one detected. 'Other…' lets the
// user type one, and once typed it shows what they typed.
const recordDelimiterIsShown = computed(() => activeItemReading.value?.dataFormatId === 'dtv');
const recordDelimiterOptions = computed<SelectOption[]>(() => {
    const detectedId = activeItemReading.value?.recordDelimiterId;
    const detectedName = RECORD_DELIMITER_OPTIONS.find(({ recordDelimiterId }) => recordDelimiterId === detectedId)?.name;
    const typedText = otherRecordDelimiterText.value;
    // A line after the last offered delimiter sets 'Other…' apart, as one after Auto sets the offered ones apart.
    const options: SelectOption[] = RECORD_DELIMITER_OPTIONS.map(({ id, name, recordDelimiterId }, index) => ({
        closedLabel: name,
        hasSeparatorAfter: index === RECORD_DELIMITER_OPTIONS.length - 1,
        id,
        label: constructRecordDelimiterLabel(recordDelimiterId)
    }));
    const otherOption: SelectOption = {
        closedLabel: typedText === '' ? undefined : t(TEXT, 'recordDelimiter.option.typed.label', { text: constructTypedTextLabel(typedText) }),
        id: OTHER_OPTION_ID,
        label: t(TEXT, 'recordDelimiter.option.other.label')
    };
    const autoOption: SelectOption = {
        ...constructAutoOption(detectedId == null ? undefined : constructRecordDelimiterLabel(detectedId)),
        closedLabel: detectedName == null ? undefined : t(TEXT, 'readOption.autoDetected.label', { value: detectedName })
    };
    return [autoOption, ...options, otherOption];
});
const readingOptionsRecordDelimiter = computed(() =>
    recordDelimiterIsShown.value && !readingIsFixed.value ? { optionId: selectedRecordDelimiterOptionId.value, options: recordDelimiterOptions.value } : undefined
);

// Delimited text is the only format with quoted values, so the quote settings are offered where the record delimiter
// is. 'Other…' lets the user type a character, and once typed it shows what they typed.
const readingOptionsQuote = computed(() => {
    if (!recordDelimiterIsShown.value || readingIsFixed.value) return;
    const options = constructTypedChoiceOptions(QUOTE_OPTIONS, otherQuoteText.value, 'quote.option.other.label', 'quote.option.typed.label');
    return { optionId: selectedQuoteOptionId.value, options };
});
const readingOptionsEscape = computed(() => {
    if (!recordDelimiterIsShown.value || readingIsFixed.value) return;
    const options = constructTypedChoiceOptions(ESCAPE_OPTIONS, otherEscapeText.value, 'escape.option.other.label', 'escape.option.typed.label');
    return { optionId: selectedEscapeOptionId.value, options };
});

// Delimited text is the only format read line by line, so the structure settings are offered where the record
// delimiter is.
const readingOptionsCommentLines = computed(() => {
    if (!recordDelimiterIsShown.value || readingIsFixed.value) return;
    const options = constructTypedChoiceOptions(COMMENT_OPTIONS, otherCommentText.value, 'commentLines.option.other.label', 'commentLines.option.typed.label');
    return { optionId: selectedCommentOptionId.value, options };
});
const readingOptionsUnevenRecords = computed(() => {
    if (!recordDelimiterIsShown.value || readingIsFixed.value) return;
    return { optionId: selectedUnevenRecordsOptionId.value, options: UNEVEN_RECORDS_OPTIONS.map(({ id, labelKey }): SelectOption => ({ id, label: t(TEXT, labelKey) })) };
});
const readingOptionsTrimSpaces = computed(() => {
    if (!recordDelimiterIsShown.value || readingIsFixed.value) return;
    return { optionId: selectedTrimSpacesOptionId.value, options: TRIM_SPACES_OPTIONS.map(({ id, labelKey }): SelectOption => ({ id, label: t(TEXT, labelKey) })) };
});

// The format, encoding, value delimiter and headers, in the order of their choices, with the same icons. Only delimited
// text has a value delimiter and headers. Only a file shows them, because a table or an API endpoint is not read as a file.
const fixedReadSettings = computed((): FixedReadSetting[] => {
    const itemReading = activeItemReading.value;
    if (itemReading == null || !readingIsFixed.value || !itemIsFile.value) return [];
    const isDelimitedText = itemReading.dataFormatId === 'dtv';
    const settings: (FixedReadSetting | undefined)[] = [
        previewFormatText.value == null ? undefined : { icon: FileTextIcon, id: 'format', labelKey: 'format.label', value: previewFormatText.value },
        itemReading.encodingId == null ? undefined : { icon: LanguagesIcon, id: 'encoding', labelKey: 'encoding.label', value: itemReading.encodingId },
        !isDelimitedText || itemReading.valueDelimiterId == null
            ? undefined
            : { icon: SeparatorVerticalIcon, id: 'valueDelimiter', labelKey: 'valueDelimiter.label', value: constructValueDelimiterLabel(itemReading.valueDelimiterId) },
        !isDelimitedText || itemReading.hasHeaders == null
            ? undefined
            : {
                  icon: HeadersIcon,
                  iconProps: { hasHeaders: itemReading.hasHeaders },
                  id: 'headers',
                  labelKey: 'hasHeaders.label',
                  value: t(TEXT, itemReading.hasHeaders ? 'hasHeaders.option.yes.label' : 'hasHeaders.option.no.label')
              }
    ];
    return settings.filter((setting) => setting != null);
});
// The parser select sits between them, as it does among the choices.
const fixedReadSettingsBeforeParser = computed(() => fixedReadSettings.value.filter((setting) => setting.id === 'encoding' || setting.id === 'format'));
const fixedReadSettingsAfterParser = computed(() => fixedReadSettings.value.filter((setting) => setting.id !== 'encoding' && setting.id !== 'format'));

// Whether the first record names the columns. Auto names what detection found. Each option names headers in full,
// because a closed select shows only its value, and 'Yes' alone would not say what it is about.
const headersOptions = computed<SelectOption[]>(() => {
    const detectedTextKey = detectedHasHeaders.value === true ? 'hasHeaders.option.yes.label' : 'hasHeaders.option.no.label';
    const detectedText = detectedHasHeaders.value == null ? undefined : t(TEXT, detectedTextKey);
    return [
        constructAutoOption(detectedText),
        { id: HEADERS_OPTION_IDS.yes, label: t(TEXT, 'hasHeaders.option.yes.label') },
        { id: HEADERS_OPTION_IDS.no, label: t(TEXT, 'hasHeaders.option.no.label') }
    ];
});

// The value each select shows: the user's choice, or else what the preview detected. Choosing reads the item again. A
// new format clears the chosen parser, which may not read it, and the chosen value delimiter, which may not apply to it.
const previewDataFormatId = computed({
    get: () => selectedDataFormatId.value ?? AUTO_OPTION_ID,
    set: (dataFormatId: string) => {
        readingIsChanged.value = true;
        selectedDataFormatId.value = dataFormatId === AUTO_OPTION_ID ? undefined : (dataFormatId as DataFormatId); // The other options are all format ids.
        selectedParserId.value = undefined;
        selectedStructurePath.value = undefined;
        selectedValueDelimiterId.value = undefined;
        otherValueDelimiterIsShown.value = false;
        selectedRecordDelimiterOptionId.value = AUTO_OPTION_ID;
        resetQuoteChoices();
        resetStructureChoices();
        resetValueChoices();
    }
});
const previewHasHeaders = computed({
    get: () => activeItemReading.value?.hasHeaders === true,
    set: (hasHeaders: boolean) => {
        readingIsChanged.value = true;
        selectedHasHeaders.value = hasHeaders;
        if (activeItemReading.value == null) return;
        activeItemReading.value = applyPreviewHeaders(activeItemReading.value, hasHeaders);
        showPreviewTable(activeItemReading.value);
        void recountActivePreview(hasHeaders);
    }
});
// Auto goes back to what detection found. The records already read are only shown and counted again.
const previewHeadersId = computed({
    get: () => {
        if (selectedHasHeaders.value == null) return AUTO_OPTION_ID;
        return selectedHasHeaders.value ? HEADERS_OPTION_IDS.yes : HEADERS_OPTION_IDS.no;
    },
    set: (headersId: string) => {
        const isAuto = headersId === AUTO_OPTION_ID;
        previewHasHeaders.value = isAuto ? detectedHasHeaders.value === true : headersId === HEADERS_OPTION_IDS.yes;
        if (isAuto) selectedHasHeaders.value = undefined;
    }
});
// 'Other…' only shows its field. Nothing is read until a delimiter is typed in it.
const previewValueDelimiterId = computed({
    get: () => (otherValueDelimiterFieldIsShown.value || selectedOtherValueDelimiterTexts.value.length > 0 ? OTHER_OPTION_ID : (selectedValueDelimiterId.value ?? AUTO_OPTION_ID)),
    set: (valueDelimiterId: string) => {
        if (valueDelimiterId === OTHER_OPTION_ID) {
            otherValueDelimiterIsShown.value = true;
            void focusOtherValueDelimiter();
            return;
        }
        otherValueDelimiterIsShown.value = false;
        readingIsChanged.value = true;
        selectedValueDelimiterId.value = valueDelimiterId === AUTO_OPTION_ID ? undefined : (valueDelimiterId as ValueDelimiterId); // The other options are all value delimiter ids.
    }
});
// The entry of the encoding in use. A detected encoding is listed twice, under 'Detected' and under its language, and
// only the encoding itself is kept. Its detected entry is the one shown as chosen, because it is listed first and says
// how sure detection was. An encoding that was not detected, or cannot be decoded, has only its language entry.
const encodingOptionId = computed(() => {
    const encodingId = selectedEncodingId.value;
    if (encodingId == null) return AUTO_OPTION_ID;
    const detectedOptionId = `${DETECTED_ENCODING_OPTION_PREFIX}${encodingId}`;
    const options = encodingOptions.value as { id: string; isDisabled?: boolean }[];
    return options.some(({ id, isDisabled }) => isDisabled !== true && id === detectedOptionId) ? detectedOptionId : encodingId;
});
const previewEncodingId = computed({
    get: () => encodingOptionId.value,
    set: (encodingId: string) => {
        readingIsChanged.value = true;
        selectedEncodingId.value = resolveEncodingOptionId(encodingId);
    }
});
const previewParserId = computed({
    get: () => selectedParserId.value ?? defaultParserId.value ?? '',
    set: (parserId: string) => {
        readingIsChanged.value = true;
        selectedParserId.value = parserId === defaultParserId.value ? undefined : parserId; // The default is kept as no choice, so the data view follows the default if it changes.
    }
});
const resolvedParserId = computed(() => selectedParserId.value ?? activeItemReading.value?.parserId); // With no choice, the parser that read the preview, for its icon.

// The delimited text settings as the item is read with them. A setting the parser in use does not take is put back to
// its default, so a choice made under another parser changes nothing. Undefined when every setting is its default.
// Until a preview says which parser reads the item, the settings restored with a saved item are used as they are,
// because they were saved as its parser takes them.
const chosenDelimitedTextReadingConfig = computed(() => {
    const readingConfig = constructDelimitedTextReadingConfig();
    const parserConfig = findParserToolConfig(resolvedParserId.value)?.parser;
    if (parserConfig != null) return resolveDelimitedTextReadingConfig(parserConfig, readingConfig);
    return JSON.stringify(readingConfig) === JSON.stringify(DEFAULT_DELIMITED_TEXT_READING_CONFIG) ? undefined : readingConfig;
});
// The settings as text, so the item is read again only when a setting changes, not each time they are built afresh.
const delimitedTextReadingKey = computed(() => JSON.stringify(chosenDelimitedTextReadingConfig.value ?? null));

// ── Store ─ Where Explore loads the records. A change goes straight into the draft, because nothing is read again. The
// app's default store is tagged as the default, and a data view uses it until the user chooses another.
const storeConfigs = computed(() => listDataViewStoreConfigs()); // With the planned stores, which are listed but cannot be chosen yet.
const storeOptions = computed<SelectOption[]>(() => {
    const defaultTag = t(TEXT, 'default.label');
    return storeConfigs.value.map(({ id, isPlanned, label }) => ({ id, isDisabled: isPlanned, label, tag: id === INVESTIGATE_STORE_CONNECTOR_ID ? defaultTag : undefined }));
});
const storeIsChoosable = computed(() => storeConfigs.value.filter((storeConfig) => !storeConfig.isPlanned).length > 1);

const storeConnectorId = computed(() => resolveStoreConnectorId(dataViewConfig.value)); // With no choice, the default store.
const previewStoreConnectorId = computed({
    get: () => storeConnectorId.value,
    set: (chosenStoreConnectorId: string) => {
        if (dataViewConfig.value == null) return;
        changeDataView({ ...dataViewConfig.value, storeConnectorId: chosenStoreConnectorId === INVESTIGATE_STORE_CONNECTOR_ID ? undefined : chosenStoreConnectorId }); // The default is kept as no choice, so the data view follows the default if it changes.
    }
});

// ── Toolbar
const previewToolbarStage = computed(() => assertDefined(PREVIEW_TOOLBAR_STAGES[previewToolbarStageIndex.value], 'Expected a toolbar stage.'));
const auditStatusIsShort = computed(() => previewToolbarStage.value.auditStatusIsShort);
const readChoiceValuesAreHidden = computed(() => previewToolbarStage.value.readChoiceValuesAreHidden);
const auditLabelIsHidden = computed(() => readChoiceValuesAreHidden.value); // Audit stays in the row when the read choices fold, so it shows its icon alone there too.
const previewAgainIsShown = computed(() => !auditIsRunning.value && !readingIsFixed.value && savedItemChangeId.value === 'unknown');
// The read choices this item has, in the toolbar's order, each as a select or as a fixed setting in the select's place.
// A stage folds the last few of these, so a choice the item does not have never takes a stage.
const shownReadChoiceIds = computed(() => {
    const fixedReadSettingIds = new Set(fixedReadSettings.value.map(({ id }) => id));
    const choiceIsShown: Record<ReadChoiceId, boolean> = {
        encoding: activeItemReading.value?.encodingId != null && !readingIsFixed.value,
        format: previewFormatText.value != null && !readingIsFixed.value,
        headers: previewHeadersAreChoosable.value,
        previewAgain: previewAgainIsShown.value,
        valueDelimiter: valueDelimiterIsChoosable.value
    };
    return READ_CHOICE_IDS.filter((id) => choiceIsShown[id] || fixedReadSettingIds.has(id));
});
const foldedReadChoiceCount = computed(() => Math.min(previewToolbarStage.value.foldedReadChoiceCount, shownReadChoiceIds.value.length));
const readChoiceIsFolded = computed((): Record<ReadChoiceId, boolean> => {
    const foldedIds = new Set(shownReadChoiceIds.value.slice(shownReadChoiceIds.value.length - foldedReadChoiceCount.value));
    return {
        encoding: foldedIds.has('encoding'),
        format: foldedIds.has('format'),
        headers: foldedIds.has('headers'),
        previewAgain: foldedIds.has('previewAgain'),
        valueDelimiter: foldedIds.has('valueDelimiter')
    };
});
const previewTabsAreFolded = computed(() => previewToolbarStage.value.previewTabsAreFolded);
const formatChoiceClass = computed(() => (readChoiceValuesAreHidden.value ? 'flex-none' : 'min-w-22')); // Only the format's name truncates, because its long names still say something when cut short. Every other value and label shows whole or not at all.

// ── Reading Options Dialog ─ Every read choice in one place, each as the toolbar's own select offers it, so the user
// can set several and read the item once. A choice the item does not have is left out. The more options button is
// dimmed when the dialog would be empty, rather than hidden, so the toolbar keeps its shape.
const readingOptionsDataFormat = computed(() =>
    previewFormatText.value == null || readingIsFixed.value ? undefined : { optionId: previewDataFormatId.value, options: dataFormatOptions.value }
);
const readingOptionsEncoding = computed(() =>
    activeItemReading.value?.encodingId == null || readingIsFixed.value ? undefined : { optionId: previewEncodingId.value, options: encodingOptions.value }
);
const readingOptionsValueDelimiter = computed(() =>
    valueDelimiterIsChoosable.value ? { optionId: previewValueDelimiterId.value, options: valueDelimiterOptions.value } : undefined
);
const readingOptionsHeaders = computed(() => (previewHeadersAreChoosable.value ? { optionId: previewHeadersId.value, options: headersOptions.value } : undefined));
const readingOptionsParser = computed(() => (parserIsChoosable.value ? { optionId: previewParserId.value, options: parserOptions.value } : undefined));
const readingOptionsStore = computed(() => (storeIsChoosable.value ? { optionId: previewStoreConnectorId.value, options: storeOptions.value } : undefined));
const readingOptionsFixedSettings = computed(() => fixedReadSettings.value.map(({ labelKey, value }) => ({ label: t(TEXT, labelKey), value })));
const readingOptionsAreAvailable = computed(() => shownReadChoiceIds.value.length > 0 || parserIsChoosable.value || recordDelimiterIsShown.value || storeIsChoosable.value);

// How much of the item has been audited, in one form at every stage, with the running figures and time while an audit
// runs. The time counts up in whole seconds, then shows the audit's own total. A whole item says 'all' rather than a
// percentage, so the user need not read the bar's colour, and its bar is full. Part of an item shows a percentage
// whenever the item's size is known, so the bar shows how little of a large one was read. An item not read as bytes,
// such as a table in a store, has no size. While its audit runs, its percentage is the records audited out of the total
// the store counted as the audit started. Afterwards it has no percentage unless it was audited whole.
const auditStatus = computed(() => {
    const contentAuditConfig = activeContentAuditConfig.value;
    if (contentAuditConfig == null) return;
    const isRunning = auditIsRunning.value;
    const byteCount = isRunning ? auditedByteCount.value : contentAuditConfig.byteCount;
    const recordCount = isRunning ? auditedRecordCount.value : contentAuditConfig.recordCount;
    const itemSize = activeConnectionObjectConfig.value?.size ?? 0;
    const isMeasured = itemSize > 0 && contentAuditConfig.byteCount > 0;
    const isComplete = !isRunning && contentAuditConfig.isComplete;
    const totalRecordCount = isRunning ? (auditTotalRecordCount.value ?? 0) : 0;
    const recordPercentage = totalRecordCount > 0 ? Math.min((recordCount / totalRecordCount) * 100, 100) : undefined; // Capped, because records can be added while the audit runs.
    const partPercentage = isMeasured ? Math.min((byteCount / itemSize) * 100, 100) : recordPercentage;
    const percentage = isComplete ? 100 : partPercentage;
    const records = constructRecordsText(recordCount);
    const percentageText = partPercentage == null ? undefined : formatStatusPercentage(partPercentage);
    const text = isRunning ? constructRunningAuditText(records, percentageText, auditElapsedDuration.value) : constructDoneAuditText(contentAuditConfig, records, percentageText);
    const shortRecords = constructShortRecordsText(recordCount);
    const shortText = isRunning ? constructShortRunningAuditText(shortRecords, percentageText) : constructShortDoneAuditText(contentAuditConfig, shortRecords, percentageText);
    return { isComplete, percentage, shortText, text };
});
const auditProgress = computed(() => {
    const status = auditStatus.value;
    if (status?.percentage == null) return;
    return { isComplete: status.isComplete, isRunning: auditIsRunning.value, label: t(TEXT, 'audit.aria'), percentage: status.percentage, valueText: status.text };
});
const shownAuditStatusText = computed(() => (auditStatusIsShort.value ? auditStatus.value?.shortText : auditStatus.value?.text));

// The details tab's amount, with the share of the item it is whenever the item's size is known. An item not read as bytes
// has no amount.

// Every size, then the whole item, so the menu never changes and a changed item can be audited again in part. A size
// no smaller than the item is dimmed, because it would audit all of it.
const auditChoices = computed<AuditChoice[]>(() => {
    const itemSize = activeConnectionObjectConfig.value?.size ?? Infinity;
    const sizeChoices = AUDIT_BYTE_LIMITS.map((byteLimit) => ({
        byteLimit,
        id: String(byteLimit),
        isDisabled: byteLimit >= itemSize,
        label: formatNumberAsStorageSize(byteLimit)
    }));
    return [...sizeChoices, { byteLimit: undefined, id: 'all', isDisabled: false, label: t(TEXT, 'audit.all.label') }];
});

// What the preview shows, beside what was audited, so the two are never taken for each other. The records and text only
// hold the start of the item, however much of it has been audited. A nested item shows nothing until one of its tables
// is chosen. On a narrow screen the records are shortened to 'recs', as the audit status is. Where the status bar is
// narrow, the records alone stand for the preview's amount. A message has no shorter form.
const previewStatus = computed(() => {
    const itemReading = activeItemReading.value;
    if (itemReading == null || currentPreviewTabId.value === 'details') return;
    const tableCandidateCount = detectedStructureIndex.value?.tableCandidateCount ?? 0;
    if (previewIsStructured.value && itemReading.structurePath == null && tableCandidateCount > 0) {
        const text = t(TEXT, tableCandidateCount === 1 ? 'preview.tableRequired.one.text' : 'preview.tableRequired.other.text', { count: formatCount(tableCandidateCount) });
        return { shortText: text, text };
    }
    const recordCount = Math.max(0, itemReading.parsedRecords.length - (itemReading.hasHeaders === true ? 1 : 0));
    if (recordCount === 0 || isPreviewTabDisabled('table')) {
        const text = t(TEXT, 'preview.empty.text');
        return { shortText: text, text };
    }
    const isWhole = itemReading.size != null && itemReading.size === activeConnectionObjectConfig.value?.size;
    const records = auditStatusIsShort.value ? constructShortRecordsText(recordCount) : constructRecordsText(recordCount); // Says 'recs' when the audit status beside it does.
    if (recordCount === 1) return { shortText: records, text: t(TEXT, isWhole ? 'preview.whole.one.text' : 'preview.part.one.text') };
    return { shortText: records, text: t(TEXT, isWhole ? 'preview.whole.other.text' : 'preview.part.other.text', { records }) };
});

const previewTabs = computed(() => PREVIEW_TABS.filter((previewTab) => previewTab.id !== 'text' || itemIsFile.value));
const currentPreviewTab = computed(() =>
    assertDefined(
        previewTabs.value.find((previewTab) => previewTab.id === currentPreviewTabId.value),
        `Expected a preview tab with id '${currentPreviewTabId.value}'.`
    )
);

// Delimited text can be selected from any tab.
// TODO: Let the user override how the item is read: its format, delimiter, header row and encoding. Changing one
// re-reads the preview, and the others stay as detected. Save the choice with the item, so the audit reads the file the
// same way. Then the tabs only show the item, and Select is enabled when the format in force is delimited text, JSON or
// JSON Lines and gave at least one row.
const previewIsSelectable = computed(() => {
    const itemReading = activeItemReading.value;
    if (itemReading == null || itemReading.parsedRecords.length === 0 || sampleHasErrorIssue.value) return false;
    if (!itemIsFile.value) return true; // A table or an API endpoint has no format, and its records are already a table.
    const isOpenedAsTable = TEXT_DATA_FORMAT_IDS.has(itemReading.dataFormatId) && currentPreviewTabId.value === 'table';
    return TABLE_DATA_FORMAT_IDS.has(itemReading.dataFormatId) || isOpenedAsTable;
});

// ── Explore ─ Why it is dimmed, shown as its tooltip.
const exploreDisabledReason = computed(() => t(TEXT, auditIsRunning.value ? 'explore.auditRunning.text' : 'explore.noData.text'));

// Names the format when there is one, which is every format the app has no reader for yet.
const previewUnsupportedText = computed(() => {
    const itemReading = activeItemReading.value;
    if (itemReading?.size === 0) return t(TEXT, 'item.empty.text');
    if (itemReading == null || itemReading.dataFormatId === 'unknown') return t(TEXT, 'item.unsupported.text');
    return t(TEXT, 'item.unsupportedFormat.text', { format: constructDataFormatLabel(itemReading.dataFormatId) });
});

// Read choices change how the item is read, so they wait for an audit of the current reading to finish.
const readChoicesAreLocked = computed(() => previewIsPending.value || auditIsRunning.value);
const auditActionIsShown = computed(() => activeItemReading.value != null && previewIsSelectable.value);

// A column also needs checking when values do not fit a type the user chose, because a load stores them as empty.
const columnRowsNeedingAttention = computed(() => {
    const itemReading = activeItemReading.value;
    const columnConfigs = itemReading?.columnConfigs ?? [];
    const columnIndexes = columnConfigs.map((_config, index) => index);
    return new Set(
        columnIndexes.filter(
            (index) =>
                (columnConfigs[index]?.invalidValueCount ?? 0) > 0 ||
                (columnConfigs[index]?.formatIssueIds?.length ?? 0) > 0 ||
                (itemReading != null && countChosenTypeMisfits(itemReading, index, detectedColumnTypes.value[index]) > 0)
        )
    );
});
const previewValueStates = shallowRef<PreviewValueStateId[][]>([]); // For each record shown, what each value is. Only the engine can tell whether a value fits its type.
const columnValueCounts = computed(() => (activeItemReading.value == null ? [] : constructColumnValueCounts(activeItemReading.value)));
// The table shows the item's own columns, which come before every derived one.
const tableColumnIndexes = computed(() =>
    (activeItemReading.value?.columnConfigs ?? []).map((columnConfig, index) => (isDerivedColumn(columnConfig) ? undefined : index)).filter((index) => index !== undefined)
);
// The columns the toolbar's search can find: the table's own, because a derived column only holds values for another.
const columnSearchOptions = computed((): ColumnSearchOption[] => {
    const columnRows = activeItemReading.value == null ? [] : constructPreviewColumnRows(activeItemReading.value);
    return tableColumnIndexes.value.map((columnIndex) => ({
        id: String(columnIndex),
        label: columnRows[columnIndex]?.label ?? '',
        needsAttention: columnRowsNeedingAttention.value.has(columnIndex)
    }));
});
const columnSearchIsShown = computed(() => currentPreviewTabId.value === 'table' && columnSearchOptions.value.length > 1);
const selectedColumnStepIndex = computed(() => {
    const stepIndex = selectedColumnIndex.value == null ? -1 : tableColumnIndexes.value.indexOf(selectedColumnIndex.value);
    return stepIndex === -1 ? undefined : stepIndex;
});
const connectionNodeConfigsDataSource = computed<DataSource<LocalisedConfig<ConnectionNodeConfig>>>(() => {
    const folderPath = currentFolderPath.value; // Read synchronously so this computed (and useDataWindow's cache) resets on navigation.
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- Read so Vue tracks it as a dependency.
    listAttempt.value; // Read for the same reason: a retry has to produce a new data source for the window to refetch.
    return {
        rowCount: undefined, // Unknown until the first listNodes response reports totalCount — useDataWindow guarantees that fetch happens.
        getRows: async (start: number, end: number): Promise<{ rows: LocalisedConfig<ConnectionNodeConfig>[]; totalCount: number }> => {
            try {
                const activeConnection = await waitForActiveConnectionConfig();
                const { processRequest } = await establishEngineWorker();
                const result = (await processRequest('listNodes', activeConnection, {
                    folderPath,
                    limit: end - start,
                    offset: start
                } as ListNodesOptions)) as ListNodesResult;
                return { rows: result.connectionNodeConfigs, totalCount: result.totalCount };
            } catch (error) {
                // Settled with an empty page as well as raised: the window is waiting on this promise, and a rejection
                // would leave it loading behind the failure it is being told about.
                if (didShowHeldStore(error) || didShowAccessNeeded(error, folderPath)) return { rows: [], totalCount: 0 };
                const data = { folderPath, typeId: 'handled' };
                listFailure.value = raiseFailure(new AppError('Failed to list the items in this connection.', 'dpuse-app.SelectItemPanel.getRows', { data, cause: error }));
                return { rows: [], totalCount: 0 };
            }
        }
    };
});

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The data view header shows this step's trail, so the trail stays in place between steps and its folders can be opened.
// A narrow screen shows the preview in place of the list, so there the trail gives way to one button back to it.
useItemStepTrail(() => ({
    backLabel: gridDetailPanelComponent.value?.isNarrow === true && activeConnectionObjectConfig.value != null ? backLabel.value : undefined,
    dataFormatId: activeItemReading.value?.dataFormatId,
    folderNodeConfigs: currentFolderNodes.value,
    itemConfig: activeConnectionObjectConfig.value,
    returnToList: handleReturnToList,
    revealItem: (): void => gridDetailPanelComponent.value?.revealSelectedItem(),
    selectFolder: handleSelectBreadcrumb
}));

// Opens the saved item's folder with the item selected, so a reload or a return to this step shows what was saved; a
// pick that was never saved is not restored. Keyed on the connection's id, so a change of language, which re-localises
// the same connection, does not send the list back to the top folder.
watch(
    () => activeConnectionConfig.value?.id,
    () => {
        const savedItemConfig = dataViewConfig.value?.connectionNodeConfig;
        accessNeeded.value = undefined; // A folder of the last connection.
        currentFolderNodes.value = savedItemConfig ? constructFolderNodeConfigs(savedItemConfig.folderPath) : [];
        activeConnectionObjectConfig.value = savedItemConfig;
        restoreReadChoices(dataViewConfig.value?.readingChoiceConfig);
        loadFolderNodes(activeConnectionConfig.value, savedItemConfig?.folderPath ?? '');
    },
    { immediate: true }
);

// Immediate, because the saved item can already be selected at mount, and its preview must still load. Also run on a
// retry of the item, and a new selection or retry clears the item's last failure. A new read choice keeps the current
// preview on show while the item is read again, so the toolbar, and the select the user is on, stay in place.
watch(
    [activeConnectionObjectConfig, itemAttempt, selectedDataFormatId, selectedEncodingId, selectedParserId, selectedStructurePath, selectedValueDelimiterId, delimitedTextReadingKey],
    async ([newActiveItem, newItemAttempt], oldValues) => {
        const currentRequestId = ++previewRequestId.value;
        itemFailure.value = undefined;
        const [oldActiveItem, oldItemAttempt] = oldValues; // Empty on the first, immediate run, which is never a read choice.
        const isNewReadChoice = newActiveItem === oldActiveItem && newItemAttempt === oldItemAttempt;
        const isRetry = newItemAttempt !== (oldItemAttempt ?? newItemAttempt); // A retry, or 'Preview again'. Never the first, immediate run.
        if (!isNewReadChoice) {
            resetPreviewState();
            detectedReadingConfig.value = undefined;
            detectedEncodingCandidates.value = undefined;
            detectedStructureIndex.value = undefined;
            detectedDataFormatId.value = undefined;
            detectedEncodingId.value = undefined;
            detectedValueDelimiterId.value = undefined;
            detectedHasHeaders.value = undefined;
        }
        if (newActiveItem == null) return;
        if (isNewReadChoice && otherValueDelimiterError.value != null) return; // The parser in use cannot read the typed delimiter, which the field says.

        previewIsPending.value = true;
        try {
            const previewObjectResult = await readPreviewObjectResult(newActiveItem, isNewReadChoice, isRetry);
            if (previewObjectResult == null || currentRequestId !== previewRequestId.value || activeConnectionObjectConfig.value !== newActiveItem) return;
            detectedReadingConfig.value = previewObjectResult.readingConfig;
            detectedEncodingCandidates.value = detectedReadingConfig.value.encodingCandidates;
            detectedStructureIndex.value = previewObjectResult.structureIndex; // A saved item opens without a preview, so it has no map until it is read again.

            const itemReading = constructItemReading(previewObjectResult);
            const headedItemReading = await applyHeaderChoice(itemReading, newActiveItem);
            if (currentRequestId !== previewRequestId.value) return;

            const wereColumnTypesChosen = [
                ...Object.values(selectedColumnTypes.value),
                ...Object.values(selectedDateOrders.value),
                ...Object.values(selectedDecimalSeparators.value),
                ...Object.values(selectedNullWords.value),
                ...Object.values(selectedBlankValues.value),
                ...Object.values(selectedIgnoredColumns.value)
            ].some((choice) => choice != null);
            selectedColumnTypes.value = isNewReadChoice ? {} : constructSavedColumnTypes(newActiveItem); // A new reading can change the columns, but reopening the saved item keeps its types.
            const savedColumnChoiceConfigs = isNewReadChoice || !isSavedItem(newActiveItem) ? undefined : dataViewConfig.value?.columnChoiceConfigs;
            selectedDateOrders.value = constructChosenDateOrders(savedColumnChoiceConfigs);
            selectedDecimalSeparators.value = isNewReadChoice ? {} : constructSavedDecimalSeparators(newActiveItem);
            selectedNullWords.value = constructChosenNullWords(savedColumnChoiceConfigs);
            selectedBlankValues.value = constructChosenBlankValues(savedColumnChoiceConfigs);
            selectedIgnoredColumns.value = constructChosenIgnoredColumns(savedColumnChoiceConfigs);
            detectedColumnTypes.value = constructDetectedColumnTypes(headedItemReading);
            if (isNewReadChoice) selectedColumnIndex.value = undefined; // A new reading can change the columns.
            activeContentAuditConfig.value = constructFirstContentAuditConfig(previewObjectResult.contentAuditConfig, headedItemReading);
            const typedItemReading = isNewReadChoice ? headedItemReading : applySavedAudit(headedItemReading, newActiveItem);
            applyItemReading(isNewReadChoice && wereColumnTypesChosen ? addColumnTypesResetIssue(typedItemReading) : typedItemReading, isNewReadChoice);
            recordDetectedValues(previewObjectResult.readingConfig);
            hasLastPreviewSucceeded.value = true;
        } catch (error) {
            if (currentRequestId !== previewRequestId.value) return; // A newer selection owns the panel now.
            itemFailure.value = raiseItemFailure('Failed to preview this item.', 'dpuse-app.SelectItemPanel', error);
            hasLastPreviewSucceeded.value = false;
        } finally {
            if (currentRequestId === previewRequestId.value) previewIsPending.value = false; // A newer selection owns the busy state now.
        }
    },
    { immediate: true }
);

// A refresh chosen on Explore starts once the item's source has been checked, and opens Explore again to load the
// records when it is done.
watch(
    itemChangeId,
    (changeId) => {
        if (changeId == null || !itemRefreshIsRequested.value) return;
        itemRefreshIsRequested.value = false;
        if (changeId === 'changed') void refreshChangedItem(true);
    },
    { immediate: true }
);

// Each change of the item, its reading or a column's type goes into the draft once the preview shows it. A reading that
// cannot be selected leaves the draft with no item, so it cannot be saved. Opening a markdown file as a table can make
// it selectable without a new preview.
watch([activeItemReading, previewIsSelectable], ([itemReading]) => {
    if (itemReading == null || !readingIsChanged.value) return;
    changeDataView(constructEditedDataViewConfig() ?? constructItemlessDataViewConfig());
});

// Fits the toolbar again whenever its room or its content changes. 'post', so the toolbar shows the new content first.
// Watches nothing a stage sets, or fitting would set off another fit without end. The audit's status text is not
// watched, because it is shown in the status bar, not the toolbar. Its record count changes with every progress
// message, and a fit for each one kept the app too busy to show the audit's result when it arrived.
watch(
    [
        previewToolbarWidth,
        previewFormatText,
        shownReadChoiceIds,
        parserIsChoosable,
        storeIsChoosable,
        previewHeadersAreChoosable,
        auditIsRunning,
        columnSearchIsShown,
        localeId
    ],
    fitPreviewToolbar,
    { flush: 'post' }
);

// Goes by the column types, so choosing a type marks the values again. Empty until the engine answers, so a mark never
// describes the wrong records.
watch(activeItemReading, async (itemReading) => {
    const currentRequestId = ++valueStateRequestId.value;
    previewValueStates.value = [];
    if (itemReading == null || !activeConnectionConfig.value || itemReading.parsedRecords.length === 0) return;
    try {
        const { processRequest } = await establishEngineWorker();
        const options: ClassifyPreviewValuesOptions = {
            columnConfigs: itemReading.columnConfigs,
            parsedRecords: itemReading.parsedRecords.slice(itemReading.hasHeaders === true ? 1 : 0)
        };
        const valueStates = (await processRequest('classifyPreviewValues', activeConnectionConfig.value, options)) as PreviewValueStateId[][];
        if (currentRequestId === valueStateRequestId.value) previewValueStates.value = valueStates;
    } catch (error) {
        if (currentRequestId === valueStateRequestId.value)
            raiseFailure(new AppError('Failed to check the preview values.', 'dpuse-app.SelectItemPanel.classifyPreviewValues', { data: { typeId: 'handled' }, cause: error }));
    }
});

// A connection that is a store is held while the panel shows it, and let go on leaving or choosing another connection.
// The last screen in this tab to let go closes the store, so another tab can use it.
watch(
    activeConnectionConfig,
    (connectionConfig, _previousConnectionConfig, onCleanup) => {
        if (connectionConfig == null || !isStoreConnection(connectionConfig)) return;
        const releaseStore = holdStore(connectionConfig.connectorConfig.id);
        onCleanup(() => {
            void releaseStore().catch((error: unknown) => {
                raiseFailure(new AppError('Failed to close the store.', 'dpuse-app.SelectItemPanel', { data: { typeId: 'handled' }, cause: error }));
            });
        });
    },
    { immediate: true }
);

// Another tab has taken this connection's store, so the panel says so at once, rather than when it next reads.
watch(storeTakeover, (takeover) => {
    if (takeover != null && takeover.connectorId === activeConnectionConfig.value?.connectorConfig.id) storeIsHeldElsewhere.value = true;
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleOpenEncodingDialog(): void {
    encodingDialogIsOpen.value = true;
}

// Chosen in the compare dialog, which takes the encoding the same way the select does.
function handleChooseEncoding(optionId: string): void {
    encodingDialogIsOpen.value = false;
    if (optionId !== encodingOptionId.value) previewEncodingId.value = optionId;
}

function handleCloseEncodingDialog(): void {
    encodingDialogIsOpen.value = false;
}

// Reads the list and the open item again once the store is free.
function handleRetryHeldStore(): void {
    storeIsHeldElsewhere.value = false;
    handleRetryList();
    handleRetryItem();
}

async function handleTakeOverStore(): Promise<void> {
    const connectorId = activeConnectionConfig.value?.connectorConfig.id;
    if (connectorId == null) return;
    const { isCanceled } = await revealTakeOverConfirm();
    if (isCanceled) return;

    try {
        if ((await openStore(connectorId, true)) === 'ready') handleRetryHeldStore();
    } catch (error) {
        raiseFailure(new AppError('Failed to use the store here.', 'dpuse-app.SelectItemPanel.handleTakeOverStore', { data: { typeId: 'handled' }, cause: error }));
    }
}

function handleStoreHeldElsewhere(): void {
    storeIsHeldElsewhere.value = true;
}

function handleAccessNeeded(folderName: string, retry?: () => void): void {
    accessNeeded.value = { folderName, retry };
}

// The tree is shown again once access is allowed, and reads its parts afresh, so there is nothing more to retry.
function handleStructureAccessNeeded(folderName: string): void {
    handleAccessNeeded(folderName);
}

// Clearing the failure alone would show the panel again with the same empty window behind it, so the attempt count is
// bumped too: that rebuilds the data source, which is what makes the window ask for its rows a second time.
function handleRetryList(): void {
    listFailure.value = undefined;
    listAttempt.value++;
}

// A change of type keeps the records, so nothing is read again and the table stays as it is.
function handleSelectColumnType(columnId: string, columnTypeId: string): void {
    const columnIndex = Number(columnId);
    const detectedColumnType = detectedColumnTypes.value.at(columnIndex);
    if (detectedColumnType == null || activeItemReading.value == null) return;
    readingIsChanged.value = true;
    const chosenColumnType = CHOOSABLE_COLUMN_TYPES.find((columnType) => constructColumnTypeId(columnType) === columnTypeId); // Auto is not one of them, so it chooses none.
    selectedColumnTypes.value[columnId] = chosenColumnType;
    const typedItemReading = applyPreviewColumnType(activeItemReading.value, columnIndex, chosenColumnType, detectedColumnType);
    const separatedItemReading = applyPreviewDecimalSeparators(typedItemReading, selectedDecimalSeparators.value, selectedColumnTypes.value); // A detected type brings back the detected separator.
    activeItemReading.value = applyPreviewDateOrders(separatedItemReading, selectedDateOrders.value); // And the detected date order.
    showPreviewColumns(activeItemReading.value);
}

// Only how the column's values read changes, so nothing is read again.
function handleSelectNullWords(columnId: string, areNullWordsEmpty: boolean): void {
    if (activeItemReading.value == null) return;
    readingIsChanged.value = true;
    selectedNullWords.value[columnId] = areNullWordsEmpty;
    activeItemReading.value = applyPreviewNullWordChoice(activeItemReading.value, Number(columnId), areNullWordsEmpty);
}

// Only what a load stores changes, so the preview stays as it is. The draft is updated here, because the watcher that
// updates it runs only when the preview changes.
function handleSelectBlankValues(columnId: string, areBlankValuesEmpty: boolean): void {
    readingIsChanged.value = true;
    selectedBlankValues.value[columnId] = areBlankValuesEmpty;
    changeDataView(constructEditedDataViewConfig() ?? constructItemlessDataViewConfig());
}

// Only what a load stores changes, so the preview stays as it is. The draft is updated here, because the watcher that
// updates it runs only when the preview changes.
function handleSelectIgnored(columnId: string, isIgnored: boolean): void {
    readingIsChanged.value = true;
    selectedIgnoredColumns.value[columnId] = isIgnored ? true : undefined; // Not ignored is the default, so it is not saved.
    changeDataView(constructEditedDataViewConfig() ?? constructItemlessDataViewConfig());
}

// For a column whose values did not settle it. Only how the values read changes, so nothing is read again.
function handleSelectDecimalSeparator(columnId: string, decimalSeparatorValue: string): void {
    if (activeItemReading.value == null) return;
    const columnIndex = Number(columnId);
    readingIsChanged.value = true;
    const chosenDecimalSeparatorId = decimalSeparatorValue === AUTO_OPTION_ID ? undefined : (decimalSeparatorValue as DecimalSeparatorId); // The other options are both separators.
    selectedDecimalSeparators.value[columnId] = chosenDecimalSeparatorId;
    const decimalSeparatorId = chosenDecimalSeparatorId ?? detectedColumnTypes.value.at(columnIndex)?.decimalSeparatorId;
    activeItemReading.value = applyPreviewDecimalSeparator(activeItemReading.value, columnIndex, decimalSeparatorId, selectedColumnTypes.value[columnId] != null);
    showPreviewColumns(activeItemReading.value);
}

// For a column whose dates did not settle it. Only how the values read changes, so nothing is read again.
function handleSelectDateOrder(columnId: string, dateOrderValue: string): void {
    if (activeItemReading.value == null) return;
    const columnIndex = Number(columnId);
    readingIsChanged.value = true;
    const chosenDateOrderId = dateOrderValue === AUTO_OPTION_ID ? undefined : (dateOrderValue as DateOrderId); // The other options are both orders.
    selectedDateOrders.value[columnId] = chosenDateOrderId;
    const dateOrderId = chosenDateOrderId ?? detectedColumnTypes.value.at(columnIndex)?.dateOrderId;
    activeItemReading.value = applyPreviewDateOrder(activeItemReading.value, columnIndex, dateOrderId);
    showPreviewColumns(activeItemReading.value);
}

function handleRetryItem(): void {
    itemAttempt.value++;
}

function handleRefreshChangedItem(): void {
    void refreshChangedItem(false);
}

// Index 0 is the connection's top folder, and each folder below it follows.
function handleSelectBreadcrumb(index: number): void {
    pickItem();
    const folderNodeConfig = index <= 0 ? undefined : currentFolderNodes.value[index - 1];
    currentFolderNodes.value = currentFolderNodes.value.slice(0, Math.max(index, 0));
    loadFolderNodes(activeConnectionConfig.value, folderNodeConfig ? `${folderNodeConfig.folderPath}/${folderNodeConfig.name}` : '');
}

function handleSelectConnectionNode(connectionNodeConfig: ConnectionNodeConfig | undefined): void {
    if (connectionNodeConfig == null) {
        pickItem(); // Clears the selection.
        return;
    }

    if (connectionNodeConfig.typeId === 'folder') {
        currentFolderNodes.value = [...currentFolderNodes.value, connectionNodeConfig];
        pickItem();
        loadFolderNodes(activeConnectionConfig.value, `${connectionNodeConfig.folderPath}/${connectionNodeConfig.name}`);
        return;
    }

    pickItem(connectionNodeConfig);
}

function handleOpenAddFiles(): void {
    addFilesDialogIsOpen.value = true;
}

function handleCloseAddFiles(): void {
    addFilesDialogIsOpen.value = false;
}

// A change to the files lists the folder again, so the list shows it.
function handleChangeFiles(): void {
    listAttempt.value++;
}

function handleRenameNode(connectionNodeConfig: ConnectionNodeConfig): void {
    renamingNodeConfig.value = connectionNodeConfig;
}

function handleCloseRenameNode(): void {
    renamingNodeConfig.value = undefined;
}

function handleRenamedNode(): void {
    if (renamingNodeConfig.value != null) releaseNode(renamingNodeConfig.value);
    renamingNodeConfig.value = undefined;
    listAttempt.value++;
}

async function handleDeleteNode(connectionNodeConfig: ConnectionNodeConfig): Promise<void> {
    deletingNodeConfig.value = connectionNodeConfig;
    const { isCanceled } = await revealDeleteNodeConfirm();
    if (isCanceled) return;

    try {
        await dropConnectionNode(assertDefined(activeConnectionConfig.value, 'No connection for this data view.'), connectionNodeConfig);
        releaseNode(connectionNodeConfig);
        listAttempt.value++;
    } catch (error) {
        const data = { path: connectionNodeConfig.id, typeId: 'handled' };
        raiseAppFailure(new AppError(`Failed to delete '${connectionNodeConfig.label}'.`, 'dpuse-app.SelectItemPanel.handleDeleteNode', { data, cause: error }));
    }
}

// The pill adds files to a connection that writes them, and folders to Local Files.
function handleAdd(): void {
    if (filesCanBeAdded.value) handleOpenAddFiles();
    else void handleAddLocalFolder();
}

// The picker opens straight from the click, because the browser only opens it for one.
async function handleAddLocalFolder(): Promise<void> {
    try {
        if ((await addPickedLocalFolder()) != null) listAttempt.value++;
    } catch (error) {
        raiseFailure(new AppError('Failed to add the folder.', 'dpuse-app.SelectItemPanel.handleAddLocalFolder', { data: { typeId: 'handled' }, cause: error }));
    }
}

// Retries what failed once the user allows access. Otherwise the notice stays, to ask again.
async function handleAllowLocalFolderAccess(): Promise<void> {
    const currentAccessNeeded = accessNeeded.value;
    if (currentAccessNeeded == null) return;
    const name = currentAccessNeeded.folderName;

    try {
        if ((await requestLocalFolderAccessByName(name)) !== 'granted') return;
        accessNeeded.value = undefined;
        currentAccessNeeded.retry?.();
    } catch (error) {
        raiseFailure(
            new AppError(`Failed to ask for access to '${name}'.`, 'dpuse-app.SelectItemPanel.handleAllowLocalFolderAccess', { data: { typeId: 'handled' }, cause: error })
        );
    }
}

// Removes the folder from DPUse's list only, so the user is told the folder and its files stay on their computer.
async function handleRemoveLocalFolder(connectionNodeConfig: ConnectionNodeConfig): Promise<void> {
    removingFolderConfig.value = connectionNodeConfig;
    const { isCanceled } = await revealRemoveFolderConfirm();
    if (isCanceled) return;

    try {
        await removeLocalFolder(connectionNodeConfig.name);
        if (activeConnectionObjectConfig.value?.folderPath.split('/', 2)[1] === connectionNodeConfig.name) pickItem(); // The open item is in the folder removed.
        listAttempt.value++;
    } catch (error) {
        const data = { path: connectionNodeConfig.id, typeId: 'handled' };
        raiseAppFailure(new AppError(`Failed to remove '${connectionNodeConfig.label}'.`, 'dpuse-app.SelectItemPanel.handleRemoveLocalFolder', { data, cause: error }));
    }
}

// Narrow screens show the preview in place of the list. Going back does what the last breadcrumb does.
function handleReturnToList(): void {
    handleSelectBreadcrumb(currentFolderNodes.value.length);
}

// Arrow keys, Home and End move between tabs and select as they go, since only the selected tab is in the tab order.
// They skip a disabled tab, which cannot be selected.
function handleNavigatePreviewTabs(event: KeyboardEvent, previewTabIndex: number): void {
    const nextIndexByKey: Partial<Record<string, number>> = {
        ArrowLeft: stepToEnabledPreviewTabIndex(previewTabIndex, -1),
        ArrowRight: stepToEnabledPreviewTabIndex(previewTabIndex, 1),
        End: stepToEnabledPreviewTabIndex(0, -1),
        Home: stepToEnabledPreviewTabIndex(previewTabs.value.length - 1, 1)
    };
    const nextIndex = nextIndexByKey[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    currentPreviewTabId.value = assertDefined(previewTabs.value[nextIndex]).id;
    const tabElements = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabElements?.[nextIndex]?.focus();
}

// Opens the text on the line an issue names, so the user sees what the parser could not read.
async function handleShowIssueLine(lineNumber: number): Promise<void> {
    currentPreviewTabId.value = 'text';
    await nextTick(); // The text is only laid out once its tab shows.
    textViewerComponent.value?.scrollToLine(lineNumber);
}

// Opens the text at the first skipped record it holds. One found by an audit past the text opens it at the top.
async function handleShowSkippedRecords(): Promise<void> {
    const lineNumber = skippedRecordIssueItems.value.find((issueItem) => issueItem.isLineShown)?.lineNumber;
    if (lineNumber == null) currentPreviewTabId.value = 'text';
    else await handleShowIssueLine(lineNumber);
}

function constructValueState(columnId: string, rowIndex: number): PreviewValueStateId | undefined {
    return previewValueStates.value[rowIndex]?.[Number(columnId)];
}

// Numbers sit to the right, with digits of one width, so they can be compared by size.
function constructValueCellClass(columnId: string, rowIndex: number): string {
    const dataTypeClass = constructDataTypeCellClass(activeItemReading.value?.columnConfigs[Number(columnId)]?.dataTypeId) ?? '';
    return `${dataTypeClass} ${VALUE_TINT_CLASSES[constructValueState(columnId, rowIndex) ?? 'valid'] ?? ''}`;
}

function constructValueCellTitle(columnId: string, rowIndex: number): string | undefined {
    const titleKey = VALUE_TITLE_KEYS[constructValueState(columnId, rowIndex) ?? 'valid'];
    return titleKey == null ? undefined : t(TEXT, titleKey);
}

function isNumericColumn(columnId: string): boolean {
    return activeItemReading.value?.columnConfigs[Number(columnId)]?.dataTypeId === 'numeric';
}

function findRecordValue(columnId: string, rowIndex: number): string {
    const dataRecordIndex = rowIndex + (activeItemReading.value?.hasHeaders === true ? 1 : 0);
    return activeItemReading.value?.parsedRecords[dataRecordIndex]?.[Number(columnId)] ?? '';
}

// A number split for display with its decimal padding, so the decimal points line up while the value still reads exactly
// as it is written. None when the number needs no padding, so the cell shows its plain value.
function constructValueDecimalPadding(columnId: string, rowIndex: number): ReturnType<typeof constructDecimalPadding> | undefined {
    const columnConfig = activeItemReading.value?.columnConfigs[Number(columnId)];
    const isPadded = columnConfig?.dataTypeId === 'numeric' && constructValueState(columnId, rowIndex) === 'valid';
    if (!isPadded) return undefined;
    const valuePadding = constructDecimalPadding(findRecordValue(columnId, rowIndex), columnConfig, constructColumnEnding(columnConfig.validFormats));
    return valuePadding.hiddenPadding === '' && valuePadding.shownPadding === '' ? undefined : valuePadding;
}

// A blank value can hold spaces, which show as a mark. A null word such as 'NULL' still shows as written.
function isValueEmpty(columnId: string, rowIndex: number): boolean {
    const valueState = constructValueState(columnId, rowIndex);
    return (valueState === 'blank' || valueState === 'empty') && findRecordValue(columnId, rowIndex).trim() === '';
}

// The same facts the column's Overview lists, under the same rules.
function constructTabColumnFacts(columnId: string): ColumnFacts {
    const columnIndex = Number(columnId);
    const isAuditComplete = activeContentAuditConfig.value?.isComplete === true;
    return activeItemReading.value == null
        ? { isKey: undefined, isMandatory: undefined, isUnique: undefined }
        : constructColumnFacts(activeItemReading.value, columnIndex, detectedColumnTypes.value[columnIndex], isAuditComplete);
}

// The user chose to leave the column out of the load. It stays in the preview, so it can still be checked.
function isIgnoredColumn(columnId: string): boolean {
    return selectedIgnoredColumns.value[columnId] === true;
}

// The detail opens in the tab the user is in, so they keep their place. The table scrolls the clicked column's tab into
// view, as it does for Previous and Next. A click on the selected column's tab closes its detail, as the ✕ does.
function handleToggleColumnDetail(columnIndex: number): void {
    if (selectedColumnIndex.value === columnIndex) {
        selectedColumnIndex.value = undefined;
        return;
    }
    selectedColumnIndex.value = columnIndex;
    if (currentPreviewTabId.value === 'table') previewTableComponent.value?.scrollColumnIntoView(String(columnIndex));
}

// Previous and Next step through the table's columns, which are the item's own. The table scrolls to keep the chosen
// column's name in view.
function handleStepColumn(direction: -1 | 1): void {
    const stepIndex = selectedColumnStepIndex.value;
    if (stepIndex == null) return;
    const nextStepIndex = stepIndex + direction;
    const nextColumnIndex = nextStepIndex < 0 ? undefined : tableColumnIndexes.value.at(nextStepIndex); // 'at' would read a negative index from the end.
    if (nextColumnIndex == null) return;
    selectedColumnIndex.value = nextColumnIndex;
    if (currentPreviewTabId.value === 'table') previewTableComponent.value?.scrollColumnIntoView(String(nextColumnIndex));
}

// The field takes focus as it opens, so the user can type straight away.
// A column found with the toolbar's search opens its detail, and the table scrolls to it, as it does for Previous and Next.
function handleSelectColumn(columnIndex: number): void {
    selectedColumnIndex.value = columnIndex;
    if (currentPreviewTabId.value === 'table') previewTableComponent.value?.scrollColumnIntoView(String(columnIndex));
}

// A typed delimiter is read once it is applied, never on each key. An empty field leaves the delimiter as it was.
function handleApplyOtherValueDelimiter(): void {
    const text = draftOtherValueDelimiter.value;
    if (text === '') return;
    applyOtherValueDelimiters([text]);
}

function handlePreviewAgain(): void {
    handleRetryItem();
}

function handleOpenReadingOptions(): void {
    readingOptionsDialogIsOpen.value = true;
}

function handleCloseReadingOptions(): void {
    readingOptionsDialogIsOpen.value = false;
}

// Each change goes through its select's own setter, so it does what choosing it in the toolbar does. They are all set
// before the item is read again, so several changes cost one read. A new format clears the choices that depend on it,
// and the dialog sends none of those with it. An encoding is set after the format, so it is kept.
function handleApplyReadingOptions(changes: ReadingOptionsChanges): void {
    readingOptionsDialogIsOpen.value = false;
    const previousDelimitedTextReadingKey = delimitedTextReadingKey.value;
    if (changes.dataFormatOptionId != null) previewDataFormatId.value = changes.dataFormatOptionId;
    if (changes.encodingOptionId != null) previewEncodingId.value = changes.encodingOptionId;
    if (changes.parserId != null) previewParserId.value = changes.parserId;
    if (changes.valueDelimiter != null) {
        if (changes.valueDelimiter.optionId === OTHER_OPTION_ID) {
            // The toolbar's field shows one typed delimiter, and is left out for several.
            const { otherTexts } = changes.valueDelimiter;
            const [firstText = ''] = otherTexts;
            otherValueDelimiterIsShown.value = otherTexts.length === 1;
            draftOtherValueDelimiter.value = otherTexts.length === 1 ? firstText : '';
            applyOtherValueDelimiters(otherTexts);
        } else {
            previewValueDelimiterId.value = changes.valueDelimiter.optionId;
        }
    }
    if (changes.recordDelimiter != null) {
        selectedRecordDelimiterOptionId.value = changes.recordDelimiter.optionId;
        if (changes.recordDelimiter.optionId === OTHER_OPTION_ID) otherRecordDelimiterText.value = changes.recordDelimiter.otherText;
    }
    if (changes.quote != null) {
        selectedQuoteOptionId.value = changes.quote.optionId;
        if (changes.quote.optionId === OTHER_OPTION_ID) otherQuoteText.value = changes.quote.otherText;
    }
    if (changes.escape != null) {
        selectedEscapeOptionId.value = changes.escape.optionId;
        if (changes.escape.optionId === OTHER_OPTION_ID) otherEscapeText.value = changes.escape.otherText;
    }
    if (changes.hasRelaxedQuotes != null) hasRelaxedQuotes.value = changes.hasRelaxedQuotes;
    if (changes.skippedLineCount != null) skippedLineCount.value = changes.skippedLineCount;
    if (changes.commentLines != null) {
        selectedCommentOptionId.value = changes.commentLines.optionId;
        if (changes.commentLines.optionId === OTHER_OPTION_ID) otherCommentText.value = changes.commentLines.otherText;
    }
    if (changes.unevenRecordsOptionId != null) selectedUnevenRecordsOptionId.value = changes.unevenRecordsOptionId;
    if (changes.shouldSkipEmptyLines != null) shouldSkipEmptyLines.value = changes.shouldSkipEmptyLines;
    if (changes.shouldSkipEmptyRecords != null) shouldSkipEmptyRecords.value = changes.shouldSkipEmptyRecords;
    if (changes.trimSpacesOptionId != null) selectedTrimSpacesOptionId.value = changes.trimSpacesOptionId;
    if (changes.recordLimit != null) recordLimit.value = changes.recordLimit;
    if (changes.maxRecordLength != null) maxRecordLength.value = changes.maxRecordLength;
    if (delimitedTextReadingKey.value !== previousDelimitedTextReadingKey) readingIsChanged.value = true; // The item is read again with the new settings.
    if (changes.headersOptionId != null) previewHeadersId.value = changes.headersOptionId;
    if (changes.storeConnectorId != null) previewStoreConnectorId.value = changes.storeConnectorId;
}

function handlePreviewAgainFromReadingOptions(): void {
    readingOptionsDialogIsOpen.value = false;
    handlePreviewAgain();
}

// Reads the part the user chose as the table, and shows the table it gives.
function handleSelectStructurePath(structurePath: StructurePath): void {
    readingIsChanged.value = true;
    selectedStructurePath.value = structurePath;
    currentPreviewTabId.value = 'table';
}

function handleSelectPreviewTab(previewTabId: PreviewTabId): void {
    currentPreviewTabId.value = previewTabId;
}

// The pill asks for the data, so Explore loads it straight away.
function handleMoveToExploreStep(): void {
    if (constructEditedDataViewConfig() == null || auditIsRunning.value) return;

    emit('task-completed', taskLocalisedConfig);
    void ignoreReportedNavigationFailure(router.push({ name: 'data', params: { dataViewId: route.params.dataViewId }, query: route.query, state: { loadIsRequested: true } }));
}

// The preview grows first, so the records and text shown keep up with the audit until they reach their limit. Reading it
// audits it too, so a size no larger than the preview needs nothing more.
async function handleStartAudit(byteLimit?: number): Promise<void> {
    try {
        const auditResult = await readLargerPreview();
        if (byteLimit !== PREVIEW_BYTE_LIMIT) await startAudit(byteLimit);
        else if (auditResult) handleItemAudited(auditResult);
    } catch (error) {
        itemFailure.value = raiseItemFailure('Failed to preview this item.', 'dpuse-app.SelectItemPanel.handleStartAudit', error);
    }
}

// An audit reads more records than the preview, so it can find a header the preview missed. The first record then moves
// out of the table's rows and names the columns.
// A parser that only counts records returns no columns, so the columns already detected stay.
function handleItemAudited({ contentAuditConfig, hasHeaders }: AuditObjectContentResult): void {
    const itemReading = activeItemReading.value;
    if (itemReading == null) return;
    const headersAreFound = hasHeaders && itemReading.hasHeaders !== true;
    if (headersAreFound && selectedHasHeaders.value == null) detectedHasHeaders.value = true;
    const auditedItemReading = headersAreFound ? { ...itemReading, hasHeaders: true } : itemReading;
    const columnConfigs = contentAuditConfig.columns.length > 0 ? contentAuditConfig.columns : (activeContentAuditConfig.value?.columns ?? []);
    const detectedItemReading = applyPreviewHeaders({ ...auditedItemReading, columnConfigs }, auditedItemReading.hasHeaders === true);
    activeContentAuditConfig.value = { ...contentAuditConfig, columns: detectedItemReading.columnConfigs };
    activeItemReading.value = applyAuditColumns(auditedItemReading, columnConfigs);
    if (headersAreFound) showPreviewTable(activeItemReading.value);
    else showPreviewColumns(activeItemReading.value);
    const auditedDataViewConfig = constructEditedDataViewConfig();
    if (auditedDataViewConfig) changeDataView(auditedDataViewConfig);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Shows the first stage whose content fits the toolbar's width, trying each in turn from the fullest. Each stage is laid
// out and measured before the browser paints, so the stages tried and passed over never show. The last stage stays
// even if it still does not fit, because there is nothing more to give up. A stage that folds more read choices than
// the item has is passed over, because it looks the same as the stage before it.
async function fitPreviewToolbar(): Promise<void> {
    const toolbarElement = previewToolbarElement.value;
    if (toolbarElement == null || previewToolbarWidth.value === 0) return;
    const fitId = ++previewToolbarFitId.value;
    for (const [stageIndex, stage] of PREVIEW_TOOLBAR_STAGES.entries()) {
        if (stage.foldedReadChoiceCount > shownReadChoiceIds.value.length) return;
        previewToolbarStageIndex.value = stageIndex;
        await nextTick();
        if (fitId !== previewToolbarFitId.value || toolbarElement.scrollWidth <= toolbarElement.clientWidth) return;
    }
}

// The data view as the current pick and preview would leave it. Undefined until there is something that can be kept.
function constructEditedDataViewConfig(): DataViewConfig | undefined {
    const connectionNodeConfig = activeConnectionObjectConfig.value;
    const itemReading = activeItemReading.value;
    const contentAuditConfig = activeContentAuditConfig.value;
    const readingConfig = detectedReadingConfig.value;
    if (connectionNodeConfig == null || itemReading == null || contentAuditConfig == null || readingConfig == null || !previewIsSelectable.value || dataViewConfig.value == null) {
        return;
    }

    return {
        ...dataViewConfig.value,
        connectionNodeConfig,
        readingConfig,
        readingChoiceConfig: constructReadChoices(),
        sampleConfig: {
            ...constructSampleConfig(itemReading),
            dataFormatId: TABLE_DATA_FORMAT_IDS.has(itemReading.dataFormatId) ? itemReading.dataFormatId : 'dtv' // Markdown opened as a table was parsed as delimited text, so it is saved as that.
        },
        contentAuditConfig,
        columnChoiceConfigs: constructColumnChoiceConfigs(
            selectedColumnTypes.value,
            selectedDecimalSeparators.value,
            selectedNullWords.value,
            selectedDateOrders.value,
            selectedIgnoredColumns.value,
            selectedBlankValues.value
        )
    };
}

// Read again after waiting rather than taken from 'until', which resolves on the timeout too.
async function waitForActiveConnectionConfig(): Promise<LocalisedConfig<ConnectionConfig>> {
    await until(activeConnectionConfig).toBeTruthy({ timeout: ACTIVE_CONNECTION_CONFIG_WAIT_TIMEOUT_MS });
    if (activeConnectionConfig.value == null) throw new Error('Timed out waiting for an active connection config.');
    return activeConnectionConfig.value;
}

// The preview detects afresh and reads the sample with the user's choices. A saved item's choices are already in the
// selects.
function constructPreviewOptions(connectionNodeConfig: ConnectionNodeConfig, isNewReadChoice: boolean): PreviewObjectOptions {
    const isOwnItem = !isNewReadChoice && isDataViewItem(connectionNodeConfig);
    const savedPreviewSize = isOwnItem ? dataViewConfig.value?.sampleConfig?.size : undefined;
    return {
        canReuseBytes: isNewReadChoice, // Only a read choice changed, so the engine can read the bytes it already has. A first read or a retry fetches.
        chunkSize: savedPreviewSize != null && savedPreviewSize > 0 ? savedPreviewSize : PREVIEW_BYTE_LIMIT, // A saved preview reads as much again. A new one reads the size the audit menu shows, not the previewer's own default.
        dataFormatId: selectedDataFormatId.value,
        delimitedTextReadingConfig: chosenDelimitedTextReadingConfig.value,
        encodingId: selectedEncodingId.value,
        extension: undefined,
        mimeType: connectionNodeConfig.mimeType,
        parserId: selectedParserId.value,
        path: constructItemPath(connectionNodeConfig),
        structurePath: selectedStructurePath.value,
        valueDelimiterId: selectedValueDelimiterId.value
    };
}

// A saved item opens as it was saved. It is previewed again only on a retry, which 'Preview again' also makes, or when a
// read choice changes. Undefined when there is no connection to preview with.
async function readPreviewObjectResult(connectionNodeConfig: ConnectionNodeConfig, isNewReadChoice: boolean, isRetry: boolean): Promise<PreviewObjectResult | undefined> {
    const savedPreviewObjectResult = isNewReadChoice || isRetry ? undefined : await readSavedPreviewObjectResult(connectionNodeConfig);
    if (savedPreviewObjectResult != null) return savedPreviewObjectResult;
    const { processRequest } = await establishEngineWorker();
    if (!activeConnectionConfig.value) return;
    const options = constructPreviewOptions(connectionNodeConfig, isNewReadChoice);
    const connectionConfig = activeConnectionConfig.value;
    return readPreviewWithDecoderLoad(options, () => processRequest('previewObject', connectionConfig, options) as Promise<PreviewObjectResult>);
}

// Reads a preview and follows the decoder tool's load with it. A read in an encoding only the tool reads is followed
// from its start. A read that detects its own encoding is known to have needed the tool only once it has finished.
async function readPreviewWithDecoderLoad(options: PreviewObjectOptions, read: () => Promise<PreviewObjectResult>): Promise<PreviewObjectResult> {
    if (options.encodingId != null && ICONV_ENCODING_IDS.has(options.encodingId)) return trackDecoderRead(read);
    const previewObjectResult = await read();
    if (options.encodingId == null && previewObjectResult.readingConfig.encodingId != null && ICONV_ENCODING_IDS.has(previewObjectResult.readingConfig.encodingId))
        recordDecoderLoaded();
    return previewObjectResult;
}

async function readSavedPreviewObjectResult(connectionNodeConfig: ConnectionNodeConfig): Promise<PreviewObjectResult | undefined> {
    const savedConfig = dataViewConfig.value;
    if (savedConfig == null || !isDataViewItem(connectionNodeConfig)) return;
    const { contentAuditConfig, readingConfig, sampleConfig } = savedConfig;
    if (contentAuditConfig == null || readingConfig == null || sampleConfig == null) return;
    const parsedRecords = await parseDataViewSampleRecords(savedConfig);
    return { contentAuditConfig, readingConfig, sampleConfig: { ...sampleConfig, parsedRecords } };
}

function constructReadChoices(): ReadingChoiceConfig {
    return {
        dataFormatId: selectedDataFormatId.value,
        delimitedTextReadingConfig: chosenDelimitedTextReadingConfig.value,
        encodingId: selectedEncodingId.value,
        hasHeaders: selectedHasHeaders.value,
        parserId: selectedParserId.value,
        structurePath: selectedStructurePath.value,
        valueDelimiterId: selectedValueDelimiterId.value
    };
}

function restoreReadChoices(readingChoiceConfig: ReadingChoiceConfig | undefined): void {
    selectedDataFormatId.value = readingChoiceConfig?.dataFormatId;
    selectedEncodingId.value = readingChoiceConfig?.encodingId;
    selectedParserId.value = readingChoiceConfig?.parserId;
    selectedValueDelimiterId.value = readingChoiceConfig?.valueDelimiterId;
    otherValueDelimiterIsShown.value = false;
    const otherTexts =
        readingChoiceConfig?.valueDelimiterId != null && isOtherValueDelimiterId(readingChoiceConfig.valueDelimiterId) ? listValueDelimiterCharacters(readingChoiceConfig.valueDelimiterId) : [];
    const [firstOtherText = ''] = otherTexts;
    draftOtherValueDelimiter.value = otherTexts.length === 1 ? firstOtherText : ''; // The toolbar's field holds one typed delimiter.
    restoreDelimitedTextChoices(readingChoiceConfig?.delimitedTextReadingConfig ?? DEFAULT_DELIMITED_TEXT_READING_CONFIG);
    selectedHasHeaders.value = readingChoiceConfig?.hasHeaders;
    selectedStructurePath.value = readingChoiceConfig?.structurePath;
}

// Only picking a different item changes the data view. Browsing folders, or clearing the selection, leaves it as it is.
function pickItem(connectionNodeConfig?: ConnectionNodeConfig): void {
    abortAudit(); // An audit reads one item, so it ends when the user moves to another.
    selectedColumnIndex.value = undefined;
    activeConnectionObjectConfig.value = connectionNodeConfig;
    const isOwnItem = connectionNodeConfig != null && isDataViewItem(connectionNodeConfig);
    restoreReadChoices(isOwnItem ? dataViewConfig.value?.readingChoiceConfig : undefined); // The data view's own item keeps its saved choices.
    if (connectionNodeConfig == null || isOwnItem) return;

    readingIsChanged.value = true;
    changeDataView(constructItemlessDataViewConfig());
}

// ── Files ─ Each action acts on the node it was built for, because a node is not one of the configs 'ConfigCard' hands
// its actions.
function constructNodeActions(connectionNodeConfig: ConnectionNodeConfig): Action[] {
    if (foldersCanBeAdded.value && connectionNodeConfig.typeId === 'folder') {
        const onClick = (): void => {
            void handleRemoveLocalFolder(connectionNodeConfig);
        };
        return [{ label: t(TEXT, 'localFolder.remove.aria', { label: connectionNodeConfig.label }), onClick, typeId: 'delete' }];
    }
    if (!filesCanBeAdded.value) return [];
    const actions: Action[] = [];
    const { label } = connectionNodeConfig;
    if (connectorHasAction(activeConnectionConfig.value, 'renameNode')) {
        const onClick = (): void => {
            handleRenameNode(connectionNodeConfig);
        };
        actions.push({ label: t(TEXT, 'node.rename.aria', { label }), onClick, typeId: 'rename' });
    }
    if (connectorHasAction(activeConnectionConfig.value, connectionNodeConfig.typeId === 'folder' ? 'dropFolder' : 'dropObject')) {
        const onClick = (): void => {
            void handleDeleteNode(connectionNodeConfig);
        };
        actions.push({ label: t(TEXT, 'node.delete.aria', { label }), onClick, typeId: 'delete' });
    }
    return actions;
}

// A renamed or deleted item is no longer where it was, so it stops being the one on show.
function releaseNode(connectionNodeConfig: ConnectionNodeConfig): void {
    if (connectionNodeConfig.id === activeConnectionObjectConfig.value?.id) pickItem();
}

function writeFileToCurrentFolder(file: File, canReplace: boolean, requestId: string, onProgress: (byteCount: number) => void): Promise<void> {
    const connection = assertDefined(activeConnectionConfig.value, 'No connection for this data view.');
    return writeConnectionFile(connection, `${currentFolderPath.value}/${file.name}`, file, canReplace, requestId, onProgress);
}

function abortFileWrite(requestId: string): Promise<void> {
    return abortConnectionRequest(assertDefined(activeConnectionConfig.value, 'No connection for this data view.'), requestId);
}

function createFolderInCurrentFolder(name: string): Promise<void> {
    return createConnectionFolder(assertDefined(activeConnectionConfig.value, 'No connection for this data view.'), `${currentFolderPath.value}/${name}`);
}

async function renameNode(name: string): Promise<void> {
    const connectionNodeConfig = assertDefined(renamingNodeConfig.value, 'No item to rename.');
    await renameConnectionNode(assertDefined(activeConnectionConfig.value, 'No connection for this data view.'), connectionNodeConfig, name);
}

// The later steps are cleared, because they were worked out from the item being replaced.
function constructItemlessDataViewConfig(): DataViewConfig {
    return {
        ...assertDefined(dataViewConfig.value, 'No data view to change.'),
        connectionNodeConfig: undefined,
        readingConfig: undefined,
        sampleConfig: undefined,
        contentAuditConfig: undefined,
        columnChoiceConfigs: undefined
    };
}

function isDataViewItem(connectionNodeConfig: ConnectionNodeConfig): boolean {
    const itemConfig = dataViewConfig.value?.connectionNodeConfig;
    return itemConfig != null && constructItemPath(itemConfig) === constructItemPath(connectionNodeConfig);
}

// The breadcrumb trail down to a folder, rebuilt from its path because only the item itself is saved. Each crumb's
// 'folderPath' and 'name' join back into the path to that folder, as a listed folder's do.
function constructFolderNodeConfigs(folderPath: string): ConnectionNodeConfig[] {
    const names = folderPath.split('/').filter((name) => name !== '');
    return names.map((name, index) => ({
        id: `/${names.slice(0, index + 1).join('/')}`,
        label: name,
        description: '',
        icon: null,
        iconDark: null,
        childCount: undefined,
        extension: undefined,
        folderPath: index === 0 ? '' : `/${names.slice(0, index).join('/')}`,
        lastModifiedAt: undefined,
        mimeType: undefined,
        name,
        size: undefined,
        typeId: 'folder'
    }));
}

// What detection found. A preview always reports detection, whatever the user chose.
function recordDetectedValues(readingConfig: ReadingConfig): void {
    detectedDataFormatId.value = readingConfig.dataFormatId;
    detectedValueDelimiterId.value = readingConfig.valueDelimiterId;
    detectedHasHeaders.value = readingConfig.hasHeaders;
    detectedEncodingId.value = readingConfig.encodingId;
    detectedEncodingIsAssumed.value = readingConfig.encodingConfidenceLevel == null;
}

// A column's Auto names the type detected for it.
function constructColumnTypeOptions(columnId: string): SelectOption[] {
    const detectedColumnType = detectedColumnTypes.value.at(Number(columnId));
    const options: SelectOption[] = CHOOSABLE_COLUMN_TYPES.map((columnType) => ({
        groupLabel: columnType.dataSubtypeId == null ? undefined : constructDataTypeLabel(columnType.dataTypeId),
        id: constructColumnTypeId(columnType),
        label: constructColumnTypeLabel(columnType)
    }));
    return [constructAutoOption(detectedColumnType == null ? undefined : constructColumnTypeLabel(detectedColumnType)), ...options];
}

// A column of dates or date-times can be read in either order. Auto names the one detected. A time has no day or month.
function constructDateOrderOptions(columnId: string): SelectOption[] {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    if (columnConfig?.dataTypeId !== 'temporal' || (columnConfig.dataSubtypeId !== 'date' && columnConfig.dataSubtypeId !== 'dateTime') || isDerivedColumn(columnConfig)) return [];
    const detectedDateOrderId = detectedColumnTypes.value.at(Number(columnId))?.dateOrderId;
    return [
        constructAutoOption(detectedDateOrderId == null ? undefined : constructDateOrderLabel(detectedDateOrderId)),
        { id: 'dayFirst', label: constructDateOrderLabel('dayFirst') },
        { id: 'monthFirst', label: constructDateOrderLabel('monthFirst') }
    ];
}

function constructDateOrderLabel(dateOrderId: DateOrderId): string {
    return t(TEXT, dateOrderId === 'dayFirst' ? 'dateOrder.dayFirst.label' : 'dateOrder.monthFirst.label');
}

function constructDateOrderValue(columnId: string): string {
    return selectedDateOrders.value[columnId] ?? AUTO_OPTION_ID;
}

// The order changes nothing unless some of the column's dates could be read either way, such as 03/04/2024.
function isDateOrderFixed(columnId: string): boolean {
    return activeItemReading.value?.columnConfigs.at(Number(columnId))?.dateReadings == null;
}

// A column of numbers can be read with either decimal separator. Auto names the one detected. A derived column holds
// no numbers of its own.
function constructDecimalSeparatorOptions(columnId: string): SelectOption[] {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    if (columnConfig?.dataTypeId !== 'numeric' || isDerivedColumn(columnConfig)) return [];
    const detectedDecimalSeparatorId = detectedColumnTypes.value.at(Number(columnId))?.decimalSeparatorId;
    return [
        constructAutoOption(detectedDecimalSeparatorId == null ? undefined : constructDecimalSeparatorLabel(detectedDecimalSeparatorId)),
        { id: '.', label: constructDecimalSeparatorLabel('.') },
        { id: ',', label: constructDecimalSeparatorLabel(',') }
    ];
}

function constructDecimalSeparatorLabel(decimalSeparatorId: DecimalSeparatorId): string {
    return t(TEXT, decimalSeparatorId === ',' ? 'decimalSeparator.comma.label' : 'decimalSeparator.point.label');
}

function constructDecimalSeparatorValue(columnId: string): string {
    return selectedDecimalSeparators.value[columnId] ?? AUTO_OPTION_ID;
}

// Only a text column of the item has the choice. Undefined hides it.
function constructNullWordReading(columnId: string): 'empty' | 'text' | undefined {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    if (columnConfig?.dataTypeId !== 'string' || isDerivedColumn(columnConfig)) return undefined;
    return selectedNullWords.value[columnId] === true ? 'empty' : 'text';
}

// Only a text column of the item has the choice. Undefined hides it.
function constructBlankValueReading(columnId: string): 'empty' | 'text' | undefined {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    if (columnConfig?.dataTypeId !== 'string' || isDerivedColumn(columnConfig)) return undefined;
    return selectedBlankValues.value[columnId] === true ? 'empty' : 'text';
}

// The value of a column's type select.
function constructColumnTypeValue(columnId: string): string {
    const selectedColumnType = selectedColumnTypes.value[columnId];
    return selectedColumnType == null ? AUTO_OPTION_ID : constructColumnTypeId(selectedColumnType);
}

// The type a column is read as, named for its menu button, because the icon alone does not say it.
// Screen readers hear that a column is left out of the load with its type, because the ✕ that shows it is only seen.
function constructColumnTypeText(columnId: string): string {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    if (columnConfig == null) return '';
    const type = constructColumnTypeLabel(columnConfig);
    return isIgnoredColumn(columnId) ? t(TEXT, 'columnType.ignored.aria', { type }) : type;
}

function constructColumnDetailTitleKey(columnId: string): keyof typeof TEXT {
    const isSelected = Number(columnId) === selectedColumnIndex.value;
    if (isIgnoredColumn(columnId)) return isSelected ? 'columnDetail.close.ignored.label' : 'columnDetail.ignored.label';
    return isSelected ? 'columnDetail.close.label' : 'columnDetail.label';
}

// The icon for a column's type select. Undefined until the preview holds the column.
function constructColumnTypeIcon(columnId: string): Component | undefined {
    const columnConfig = activeItemReading.value?.columnConfigs.at(Number(columnId));
    return columnConfig == null ? undefined : getColumnTypeIcon(columnConfig);
}

function addColumnTypesResetIssue(itemReading: ItemReading): ItemReading {
    const issue: SampleIssue = {
        endLineNumber: undefined,
        fieldNumber: undefined,
        id: COLUMN_TYPES_RESET_ISSUE_ID,
        lineNumber: undefined,
        message: 'The column types were reset by the new reading.',
        severityId: 'info',
        value: undefined
    };
    return { ...itemReading, issues: [...itemReading.issues, issue] };
}

function addColumnsChangedIssue(itemReading: ItemReading): ItemReading {
    const issue: SampleIssue = {
        endLineNumber: undefined,
        fieldNumber: undefined,
        id: COLUMNS_CHANGED_ISSUE_ID,
        lineNumber: undefined,
        message: 'The columns of this item have changed, so the column types were reset.',
        severityId: 'warning',
        value: undefined
    };
    return { ...itemReading, issues: [...itemReading.issues, issue] };
}

// Refreshes the data view from its changed item, in the order an item is read. A fresh preview comes first, with the read
// choices kept, so the data view takes the item's new version. The same columns keep their types and are audited again
// as far as before. Different columns stop after the preview with their types reset, for the user to check them.
// 'shouldLoadRecords' is for a refresh chosen on Explore, which then opens to load the records.
async function refreshChangedItem(shouldLoadRecords: boolean): Promise<void> {
    const changedItemConfig = currentItemConfig.value;
    const readDataViewConfig = dataViewConfig.value; // As the data view read the item, before the fresh preview changes it.
    const readSampleConfig = readDataViewConfig?.sampleConfig;
    if (changedItemConfig == null || readDataViewConfig == null || readSampleConfig == null) return;
    const readAuditConfig = readDataViewConfig.contentAuditConfig;
    const readColumns = constructItemColumns(await parseDataViewSampleRecords(readDataViewConfig), constructAppliedReading(readSampleConfig).hasHeaders === true);

    readingIsChanged.value = true; // A refresh is the user's change, so the fresh preview goes into the data view with the item's new version.
    activeConnectionObjectConfig.value = changedItemConfig;
    itemAttempt.value++;
    await nextTick(); // The preview starts once the watcher sees the new item.
    await until(previewIsPending).toBe(false);
    const itemReading = activeItemReading.value;
    if (itemReading == null || hasItemFailed()) return;

    if (!areItemColumnsUnchanged(readColumns, constructItemColumns(itemReading.parsedRecords, itemReading.hasHeaders === true))) {
        resetColumnChoices(itemReading);
        return;
    }
    await handleStartAudit(constructRepeatAuditByteLimit(readAuditConfig));
    if (shouldLoadRecords && !hasItemFailed()) handleMoveToExploreStep();
}

// Read through a function, because the preview and the audit set the failure while a refresh awaits them.
function hasItemFailed(): boolean {
    return itemFailure.value != null;
}

function constructItemColumns(parsedRecords: ItemReading['parsedRecords'], hasHeaders: boolean): ItemColumns {
    const firstRecord = parsedRecords.at(0);
    return { columnCount: firstRecord?.length ?? 0, headerValues: hasHeaders ? firstRecord : undefined };
}

// The size the audit before the change read, so a refresh audits as much and no more. Undefined audits the whole item. A
// part of an item is audited to the offered size nearest to what was read, because an audit can stop just short of its
// size or just past it.
function constructRepeatAuditByteLimit(contentAuditConfig: ContentAuditConfig | undefined): number | undefined {
    if (contentAuditConfig == null) return PREVIEW_BYTE_LIMIT;
    if (contentAuditConfig.isComplete) return;
    let nearestByteLimit = PREVIEW_BYTE_LIMIT;
    for (const byteLimit of AUDIT_BYTE_LIMITS) {
        if (Math.abs(byteLimit - contentAuditConfig.byteCount) < Math.abs(nearestByteLimit - contentAuditConfig.byteCount)) nearestByteLimit = byteLimit;
    }
    return nearestByteLimit;
}

// The user's column choices were made for other columns, so they go, the detected types come back, and the preview says
// why.
function resetColumnChoices(itemReading: ItemReading): void {
    selectedColumnTypes.value = {};
    selectedDateOrders.value = {};
    selectedDecimalSeparators.value = {};
    selectedNullWords.value = {};
    selectedBlankValues.value = {};
    selectedIgnoredColumns.value = {};
    selectedColumnIndex.value = undefined;
    applyItemReading(addColumnsChangedIssue(applyChosenColumns(itemReading)), true);
}

// Auto, naming what detection found once it is known. A closed select shows only the value, to save room, and its muted
// italics say it is a default. The line after it sets it apart from the values it chooses between.
// Auto names what detection found, and how it was found when that is known.
// The tag for an encoding only iconv decodes, to spread into its option. The tag names the kind of encoding, which
// never changes, and a mark before it says whether the decoder tool that reads it is loaded. Empty for any other
// encoding.
function constructIconvTag(encodingId: string | undefined): Pick<SelectOption, 'tag' | 'tagLoadStateId' | 'tagTitle'> {
    if (encodingId == null || !ICONV_ENCODING_IDS.has(encodingId)) return {};
    const tagLoadStateId = decoderLoadStateId.value;
    return { tag: t(TEXT, 'encoding.iconv.label'), tagLoadStateId, tagTitle: t(TEXT, DECODER_LOAD_TEXT_KEYS[tagLoadStateId]) };
}

// The encoding an option of the encoding select stands for. Undefined for Auto, which reads the item as detected. A
// detected candidate stands for its encoding.
function resolveEncodingOptionId(optionId: string): string | undefined {
    return optionId === AUTO_OPTION_ID ? undefined : optionId.replace(DETECTED_ENCODING_OPTION_PREFIX, '');
}

// The item's text and records as one encoding reads them, for the compare dialog. Read the way the item is read now,
// with the same choice of headers, from the bytes the engine already has, so stepping through the encodings does not
// fetch the item each time.
async function readEncodingPreview(optionId: string): Promise<EncodingPreview> {
    const connectionConfig = assertDefined(activeConnectionConfig.value, 'No connection for this item.');
    const connectionNodeConfig = assertDefined(activeConnectionObjectConfig.value, 'No item to read.');
    const { processRequest } = await establishEngineWorker();
    const options: PreviewObjectOptions = { ...constructPreviewOptions(connectionNodeConfig, true), encodingId: resolveEncodingOptionId(optionId) };
    const previewObjectResult = await readPreviewWithDecoderLoad(options, () => processRequest('previewObject', connectionConfig, options) as Promise<PreviewObjectResult>);
    const hasHeaders = activeItemReading.value?.hasHeaders === true;
    const itemReading = applyPreviewHeaders(constructItemReading(previewObjectResult), hasHeaders);
    return {
        columnLabels: constructPreviewColumnLabels(itemReading),
        replacementCharacterCount: itemReading.replacementCharacterCount,
        rows: constructPreviewRows(itemReading.parsedRecords.slice(hasHeaders ? 1 : 0)),
        text: itemReading.text
    };
}

function constructAutoOption(detectedText?: string, isAssumed = false, sourceText?: string): SelectOption {
    let label = t(TEXT, 'readOption.auto.label');
    if (detectedText != null && sourceText != null) label = t(TEXT, 'readOption.autoFound.label', { source: sourceText, value: detectedText });
    else if (detectedText != null) label = t(TEXT, isAssumed ? 'readOption.autoAssumed.label' : 'readOption.autoDetected.label', { value: detectedText });
    return { closedLabel: detectedText, hasSeparatorAfter: true, id: AUTO_OPTION_ID, label };
}

function constructDataFormatSourceText(dataFormatSourceId: DataFormatSourceId | undefined): string | undefined {
    return dataFormatSourceId == null ? undefined : t(TEXT, `dataFormatSource.${dataFormatSourceId}.text`);
}

function constructEncodingSourceText(encodingSourceId: EncodingSourceId | undefined, confidenceLevel: number | undefined): string | undefined {
    if (encodingSourceId == null) return;
    if (encodingSourceId === 'detection' && confidenceLevel != null) return t(TEXT, 'encodingSource.detection.text', { confidence: formatPercent(confidenceLevel) });
    return t(TEXT, `encodingSource.${encodingSourceId}.text`);
}

function formatPercent(level: number): string {
    return new Intl.NumberFormat(localeId.value, { style: 'percent', maximumFractionDigits: 0 }).format(level);
}

// A file recognised as something other than data, such as a PDF or an image, has no format, so the type the preview
// detected names it instead. A container type names it by the item's extension, so a legacy Excel file reads 'XLS'.
function constructDataFormatText(dataFormatId: DataFormatId): string {
    const fileType = activeItemReading.value?.fileType;
    if (fileType == null || dataFormatId !== 'unknown') return constructDataFormatLabel(dataFormatId);
    const itemExtension = activeConnectionObjectConfig.value?.extension;
    const isNamedByItem = itemExtension != null && itemExtension !== '' && CONTAINER_FILE_TYPE_EXTENSIONS.has(fileType.ext);
    return (isNamedByItem ? itemExtension : fileType.ext).toUpperCase();
}

// The icon beside an option in the format select's open list, and whether it is greyed out, as the toolbar greys out a
// format with no reader yet. Auto shows the format detected.
function constructDataFormatOptionIcon(optionId: string): { iconConfig: DataFormatIconConfig | undefined; isPlanned: boolean } {
    const dataFormatId = optionId === AUTO_OPTION_ID ? detectedDataFormatId.value : (optionId as DataFormatId);
    return dataFormatId == null || !Object.hasOwn(DATA_FORMAT_ICON_CONFIGS, dataFormatId)
        ? { iconConfig: undefined, isPlanned: false }
        : { iconConfig: DATA_FORMAT_ICON_CONFIGS[dataFormatId as Exclude<DataFormatId, 'unknown'>], isPlanned: PLANNED_DATA_FORMAT_IDS.has(dataFormatId) };
}

function findParserToolConfig(parserId: string | undefined): LocalisedConfig<ToolConfig> | undefined {
    return allParserToolConfigs.value.find((parserToolConfig) => parserToolConfig.id === parserId);
}

// A parser that does not read the previewed format is listed, greyed out, but cannot be chosen.
function isParserUsable(parserId: string): boolean {
    return parserToolConfigs.value.some((parserToolConfig) => parserToolConfig.id === parserId);
}

function findStoreConfig(storeConnectorId: string): DataViewStoreConfig | undefined {
    return storeConfigs.value.find((storeConfig) => storeConfig.id === storeConnectorId);
}

// Why the parser cannot read with the typed value delimiters, if it cannot, from the limits the parser declares.
function constructOtherValueDelimitersError(texts: string[], parserId: string | undefined): string | undefined {
    const parserToolConfig = findParserToolConfig(parserId);
    const issue = findValueDelimiterIssue(parserToolConfig?.parser, texts);
    if (issue == null) return;
    const parser = parserToolConfig?.label ?? '';
    if (issue.reasonId === 'tooMany') return t(TEXT, 'valueDelimiter.otherText.tooMany.error', { parser });
    if (issue.reasonId === 'disallowedCharacter') return t(TEXT, 'valueDelimiter.otherText.disallowed.error', { character: constructTypedTextLabel(issue.character), parser });
    const parameters = { count: formatCount(issue.maxByteLength), parser };
    return t(TEXT, issue.maxByteLength === 1 ? 'valueDelimiter.otherText.tooLong.one.error' : 'valueDelimiter.otherText.tooLong.other.error', parameters);
}

// Why the parser cannot read with a typed quote, escape or comment character, if it cannot, from the limit the parser
// declares.
function constructOtherCharacterError(text: string, parserId: string | undefined): string | undefined {
    const parserToolConfig = findParserToolConfig(parserId);
    return isCharacterTooLong(parserToolConfig?.parser, text) ? t(TEXT, 'character.otherText.tooLong.error', { parser: parserToolConfig?.label ?? '' }) : undefined;
}

function findMaxValueDelimiterByteLength(parserId: string | undefined): number | undefined {
    return findParserToolConfig(parserId)?.parser?.maxValueDelimiterByteLength;
}

function canUseMultipleValueDelimiters(parserId: string | undefined): boolean {
    return findParserToolConfig(parserId)?.parser?.allowsMultipleValueDelimiters === true;
}

function canUseSetting(settingId: DelimitedTextSettingId, parserId: string | undefined): boolean {
    return canParserUseSetting(findParserToolConfig(parserId)?.parser, settingId);
}

// The delimited text settings as the dialog's choices stand, whatever the parser takes. 'Other…' with nothing typed is
// the setting's default.
function constructDelimitedTextReadingConfig(): DelimitedTextReadingConfig {
    const quoteOptionId = selectedQuoteOptionId.value;
    const escapeOptionId = selectedEscapeOptionId.value;
    const commentOptionId = selectedCommentOptionId.value;
    const recordDelimiterOptionId = selectedRecordDelimiterOptionId.value;
    const unevenRecordsOption = UNEVEN_RECORDS_ID_OPTIONS.find(({ optionId }) => optionId === selectedUnevenRecordsOptionId.value);
    const trimSpacesOption = TRIM_SPACES_ID_OPTIONS.find(({ optionId }) => optionId === selectedTrimSpacesOptionId.value);
    return {
        commentCharacter: commentOptionId === OTHER_OPTION_ID ? otherCommentText.value : (COMMENT_OPTIONS.find(({ id }) => id === commentOptionId)?.mark ?? ''),
        escapeCharacter: escapeOptionId === OTHER_OPTION_ID ? otherEscapeText.value || undefined : escapeOptionId === BACKSLASH_OPTION_ID ? '\\' : undefined,
        hasRelaxedQuotes: hasRelaxedQuotes.value,
        maxRecordLength: maxRecordLength.value === 0 ? undefined : maxRecordLength.value,
        quoteCharacter:
            quoteOptionId === NONE_OPTION_ID
                ? ''
                : quoteOptionId === OTHER_OPTION_ID
                  ? otherQuoteText.value || DEFAULT_DELIMITED_TEXT_READING_CONFIG.quoteCharacter
                  : (QUOTE_OPTIONS.find(({ id }) => id === quoteOptionId)?.mark ?? DEFAULT_DELIMITED_TEXT_READING_CONFIG.quoteCharacter),
        recordDelimiter:
            recordDelimiterOptionId === OTHER_OPTION_ID
                ? otherRecordDelimiterText.value || undefined
                : RECORD_DELIMITER_OPTIONS.find(({ id }) => id === recordDelimiterOptionId)?.recordDelimiterId,
        recordLimit: recordLimit.value === 0 ? undefined : recordLimit.value,
        shouldSkipEmptyLines: shouldSkipEmptyLines.value,
        shouldSkipEmptyRecords: shouldSkipEmptyRecords.value,
        skippedLineCount: skippedLineCount.value,
        trimSpacesId: trimSpacesOption?.trimSpacesId ?? DEFAULT_DELIMITED_TEXT_READING_CONFIG.trimSpacesId,
        unevenRecordsId: unevenRecordsOption?.unevenRecordsId ?? DEFAULT_DELIMITED_TEXT_READING_CONFIG.unevenRecordsId
    };
}

// Puts the dialog's choices back to the settings an item was saved with. A character or delimiter that is not one of
// the offered options goes into the field for 'Other…'.
function restoreDelimitedTextChoices(readingConfig: DelimitedTextReadingConfig): void {
    const { commentCharacter, escapeCharacter, quoteCharacter, recordDelimiter } = readingConfig;
    const recordDelimiterOption = RECORD_DELIMITER_OPTIONS.find(({ recordDelimiterId }) => recordDelimiterId === recordDelimiter);
    selectedRecordDelimiterOptionId.value = recordDelimiter == null ? AUTO_OPTION_ID : (recordDelimiterOption?.id ?? OTHER_OPTION_ID);
    otherRecordDelimiterText.value = recordDelimiter == null || recordDelimiterOption != null ? '' : recordDelimiter;

    const quoteOption = QUOTE_OPTIONS.find(({ mark }) => mark === quoteCharacter);
    selectedQuoteOptionId.value = quoteCharacter === '' ? NONE_OPTION_ID : (quoteOption?.id ?? OTHER_OPTION_ID);
    otherQuoteText.value = quoteCharacter === '' || quoteOption != null ? '' : quoteCharacter;
    selectedEscapeOptionId.value = escapeCharacter == null ? DEFAULT_OPTION_ID : escapeCharacter === '\\' ? BACKSLASH_OPTION_ID : OTHER_OPTION_ID;
    otherEscapeText.value = selectedEscapeOptionId.value === OTHER_OPTION_ID ? (escapeCharacter ?? '') : '';
    hasRelaxedQuotes.value = readingConfig.hasRelaxedQuotes;

    const commentOption = COMMENT_OPTIONS.find(({ mark }) => mark === commentCharacter);
    selectedCommentOptionId.value = commentCharacter === '' ? DEFAULT_OPTION_ID : (commentOption?.id ?? OTHER_OPTION_ID);
    otherCommentText.value = commentCharacter === '' || commentOption != null ? '' : commentCharacter;
    skippedLineCount.value = readingConfig.skippedLineCount;
    selectedUnevenRecordsOptionId.value = assertDefined(
        UNEVEN_RECORDS_ID_OPTIONS.find(({ unevenRecordsId }) => unevenRecordsId === readingConfig.unevenRecordsId),
        'Expected an uneven records option.'
    ).optionId;
    shouldSkipEmptyLines.value = readingConfig.shouldSkipEmptyLines;
    shouldSkipEmptyRecords.value = readingConfig.shouldSkipEmptyRecords;

    selectedTrimSpacesOptionId.value = assertDefined(
        TRIM_SPACES_ID_OPTIONS.find(({ trimSpacesId }) => trimSpacesId === readingConfig.trimSpacesId),
        'Expected a trim spaces option.'
    ).optionId;
    recordLimit.value = readingConfig.recordLimit ?? 0;
    maxRecordLength.value = readingConfig.maxRecordLength ?? 0;
}

// The offered options, then 'Other…' after a line, which shows what the user typed once they have.
function constructTypedChoiceOptions(
    offeredOptions: { closedLabelKey?: keyof typeof TEXT; id: string; labelKey: keyof typeof TEXT }[],
    typedText: string,
    otherLabelKey: keyof typeof TEXT,
    typedLabelKey: keyof typeof TEXT
): SelectOption[] {
    const lastOfferedId = offeredOptions.at(-1)?.id;
    const options: SelectOption[] = offeredOptions.map(({ closedLabelKey, id, labelKey }) => ({
        closedLabel: closedLabelKey == null ? undefined : t(TEXT, closedLabelKey),
        hasSeparatorAfter: id === lastOfferedId,
        id,
        label: t(TEXT, labelKey)
    }));
    const closedLabel = typedText === '' ? undefined : t(TEXT, typedLabelKey, { text: constructTypedTextLabel(typedText) });
    return [...options, { closedLabel, id: OTHER_OPTION_ID, label: t(TEXT, otherLabelKey) }];
}

// The character drawn as an option's icon. 'Other…' shows what is typed when it fits the icon's square, as a typed
// value delimiter does. Undefined for an option with no character of its own.
function resolveTypedChoiceMark(offeredOptions: { id: string; mark?: string }[], optionId: string, otherText: string): string | undefined {
    if (optionId !== OTHER_OPTION_ID) return offeredOptions.find(({ id }) => id === optionId)?.mark;
    return otherText.trim().length > 0 && otherText.length <= 2 ? otherText : undefined;
}

function resetQuoteChoices(): void {
    selectedQuoteOptionId.value = DEFAULT_OPTION_ID;
    otherQuoteText.value = '';
    selectedEscapeOptionId.value = DEFAULT_OPTION_ID;
    otherEscapeText.value = '';
    hasRelaxedQuotes.value = false;
}

function resolveUnevenRecordsIcon(optionId: string): Component {
    return assertDefined(
        UNEVEN_RECORDS_OPTIONS.find(({ id }) => id === optionId),
        'Expected an uneven records option.'
    ).icon;
}

function resolveTrimSpacesIcon(optionId: string): Component {
    return assertDefined(
        TRIM_SPACES_OPTIONS.find(({ id }) => id === optionId),
        'Expected a trim spaces option.'
    ).icon;
}

function resetStructureChoices(): void {
    skippedLineCount.value = 0;
    selectedCommentOptionId.value = DEFAULT_OPTION_ID;
    otherCommentText.value = '';
    selectedUnevenRecordsOptionId.value = DEFAULT_OPTION_ID;
    shouldSkipEmptyLines.value = false;
    shouldSkipEmptyRecords.value = false;
}

function resetValueChoices(): void {
    selectedTrimSpacesOptionId.value = DEFAULT_OPTION_ID;
    recordLimit.value = 0;
    maxRecordLength.value = 0;
}

// Reads the item with the typed delimiters, unless they are the ones already in use.
function applyOtherValueDelimiters(texts: string[]): void {
    const valueDelimiterId = constructOtherValueDelimiterId(...texts);
    if (valueDelimiterId === selectedValueDelimiterId.value) return;
    readingIsChanged.value = true;
    selectedValueDelimiterId.value = valueDelimiterId;
}

// Whether an option in the headers select stands for headers. Auto stands for what was detected, if anything was.
function resolveHasHeaders(optionId: string): boolean | undefined {
    return optionId === AUTO_OPTION_ID ? detectedHasHeaders.value : optionId === HEADERS_OPTION_IDS.yes;
}

// The delimiter an option in the record delimiter select stands for. Auto stands for the one detected. 'Other…' has
// none, because a typed delimiter can be any text.
function resolveRecordDelimiterId(optionId: string): RecordDelimiterId | undefined {
    if (optionId === AUTO_OPTION_ID) return activeItemReading.value?.recordDelimiterId; // eslint-disable-line unicorn/prefer-ternary -- A ternary here runs past the line limit.
    return RECORD_DELIMITER_OPTIONS.find(({ id }) => id === optionId)?.recordDelimiterId;
}

// The delimiter an option in the value delimiter select stands for. Auto stands for the one detected, and 'Other…' for
// the one typed, once there is one.
function resolveValueDelimiterId(optionId: string): ValueDelimiterId | undefined {
    if (optionId === AUTO_OPTION_ID) return detectedValueDelimiterId.value;
    if (optionId === OTHER_OPTION_ID) return selectedValueDelimiterId.value != null && isOtherValueDelimiterId(selectedValueDelimiterId.value) ? selectedValueDelimiterId.value : undefined;
    return VALUE_DELIMITER_CONFIGS.find(({ id }) => id === optionId)?.id;
}

// The delimiter whose icon an option shows in the value delimiter select's open list. 'Other…' with nothing typed yet
// has no delimiter, so it takes the '' placeholder, which draws an ellipsis, and its row is not left without an icon.
function resolveValueDelimiterOptionIconId(optionId: string): ValueDelimiterId | undefined {
    return resolveValueDelimiterId(optionId) ?? (optionId === OTHER_OPTION_ID ? '' : undefined);
}

// The field takes focus as it appears, so the user can type straight after choosing 'Other…'.
async function focusOtherValueDelimiter(): Promise<void> {
    await nextTick();
    (otherValueDelimiterComponent.value?.$el as HTMLElement | undefined)?.querySelector('input')?.focus();
}

// Sorted by label in the current language, because translation changes the order.
function findDataFormatGroupId(dataFormatId: DataFormatId): DataFormatGroupId | undefined {
    return dataFormatId === 'unknown' ? undefined : DATA_FORMAT_GROUP_IDS[dataFormatId];
}

function sortOptionsByLabel(options: SelectOption[]): SelectOption[] {
    return options.toSorted((left, right) => left.label.localeCompare(right.label, localeId.value));
}

// Only a format the app can read as data has tables to show, and only when something was parsed without an error.
// Markdown, a format not supported yet and one that never will be all show as text. A table or an API endpoint has no
// format, so its records show as a table whenever there are some. The table stays enabled while there is no preview, so
// the tabs do not flicker as it loads. A structure can be browsed unless an error stopped it being mapped at all.
function isPreviewTabDisabled(previewTabId: PreviewTabId): boolean {
    const itemReading = activeItemReading.value;
    if (itemReading == null) return false;
    const structureIsUnmapped = sampleHasErrorIssue.value && (detectedStructureIndex.value?.nodes.length ?? 0) === 0;
    const tableIsEmpty = sampleHasErrorIssue.value || itemReading.parsedRecords.length === 0 || (itemIsFile.value && !READABLE_DATA_FORMAT_IDS.has(itemReading.dataFormatId));
    return (previewTabId === 'structure' && (!previewIsStructured.value || structureIsUnmapped)) || (previewTabId === 'table' && tableIsEmpty);
}

// The next enabled tab in the direction given, wrapping round at either end.
function stepToEnabledPreviewTabIndex(previewTabIndex: number, step: 1 | -1): number {
    let nextIndex = previewTabIndex;
    do {
        nextIndex = (nextIndex + step + previewTabs.value.length) % previewTabs.value.length;
    } while (isPreviewTabDisabled(assertDefined(previewTabs.value[nextIndex]).id));
    return nextIndex;
}

function createPreviewTabElementId(previewTabId: PreviewTabId): string {
    return `${elementIdPrefix}-${previewTabId}-tab`;
}

// Whether the item is the data view's own, unchanged since, and its sample read the same way, so the data view's audit
// still applies.
function isSameAsSavedItem(dataViewConfig: DataViewConfig, connectionNodeConfig: ConnectionNodeConfig, itemReading: ItemReading): boolean {
    const savedNodeConfig = dataViewConfig.connectionNodeConfig;
    const savedSampleConfig = dataViewConfig.sampleConfig;
    if (savedNodeConfig == null || savedSampleConfig == null) return false;
    const savedReading = constructAppliedReading(savedSampleConfig);
    const reading = constructAppliedReading(itemReading);
    return (
        constructItemPath(savedNodeConfig) === constructItemPath(connectionNodeConfig) &&
        savedNodeConfig.lastModifiedAt === connectionNodeConfig.lastModifiedAt &&
        savedReading.dataFormatId === reading.dataFormatId &&
        savedReading.encodingId === reading.encodingId &&
        savedReading.parserId === reading.parserId &&
        savedReading.hasHeaders === reading.hasHeaders &&
        JSON.stringify(savedReading.structurePath) === JSON.stringify(reading.structurePath) &&
        JSON.stringify(savedReading.delimitedTextReadingConfig) === JSON.stringify(reading.delimitedTextReadingConfig) &&
        savedSampleConfig.recordDelimiterId === itemReading.recordDelimiterId &&
        savedReading.valueDelimiterId === reading.valueDelimiterId
    );
}

function resetPreviewState(): void {
    activeItemReading.value = undefined;
    activeContentAuditConfig.value = undefined;
    previewIsPending.value = false;
    previewTableColumnDefinitions.value = [];
    previewTableDataSource.value = {
        rowCount: 0,
        getRows: (): Promise<{ rows: Record<string, string | null>[] }> => Promise.resolve({ rows: [] })
    };
    text.value = undefined;
}

// A preview detects headers afresh, so the user's choice for this item, or the one saved with it, is put back. Otherwise
// reopening a saved item would change how it reads and lose its audit.
function applyHeaderChoice(itemReading: ItemReading, connectionNodeConfig: ConnectionNodeConfig): ItemReading | Promise<ItemReading> {
    const hasHeaders = findChosenHasHeaders(connectionNodeConfig);
    return hasHeaders == null || itemReading.dataFormatId !== 'dtv' ? itemReading : applyHeaders(itemReading, hasHeaders);
}

// The user's choice of whether the item has a header, or the one saved with it. Undefined while it is still detected.
function findChosenHasHeaders(connectionNodeConfig: ConnectionNodeConfig): boolean | undefined {
    const savedNodeConfig = dataViewConfig.value?.connectionNodeConfig;
    const savedHasHeaders =
        savedNodeConfig != null && constructItemPath(savedNodeConfig) === constructItemPath(connectionNodeConfig)
            ? dataViewConfig.value?.readingChoiceConfig?.hasHeaders
            : undefined;
    return selectedHasHeaders.value ?? savedHasHeaders;
}

function areHeadersChosen(): boolean {
    const connectionNodeConfig = activeConnectionObjectConfig.value;
    return connectionNodeConfig != null && findChosenHasHeaders(connectionNodeConfig) != null;
}

function applyHeaders(itemReading: ItemReading, hasHeaders: boolean): ItemReading | Promise<ItemReading> {
    const headersAreUnchanged = hasHeaders === itemReading.hasHeaders;
    return headersAreUnchanged ? applyPreviewHeaders(itemReading, hasHeaders) : recountPreviewColumns(itemReading, hasHeaders);
}

// The first record moves between the columns' names and their data, so every count changes. It runs in the engine, which
// does all the counting, and the records already read are enough.
async function recountPreviewColumns(itemReading: ItemReading, hasHeaders: boolean): Promise<ItemReading> {
    if (!activeConnectionConfig.value) return applyPreviewHeaders(itemReading, hasHeaders);
    const { processRequest } = await establishEngineWorker();
    const isComplete = itemReading.size != null && itemReading.size === activeConnectionObjectConfig.value?.size; // The preview holds the whole item, so what no value shows, such as a unit, is known not to be there.
    const options: RecountPreviewColumnsOptions = { hasHeaders, isComplete, parsedRecords: itemReading.parsedRecords };
    const columnConfigs = (await processRequest('recountPreviewColumns', activeConnectionConfig.value, options)) as ColumnAuditConfig[];
    return applyPreviewHeaders({ ...itemReading, columnConfigs }, hasHeaders);
}

// The labels already show the new choice, so the table stays as it is while the counts catch up. The types the user
// chose are kept, because the records have not changed.
async function recountActivePreview(hasHeaders: boolean): Promise<void> {
    const itemReading = activeItemReading.value;
    if (itemReading == null) return;
    const currentRequestId = ++previewRequestId.value;
    try {
        const recountedItemReading = await recountPreviewColumns(itemReading, hasHeaders);
        if (currentRequestId !== previewRequestId.value) return; // A newer choice owns the panel now.
        // The headers changed how the item reads, so an audit no longer describes it.
        activeContentAuditConfig.value = constructPreviewContentAuditConfig(
            recountedItemReading,
            recountedItemReading.issues.filter((issue) => !APP_ISSUE_IDS.has(issue.id)),
            Date.now(),
            recountedItemReading.size === activeConnectionObjectConfig.value?.size
        );
        detectedColumnTypes.value = constructDetectedColumnTypes(recountedItemReading);
        activeItemReading.value = applyChosenColumns(recountedItemReading);
        showPreviewColumns(activeItemReading.value);
    } catch (error) {
        if (currentRequestId !== previewRequestId.value) return; // A newer choice owns the panel now.
        itemFailure.value = raiseItemFailure('Failed to recount the preview columns.', 'dpuse-app.SelectItemPanel.recountActivePreview', error);
    }
}

// A store another tab has is shown as such, with a way to use it here, rather than as a failure. Returns whether it was.
function didShowHeldStore(error: unknown): boolean {
    if (findStoreErrorId(error) !== 'heldElsewhere') return false;
    storeIsHeldElsewhere.value = true;
    return true;
}

// A folder the browser must ask about again is shown as such, with a button that asks, rather than as a failure.
// Returns whether it was.
function didShowAccessNeeded(error: unknown, path: string): boolean {
    const folderName = findAccessNeededFolderName(error, path);
    if (folderName == null) return false;
    handleAccessNeeded(folderName, retryListAndItem);
    return true;
}

function retryListAndItem(): void {
    handleRetryList();
    handleRetryItem();
}

// An item's failure, or none when the item is in a store another tab has, or in a folder the browser must ask about
// again, which the panel shows instead.
function raiseItemFailure(message: string, locator: string, error: unknown): AppFailure | undefined {
    const isShown = didShowHeldStore(error) || didShowAccessNeeded(error, activeConnectionObjectConfig.value?.folderPath ?? currentFolderPath.value);
    return isShown ? undefined : raiseFailure(new AppError(message, locator, { data: { typeId: 'handled' }, cause: error }));
}

// A saved audit of this item, read this way, replaces what opening it found, so returning to the step does not lose it.
// Otherwise the columns found on opening stay, each with any type saved for it.
function applySavedAudit(itemReading: ItemReading, connectionNodeConfig: ConnectionNodeConfig): ItemReading {
    const savedConfig = dataViewConfig.value;
    const savedContentAuditConfig = savedConfig?.contentAuditConfig;
    if (savedConfig == null || savedContentAuditConfig == null || !isSameAsSavedItem(savedConfig, connectionNodeConfig, itemReading)) {
        return applyChosenColumns(itemReading);
    }
    activeContentAuditConfig.value = savedContentAuditConfig;
    selectedColumnTypes.value = constructChosenColumnTypes(savedConfig);
    selectedDateOrders.value = constructChosenDateOrders(savedConfig.columnChoiceConfigs);
    selectedDecimalSeparators.value = constructChosenDecimalSeparators(savedConfig.columnChoiceConfigs);
    selectedNullWords.value = constructChosenNullWords(savedConfig.columnChoiceConfigs);
    selectedBlankValues.value = constructChosenBlankValues(savedConfig.columnChoiceConfigs);
    selectedIgnoredColumns.value = constructChosenIgnoredColumns(savedConfig.columnChoiceConfigs);
    return applyAuditColumns(itemReading, savedContentAuditConfig.columns);
}

// Puts an audit's columns on the item, keeping the types and decimal separators the user chose.
function applyAuditColumns(itemReading: ItemReading, columnConfigs: ColumnAuditConfig[]): ItemReading {
    const columnItemReading = applyPreviewHeaders({ ...itemReading, columnConfigs }, itemReading.hasHeaders === true);
    detectedColumnTypes.value = constructDetectedColumnTypes(columnItemReading);
    return applyChosenColumns(columnItemReading);
}

// The types first, because putting a detected type back also puts back the detected date order and decimal separator.
function applyChosenColumns(itemReading: ItemReading): ItemReading {
    const typedItemReading = applyPreviewColumnTypes(itemReading, selectedColumnTypes.value, detectedColumnTypes.value);
    const separatedItemReading = applyPreviewDecimalSeparators(typedItemReading, selectedDecimalSeparators.value, selectedColumnTypes.value);
    return applyPreviewNullWordChoices(applyPreviewDateOrders(separatedItemReading, selectedDateOrders.value), selectedNullWords.value);
}

// Reads up to the preview's limit, the same way the item is read now, and shows the larger records and text. Nothing to do
// once the preview has reached the limit or holds the whole item.
async function readLargerPreview(): Promise<AuditObjectContentResult | undefined> {
    const itemReading = activeItemReading.value;
    const connectionNodeConfig = activeConnectionObjectConfig.value;
    if (itemReading == null || connectionNodeConfig == null || !activeConnectionConfig.value) return;
    const previewSize = itemReading.size ?? 0;
    if (previewSize >= PREVIEW_BYTE_LIMIT || previewSize === connectionNodeConfig.size) return;

    const currentRequestId = ++previewRequestId.value;
    previewIsPending.value = true;
    try {
        const { processRequest } = await establishEngineWorker();
        const options: PreviewObjectOptions = { ...constructPreviewOptions(connectionNodeConfig, true), chunkSize: PREVIEW_BYTE_LIMIT };
        const previewObjectResult = (await processRequest('previewObject', activeConnectionConfig.value, options)) as PreviewObjectResult;
        if (currentRequestId !== previewRequestId.value) return;
        // More of the item gives detection more to go on, so its result replaces the first one.
        detectedReadingConfig.value = previewObjectResult.readingConfig;
        detectedEncodingCandidates.value = detectedReadingConfig.value.encodingCandidates;
        recordDetectedValues(previewObjectResult.readingConfig);
        // More records can show a header the first preview missed, unless the user chose whether there is one.
        const detectedReading = constructItemReading(previewObjectResult);
        const headersAreFound = itemReading.hasHeaders !== true && !areHeadersChosen() && detectedReading.hasHeaders === true;
        const largerReading = await applyHeaders(detectedReading, itemReading.hasHeaders === true || headersAreFound);
        if (currentRequestId !== previewRequestId.value) return;
        activeItemReading.value = applyPreviewHeaders(
            { ...itemReading, issues: largerReading.issues, parsedRecords: largerReading.parsedRecords, size: largerReading.size, text: largerReading.text },
            largerReading.hasHeaders === true
        );
        text.value = largerReading.text;
        showPreviewTable(activeItemReading.value);
        return { contentAuditConfig: constructFirstContentAuditConfig(previewObjectResult.contentAuditConfig, largerReading), hasHeaders: largerReading.hasHeaders === true };
    } finally {
        if (currentRequestId === previewRequestId.value) previewIsPending.value = false; // A newer selection owns the busy state now.
    }
}

// What opening an item audited, with its columns named and its records counted the way the headers are now set.
function constructFirstContentAuditConfig(contentAuditConfig: ContentAuditConfig, itemReading: ItemReading): ContentAuditConfig {
    return {
        ...contentAuditConfig,
        columns: itemReading.columnConfigs,
        recordCount: Math.max(0, itemReading.parsedRecords.length - (itemReading.hasHeaders === true ? 1 : 0))
    };
}

// The types saved with this item. A different item starts with none.
function constructSavedColumnTypes(connectionNodeConfig: ConnectionNodeConfig): ChosenColumnTypes {
    const savedNodeConfig = dataViewConfig.value?.connectionNodeConfig;
    const isSavedItem = savedNodeConfig != null && constructItemPath(savedNodeConfig) === constructItemPath(connectionNodeConfig);
    return isSavedItem ? constructChosenColumnTypes(dataViewConfig.value) : {};
}

// The decimal separators saved with this item. A different item starts with none.
function isSavedItem(connectionNodeConfig: ConnectionNodeConfig): boolean {
    const savedNodeConfig = dataViewConfig.value?.connectionNodeConfig;
    return savedNodeConfig != null && constructItemPath(savedNodeConfig) === constructItemPath(connectionNodeConfig);
}

function constructSavedDecimalSeparators(connectionNodeConfig: ConnectionNodeConfig): ChosenDecimalSeparators {
    const savedNodeConfig = dataViewConfig.value?.connectionNodeConfig;
    const isSavedItem = savedNodeConfig != null && constructItemPath(savedNodeConfig) === constructItemPath(connectionNodeConfig);
    return isSavedItem ? constructChosenDecimalSeparators(dataViewConfig.value?.columnChoiceConfigs) : {};
}

function constructDetectedColumnTypes({ columnConfigs }: ItemReading): DetectedColumnType[] {
    return columnConfigs.map(({ dataSubtypeId, dataTypeId, dateOrderId, decimalSeparatorId }) => ({ dataSubtypeId, dataTypeId, dateOrderId, decimalSeparatorId }));
}

// A new read choice stays on the current tab, so the user can compare the readings, unless the new reading disables it.
function applyItemReading(itemReading: ItemReading, isNewReadChoice: boolean): void {
    activeItemReading.value = itemReading;
    if (!isNewReadChoice || isPreviewTabDisabled(currentPreviewTabId.value)) currentPreviewTabId.value = establishFirstPreviewTabId(itemReading);
    text.value = itemReading.text;
    showPreviewTable(itemReading);
}

// Every record is at hand, so a column fits its widest value. A number is measured with its decimal padding, and the room
// for the icon is kept for a column with invalid values. The padding comes from the column, not the value's state, because
// the engine reports the states after the table is built. A numeric column has no width limit, because a number cut off
// would lose its decimal point's place in the column.
function constructPreviewColumnWidth(itemReading: ItemReading, label: string, columnIndex: number): number {
    const columnConfig = itemReading.columnConfigs[columnIndex];
    const isNumeric = columnConfig.dataTypeId === 'numeric';
    const columnEnding = isNumeric ? constructColumnEnding(columnConfig.validFormats) : '';
    const dataOffset = itemReading.hasHeaders === true ? 1 : 0;
    const values = itemReading.parsedRecords.slice(dataOffset).map((record) => {
        const value = record[columnIndex] ?? '';
        if (!isNumeric || value.trim() === '') return value;
        const { hiddenPadding, shownPadding } = constructDecimalPadding(value, columnConfig, columnEnding);
        return `${value}${shownPadding}${hiddenPadding}`;
    });
    const fittedWidth = constructFittedColumnWidth(label, values, {
        cellExtraPx: (columnValueCounts.value[columnIndex]?.invalidCount ?? 0) > 0 ? PREVIEW_INVALID_ICON_WIDTH_PX : 0,
        headerExtraPx: PREVIEW_COLUMN_MARKS_WIDTH_PX + HEADER_TAB_INSET_PX,
        maximumWidthPx: isNumeric ? Infinity : undefined
    });
    return Math.max(fittedWidth, MINIMUM_FITTED_PREVIEW_COLUMN_WIDTH_PX);
}

// The table's rows, each holding a record's values by column position.
function constructPreviewRows(records: ItemReading['parsedRecords']): Record<string, string | null>[] {
    return records.map((record) => Object.fromEntries(record.map((value, index) => [String(index), value])) as Record<string, string | null>);
}

function constructPreviewColumnLabels(itemReading: ItemReading): string[] {
    return itemReading.columnConfigs.filter((config) => !isDerivedColumn(config)).map((config, index) => config.label.en ?? String(index));
}

function showPreviewTable(itemReading: ItemReading): void {
    showPreviewColumns(itemReading);

    const dataOffset = itemReading.hasHeaders === true ? 1 : 0;
    const previewRows = constructPreviewRows(itemReading.parsedRecords.slice(dataOffset));

    previewTableDataSource.value = {
        rowCount: previewRows.length,
        getRows: (start: number, end: number): Promise<{ rows: Record<string, string | null>[] }> => Promise.resolve({ rows: previewRows.slice(start, end) })
    };
}

// Run whenever the columns change with the records staying the same, such as after an audit, because a column's longest
// decimal decides how much room its numbers need. The records stay in place, so the table keeps its scroll position.
// A derived column, such as a currency column, is not in the item's records, so the records table leaves it out. It
// comes after every column of the item, so the others keep their positions.
function showPreviewColumns(itemReading: ItemReading): void {
    const previewColumnLabels = constructPreviewColumnLabels(itemReading);

    // Columns are keyed by position, not header text. TanStack reads a dot in an 'accessorKey' as a nested path, and two
    // columns with the same header text would share one key.
    previewTableColumnDefinitions.value = previewColumnLabels.map<ColumnDef<TableFeatureSet, Record<string, string | null>>>((label, index) => ({
        accessorKey: String(index),
        header: label,
        minSize: MINIMUM_PREVIEW_COLUMN_WIDTH_PX,
        size: constructPreviewColumnWidth(itemReading, label, index)
    }));
}

// The tab that shows the item as its format suggests: data as a table, anything else as text. Data with no usable
// table opens on the text, so the user can see why, or on the details for a table, which has no text tab. Every other
// tab stays available, apart from a disabled table.
function establishFirstPreviewTabId(itemReading: ItemReading): PreviewTabId {
    const requestedColumnIndex = (history.state as { columnIndex?: number } | null)?.columnIndex;
    if (requestedColumnIndex != null) {
        selectedColumnIndex.value = requestedColumnIndex; // Sent here to check this column, whose detail opens over the table.
    }
    const tableIsUsable = itemReading.parsedRecords.length > 0 && itemReading.issues.every((issue) => issue.severityId !== 'error');
    if (tableIsUsable && (!itemIsFile.value || TABLE_DATA_FORMAT_IDS.has(itemReading.dataFormatId))) return 'table';
    if (previewIsStructured.value && !isPreviewTabDisabled('structure')) return 'structure'; // No part, or several, read as the table, so the user chooses one.
    return itemIsFile.value ? 'text' : 'details';
}

function formatCount(count: number): string {
    return formatNumberAsDecimalNumber(count, 0, 0, localeId.value);
}

function constructRecordsText(recordCount: number): string {
    return t(TEXT, recordCount === 1 ? 'record.one.text' : 'record.other.text', { count: formatCount(recordCount) });
}

function constructShortRecordsText(recordCount: number): string {
    return t(TEXT, recordCount === 1 ? 'record.short.one.text' : 'record.short.other.text', { count: formatCount(recordCount) });
}

function constructRunningAuditText(records: string, percentageText: string | undefined, elapsedDuration: number): string {
    const duration = formatElapsedDuration(elapsedDuration);
    return percentageText == null
        ? t(TEXT, 'audit.running.text', { duration, records })
        : t(TEXT, 'audit.running.percentage.text', { duration, percentage: percentageText, records });
}

// What a finished audit read, then how many records it could not read, when there are any, so the status says so even
// where the list of issues has scrolled out of view.
function constructDoneAuditText(contentAuditConfig: ContentAuditConfig, records: string, percentageText: string | undefined): string {
    const status = constructAuditedText(contentAuditConfig, records, percentageText);
    const issueCount = contentAuditConfig.issueCount ?? 0;
    if (issueCount === 0) return status;
    return t(TEXT, issueCount === 1 ? 'audit.issues.one.text' : 'audit.issues.other.text', { count: formatCount(issueCount), status });
}

function constructAuditedText(contentAuditConfig: ContentAuditConfig, records: string, percentageText: string | undefined): string {
    const duration = formatFinishedDuration(contentAuditConfig.duration);
    if (contentAuditConfig.isComplete) {
        if (contentAuditConfig.recordCount === 0) return t(TEXT, 'audit.complete.zero.text', { duration });
        if (contentAuditConfig.recordCount === 1) return t(TEXT, 'audit.complete.one.text', { duration });
        return t(TEXT, 'audit.complete.other.text', { duration, records });
    }
    return percentageText == null ? t(TEXT, 'audit.done.text', { duration, records }) : t(TEXT, 'audit.done.percentage.text', { duration, percentage: percentageText, records });
}

// For a narrow screen: the records and the percentage, without the time or the issue count. They say 'recs' for records.
function constructShortRunningAuditText(records: string, percentageText: string | undefined): string {
    return percentageText == null ? t(TEXT, 'audit.running.short.text', { records }) : t(TEXT, 'audit.running.short.percentage.text', { percentage: percentageText, records });
}

function constructShortDoneAuditText(contentAuditConfig: ContentAuditConfig, records: string, percentageText: string | undefined): string {
    if (contentAuditConfig.isComplete && contentAuditConfig.recordCount > 1) return t(TEXT, 'audit.done.short.complete.text', { records });
    return percentageText == null ? t(TEXT, 'audit.done.short.text', { records }) : t(TEXT, 'audit.done.short.percentage.text', { percentage: percentageText, records });
}

function constructChildCountText(childCount: number): string {
    return t(TEXT, childCount === 1 ? 'folder.childCount.one.text' : 'folder.childCount.other.text', { count: formatCount(childCount) });
}

// Navigate to a folder. Setting currentFolderPath is all that's needed: connectionNodeConfigsDataSource picks it
// up reactively, producing a new DataSource object that useDataWindow detects and fetches fresh blocks for.
function loadFolderNodes(connectionConfig: LocalisedConfig<ConnectionConfig> | undefined, folderPath: string): void {
    if (connectionConfig == null) return;
    currentFolderPath.value = folderPath;
}
</script>

<template>
    <div v-if="storeIsHeldElsewhere" class="flex flex-1 flex-col items-center justify-center gap-y-2 px-4 text-center text-sm text-muted">
        <p>{{ t(TEXT, 'store.heldElsewhere.text') }}</p>
        <ActionWrapper class="text-accent hover:underline" @click="handleRetryHeldStore">{{ t(TEXT, 'store.retry.label') }}</ActionWrapper>
        <ActionWrapper class="text-accent hover:underline" @click="handleTakeOverStore">{{ t(TEXT, 'store.takeOver.label') }}</ActionWrapper>

        <ConfirmDialog
            :confirm-label="t(TEXT, 'store.takeOver.label')"
            confirm-variant="guarded"
            :is-open="takeOverConfirmIsOpen"
            :message="t(TEXT, 'store.takeOver.confirm.text')"
            :title="t(TEXT, 'store.takeOver.confirm.title')"
            @cancel="cancelTakeOver"
            @confirm="confirmTakeOver"
        />
    </div>

    <!-- Local Files ─ Only Chrome and Edge can open a folder on the user's computer, so another browser has nothing to list
         and is told where it works. -->
    <div v-else-if="connectionReadsLocalFolders && !CAN_OPEN_LOCAL_FOLDERS" class="flex flex-1 flex-col items-center justify-center gap-y-2 px-4 text-center text-sm text-muted">
        <p>{{ t(TEXT, 'localFolder.unsupported.text') }}</p>
    </div>

    <div v-else-if="accessNeeded != null" class="flex flex-1 flex-col items-center justify-center gap-y-2 px-4 text-center text-sm text-muted">
        <p>{{ t(TEXT, 'localFolder.accessNeeded.text', { folder: accessNeeded.folderName }) }}</p>
        <ActionWrapper class="text-accent hover:underline" @click="handleAllowLocalFolderAccess">{{ t(TEXT, 'localFolder.allowAccess.label') }}</ActionWrapper>
    </div>

    <ErrorNotice v-else-if="listFailure" :failures="[listFailure]" @retry="handleRetryList" />

    <GridDetailPanel
        v-else
        ref="gridDetailPanel"
        :selected-item="activeConnectionObjectConfig"
        :add-label="addPillIsInActionRow ? undefined : addLabel"
        :data-source="connectionNodeConfigsDataSource"
        :is-compact="true"
        :max-grid-width="GRID_DETAIL_MASTER_LIST_WIDTH"
        @add="handleAdd"
    >
        <!-- Explore ─ In the header slot because it is always rendered. It stays in the pill, dimmed until an item that
             is data has previewed and its audit has finished, because it is the step's way on. -->
        <template #header>
            <Teleport defer :to="`#${DATA_VIEW_ADD_ACTION_ID}`">
                <Transition name="dpuse-pill-segment">
                    <PillSegment v-if="addPillIsShownInActionRow" :icon="PlusIcon" :label="addLabel ?? ''" @click="handleAdd" />
                </Transition>
            </Teleport>
            <Teleport defer :to="`#${DATA_VIEW_STEP_ACTION_ID}`">
                <PillSegment
                    :disabled="itemFailure != null || !previewIsSelectable || auditIsRunning"
                    :disabled-reason="exploreDisabledReason"
                    :icon="MoveRightIcon"
                    is-step-action
                    :label="t(TEXT, 'explore.label')"
                    @click="handleMoveToExploreStep"
                />
            </Teleport>

            <!-- File Dialogs ─ In the header slot because it is always rendered. Each is mounted only while open, so it
                 starts afresh every time. -->
            <AddFilesDialog
                v-if="addFilesDialogIsOpen"
                :abort-write="abortFileWrite"
                :can-create-folder="connectorHasAction(activeConnectionConfig, 'createFolder')"
                :create-folder="createFolderInCurrentFolder"
                :folder-label="currentFolderLabel"
                :write-file="writeFileToCurrentFolder"
                @change="handleChangeFiles"
                @close="handleCloseAddFiles"
            />
            <RenameNodeDialog
                v-if="renamingNodeConfig"
                :current-name="renamingNodeConfig.label"
                :is-folder="renamingNodeConfig.typeId === 'folder'"
                :rename="renameNode"
                @close="handleCloseRenameNode"
                @rename="handleRenamedNode"
            />
            <ConfirmDialog
                :confirm-label="t(TEXT, 'node.delete.label')"
                :is-open="deleteNodeConfirmIsOpen"
                :message="
                    t(TEXT, deletingNodeConfig?.typeId === 'folder' ? 'node.delete.folder.text' : 'node.delete.file.text', {
                        folder: currentFolderLabel,
                        label: deletingNodeConfig?.label ?? ''
                    })
                "
                :title="t(TEXT, deletingNodeConfig?.typeId === 'folder' ? 'node.delete.folder.title' : 'node.delete.file.title')"
                @cancel="cancelDeleteNode"
                @confirm="confirmDeleteNode"
            />
            <ConfirmDialog
                :confirm-label="t(TEXT, 'localFolder.remove.label')"
                :is-open="removeFolderConfirmIsOpen"
                :message="t(TEXT, 'localFolder.remove.text', { label: removingFolderConfig?.label ?? '' })"
                :title="t(TEXT, 'localFolder.remove.title')"
                @cancel="cancelRemoveFolder"
                @confirm="confirmRemoveFolder"
            />
        </template>

        <template #item="{ item }">
            <!-- <ConfigCard v-if="item" :actions="[{ typeId: 'info', onClick: () => getInfo(item) }]" :config="item" :is-compact="true" @click="handleSelectConnectionNode(item)" /> -->
            <!-- The icon and the overline tell a folder, which opens, from an item, which is picked. The overline is not shown
                 on a compact row, but it is read out before the name, so screen readers hear which one it is too. -->
            <ConfigCard
                v-if="item"
                :actions="constructNodeActions(item)"
                :config="item"
                :fallback-icon="item.typeId === 'folder' ? FolderIcon : itemTypeIcon"
                :is-compact="true"
                :overline="t(TEXT, item.typeId === 'folder' ? 'folder.label' : `${itemSubject}.label`)"
                :selected="item.id === activeConnectionObjectConfig?.id"
                @click="handleSelectConnectionNode(item)"
            >
                <!-- Child Count ─ Only the number on screen, because a folder holds nothing but items. Screen readers hear
                     the whole phrase, so the number is not read out alone. -->
                <template v-if="item.typeId === 'folder' && item.childCount != null" #note>
                    <span aria-hidden="true">{{ formatCount(item.childCount) }}</span>
                    <span class="sr-only">{{ constructChildCountText(item.childCount) }}</span>
                </template>
            </ConfigCard>
        </template>

        <template #detail="{ item }">
            <ErrorNotice v-if="itemFailure" :failures="[itemFailure]" @retry="handleRetryItem" />
            <!-- Item Changed ─ The item opens as it was saved, so a change in its source is shown here rather than read by
                 itself. The user refreshes the data view from the changed item, or ignores the change. -->
            <ItemChangedNotice
                v-else-if="savedItemChangeIsShown && itemChangedAt != null"
                :changed-at="itemChangedAt"
                :is-disabled="readChoicesAreLocked"
                @ignore="ignoreItemChange"
                @refresh="handleRefreshChangedItem"
            />
            <!-- Preview Toolbar ─ One row over the preview only, so the breadcrumbs keep the whole header row. Clipped, so
                 on a screen too narrow even for its last stage it is cut off rather than pushing past the page's edge. The
                 grey of the table's column headers, so the bottom line divides it from them. The line is an inset shadow
                 rather than a border, because a border takes 1px from the toolbar's 40px. Its commands are cells as
                 high as the toolbar ('BAR_CLASSES'), so it has no padding or gaps of its own. -->
            <div
                v-if="itemFailure == null"
                ref="previewToolbar"
                class="relative flex h-10 flex-none items-center overflow-x-clip bg-backdrop text-sm text-muted shadow-[inset_0_-1px_0_var(--color-separator)]"
                :class="BAR_CLASSES"
            >
                <!-- Read Choices ─ How the item is read and where it loads. Only the format's name truncates as the row
                     narrows, and only to 'min-w-22', a few letters, because less says nothing. The other values are too
                     short to say anything once cut, so the toolbar's next stage hides them all instead. After that the
                     choices leave the row one at a time, from the right. The reading options dialog, opened by the
                     more options button, has every choice, so one that has left the row can still be made. -->
                <template v-if="previewFormatText">
                    <!-- Read Order ─ The format first, because it decides which of the other choices apply, so the start of the
                         row stays put. Then its encoding, the value delimiter that splits each line and whether the first
                         record is headers. A setting the item's source decides shows read only, in the same place, so the
                         order never changes. Choosing format, encoding or value delimiter reads the item again. A binary
                         file has no encoding, and only delimited text has a value delimiter and headers. -->
                    <!-- Each select is a cell as high as the toolbar. -->
                    <template v-if="!readChoiceIsFolded.format">
                        <SelectInput
                            v-if="previewFormatText && !readingIsFixed"
                            v-model="previewDataFormatId"
                            :is-default="selectedDataFormatId == null"
                            :class="formatChoiceClass"
                            :description="previewFormatSupport ? t(TEXT, previewFormatSupport.ariaKey) : undefined"
                            :disabled="readChoicesAreLocked"
                            is-bar-cell
                            is-compact
                            :is-value-hidden="readChoiceValuesAreHidden"
                            :label="t(TEXT, 'format.label')"
                            label-hidden
                            :options="dataFormatOptions"
                            :tone="selectedDataFormatId == null ? undefined : 'info'"
                        >
                            <!-- One icon: the format's own for a format the app can read or plans to, greyed out while
                                 it has no reader, and otherwise why it cannot be read. -->
                            <template #icon>
                                <ConfigIcon
                                    v-if="(previewFormatSupport?.id === 'supported' || previewFormatSupport?.id === 'planned') && previewFormatIconConfig"
                                    class="size-5 flex-none"
                                    :class="{ 'opacity-60 grayscale': previewFormatSupport.id === 'planned' }"
                                    :icon="previewFormatIconConfig.icon"
                                    :icon-dark="previewFormatIconConfig.iconDark"
                                />
                                <component
                                    :is="previewFormatSupport.icon"
                                    v-else-if="previewFormatSupport?.icon && previewFormatSupport.id !== 'supported'"
                                    aria-hidden="true"
                                    class="size-5 flex-none"
                                    :class="previewFormatSupport.colorClass"
                                    :stroke-width="2.5"
                                />
                            </template>
                            <!-- Each format's icon in the open list, the same size as the closed select's. The box keeps its
                                 size when there is no icon, so every label lines up. -->
                            <template #option-icon="{ option }">
                                <span class="flex size-5 flex-none">
                                    <ConfigIcon
                                        class="size-full"
                                        :class="{ 'opacity-60 grayscale': constructDataFormatOptionIcon(option.id).isPlanned }"
                                        :icon="constructDataFormatOptionIcon(option.id).iconConfig?.icon"
                                        :icon-dark="constructDataFormatOptionIcon(option.id).iconConfig?.iconDark"
                                    />
                                </span>
                            </template>
                        </SelectInput>
                    </template>
                    <template v-if="!readChoiceIsFolded.encoding">
                        <SelectInput
                            v-if="activeItemReading?.encodingId != null && !readingIsFixed"
                            v-model="previewEncodingId"
                            :is-default="selectedEncodingId == null"
                            class="flex-none"
                            :disabled="readChoicesAreLocked"
                            is-bar-cell
                            is-compact
                            :is-value-hidden="readChoiceValuesAreHidden"
                            :label="t(TEXT, 'encoding.label')"
                            label-hidden
                            :options="encodingOptions"
                            :tone="encodingSelectTone"
                        >
                            <template #icon><LanguagesIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" /></template>
                        </SelectInput>
                        <!-- Compare Encodings ─ A button, not an entry in the encoding select, because a select holds
                             values and choosing one must not open a dialog. It is its icon alone, named by its tooltip.
                             It leaves the row with the encoding select, so the two are never apart. The icon is the one
                             in the dialog's title. -->
                        <ActionWrapper
                            v-if="activeItemReading?.encodingId != null && !readingIsFixed"
                            class="max-w-full min-w-0 gap-x-1 text-sm text-content hover:state-hover active:state-press disabled:opacity-50"
                            :class="BAR_CELL_CLASSES"
                            :disabled="readChoicesAreLocked"
                            :title="t(TEXT, 'encoding.compare.label')"
                            @click="handleOpenEncodingDialog"
                        >
                            <ArrowLeftRightIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                            <span class="sr-only">{{ t(TEXT, 'encoding.compare.label') }}</span>
                        </ActionWrapper>
                    </template>
                    <!-- Fixed Read Settings ─ In place of the selects, for an item whose source says how it is read, and
                         in their places, each leaving the row as the select it stands for does. The title says why
                         they cannot be changed. -->
                    <template v-for="setting in fixedReadSettingsBeforeParser" :key="setting.id">
                        <span
                            v-if="!readChoiceIsFolded[setting.id]"
                            class="flex h-7 max-w-full min-w-0 items-center gap-x-1 pr-2.5 pl-(--bar-cell-start,0.625rem) text-sm text-content"
                            :class="setting.id === 'format' ? formatChoiceClass : 'flex-none'"
                            :title="t(TEXT, 'readSetting.declared.text')"
                        >
                            <component :is="setting.icon" v-bind="setting.iconProps" aria-hidden="true" class="size-5 flex-none text-muted" />
                            <span class="sr-only">{{ t(TEXT, setting.labelKey) }}</span>
                            <span class="min-w-0 truncate" :class="{ 'sr-only': readChoiceValuesAreHidden }">{{ setting.value }}</span>
                        </span>
                    </template>
                    <template v-if="!readChoiceIsFolded.valueDelimiter">
                        <SelectInput
                            v-if="valueDelimiterIsChoosable"
                            v-model="previewValueDelimiterId"
                            :is-default="selectedValueDelimiterId == null"
                            class="flex-none"
                            :disabled="readChoicesAreLocked"
                            is-bar-cell
                            is-compact
                            :is-value-hidden="readChoiceValuesAreHidden"
                            :label="t(TEXT, 'valueDelimiter.label')"
                            label-hidden
                            :options="valueDelimiterOptions"
                            :tone="otherValueDelimiterError ? 'warning' : selectedValueDelimiterId == null ? undefined : 'info'"
                        >
                            <!-- The chosen delimiter's own mark, or the detected one's on Auto, as a key cap, because it can stand
                                 alone when the toolbar hides the value. The open list shows each mark plain, beside its name.
                                 Before anything is detected there is no mark, so a generic icon stands in. -->
                            <template #icon>
                                <ValueDelimiterIcon
                                    v-if="resolveValueDelimiterId(previewValueDelimiterId)"
                                    is-key-cap
                                    :value-delimiter-id="resolveValueDelimiterId(previewValueDelimiterId)"
                                />
                                <SeparatorVerticalIcon v-else aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                            </template>
                            <template #option-icon="{ option }"><ValueDelimiterIcon :value-delimiter-id="resolveValueDelimiterOptionIconId(option.id)" /></template>
                        </SelectInput>
                        <!-- Other Value Delimiter ─ Beside its select, once 'Other…' is chosen. It holds no more characters
                             than the parser in use reads. A delimiter the parser cannot read, such as one typed for another
                             parser, is not read. The toolbar has no room to say why under the field, so it marks the select
                             with a warning and the field's tooltip says why. The field is 32px and sits 1px up, so the
                             gaps above it and above the bar's bottom line match. -->
                        <TextInput
                            v-if="otherValueDelimiterFieldIsShown"
                            ref="otherValueDelimiter"
                            v-model="draftOtherValueDelimiter"
                            :aria-invalid="otherValueDelimiterError ? 'true' : undefined"
                            class="mb-px w-28 flex-none self-center px-2.5 [&_input]:h-8 [&_input]:py-0"
                            :disabled="readChoicesAreLocked"
                            :label="t(TEXT, 'valueDelimiter.otherText.label')"
                            label-hidden
                            :maxlength="maxValueDelimiterLength"
                            :placeholder="t(TEXT, 'valueDelimiter.otherText.placeholder')"
                            :title="otherValueDelimiterError"
                            @change="handleApplyOtherValueDelimiter"
                        />
                    </template>
                    <!-- Headers ─ Changes how the records already read are shown and counted, so the item is not
                         read again. The icon shows the value too, because a narrow toolbar hides the value: a filled
                         top row for headers, an empty one for none. -->
                    <template v-if="!readChoiceIsFolded.headers">
                        <SelectInput
                            v-if="previewHeadersAreChoosable"
                            v-model="previewHeadersId"
                            class="flex-none"
                            :disabled="readChoicesAreLocked"
                            is-bar-cell
                            is-compact
                            :is-value-hidden="readChoiceValuesAreHidden"
                            :is-default="selectedHasHeaders == null"
                            :label="t(TEXT, 'hasHeaders.label')"
                            label-hidden
                            :options="headersOptions"
                            :tone="selectedHasHeaders == null ? undefined : 'info'"
                        >
                            <template #icon>
                                <HeadersIcon class="size-5 flex-none text-muted" :has-headers="previewHasHeaders" />
                            </template>
                            <!-- An empty box of the same size stands in on Auto before detection, so the labels line up. -->
                            <template #option-icon="{ option }">
                                <HeadersIcon v-if="resolveHasHeaders(option.id) != null" class="size-5 flex-none text-muted" :has-headers="resolveHasHeaders(option.id) === true" />
                                <span v-else aria-hidden="true" class="size-5 flex-none" />
                            </template>
                        </SelectInput>
                    </template>
                    <template v-for="setting in fixedReadSettingsAfterParser" :key="setting.id">
                        <span
                            v-if="!readChoiceIsFolded[setting.id]"
                            class="flex h-7 max-w-full min-w-0 flex-none items-center gap-x-1 pr-2.5 pl-(--bar-cell-start,0.625rem) text-sm text-content"
                            :title="t(TEXT, 'readSetting.declared.text')"
                        >
                            <component :is="setting.icon" v-bind="setting.iconProps" aria-hidden="true" class="size-5 flex-none text-muted" />
                            <span class="sr-only">{{ t(TEXT, setting.labelKey) }}</span>
                            <span class="min-w-0 truncate" :class="{ 'sr-only': readChoiceValuesAreHidden }">{{ setting.value }}</span>
                        </span>
                    </template>
                    <!-- Preview Again ─ Only for the data view's own item when its source gives no last-modified time, so
                         a change cannot be told. Otherwise a changed item is offered above the toolbar. Detection runs
                         again, and the sample is read with the choices above. Hidden with the other read choices when
                         the item's source says how it is read, such as a table. -->
                    <ActionWrapper
                        v-if="previewAgainIsShown && !readChoiceIsFolded.previewAgain"
                        class="max-w-full min-w-0 gap-x-1 text-sm text-content hover:state-hover active:state-press disabled:opacity-50"
                        :class="BAR_CELL_CLASSES"
                        :disabled="readChoicesAreLocked || previewIsPending"
                        :title="readChoiceValuesAreHidden ? t(TEXT, 'previewAgain.label') : undefined"
                        @click="handlePreviewAgain"
                    >
                        <RefreshCwIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                        <span class="min-w-0 truncate" :class="{ 'sr-only': readChoiceValuesAreHidden }">{{ t(TEXT, 'previewAgain.label') }}</span>
                    </ActionWrapper>
                </template>
                <!-- More Options ─ After the read choices, as a menu's more button is. It opens the reading options
                     dialog, which holds every read choice: the toolbar's, and the ones changed less often. Dimmed while
                     the item is being read, as the toolbar's own choices are. -->
                <ActionWrapper
                    v-if="previewFormatText"
                    :aria-label="t(TEXT, 'moreReadChoices.aria', { label: item.label })"
                    class="hover:state-hover active:state-press disabled:opacity-50"
                    :class="BAR_CELL_CLASSES"
                    :disabled="!readingOptionsAreAvailable || readChoicesAreLocked"
                    :title="t(TEXT, 'moreReadChoices.aria', { label: item.label })"
                    @click="handleOpenReadingOptions"
                >
                    <EllipsisIcon aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
                </ActionWrapper>
                <!-- Audit ─ After the read choices, as it reads the item the way they set. An action rather than a
                     choice, so it stays in the row when the read choices fold, as an icon alone. Always offers the
                     sizes and the whole item, even after a whole audit, so the user can audit less. Stop replaces it
                     while an audit runs. The amount audited shows in the status bar, because a button there would sit
                     where a phone's own swipes start. -->
                <template v-if="previewFormatText && (auditIsRunning || (auditStatus && auditActionIsShown))">
                    <!-- Divider ─ Between the read choices and Audit, where the toolbar turns from settings to an action. As
                         high as the toolbar, as the cells beside it are. -->
                    <span aria-hidden="true" class="w-px flex-none self-stretch bg-separator" />
                    <ActionWrapper
                        v-if="auditIsRunning"
                        class="max-w-full min-w-0 gap-x-1 text-sm text-content hover:state-hover active:state-press"
                        :class="BAR_CELL_CLASSES"
                        :title="auditLabelIsHidden ? t(TEXT, 'audit.stop.label') : undefined"
                        @click="stopAudit"
                    >
                        <CircleStopIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                        <span class="min-w-0 truncate" :class="{ 'sr-only': auditLabelIsHidden }">{{ t(TEXT, 'audit.stop.label') }}</span>
                    </ActionWrapper>
                    <AuditMenu
                        v-else
                        :audit-choices="auditChoices"
                        class="flex-none"
                        :disabled="readChoicesAreLocked"
                        :is-label-hidden="auditLabelIsHidden"
                        @select="handleStartAudit"
                    >
                        <ScanTextIcon aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                    </AuditMenu>
                </template>
                <!-- Reading Options Dialog ─ Mounted only while open, so every opening starts on the choices in use. -->
                <ReadingOptionsDialog
                    v-if="readingOptionsDialogIsOpen"
                    :can-use-multiple-value-delimiters="canUseMultipleValueDelimiters"
                    :can-use-setting="canUseSetting"
                    :comment-lines="readingOptionsCommentLines"
                    :data-format="readingOptionsDataFormat"
                    :encoding="readingOptionsEncoding"
                    :escape="readingOptionsEscape"
                    :fixed-settings="readingOptionsFixedSettings"
                    :format-other-value-delimiter="constructTypedTextLabel"
                    :has-relaxed-quotes="hasRelaxedQuotes"
                    :headers="readingOptionsHeaders"
                    :max-record-length="maxRecordLength"
                    :max-value-delimiter-byte-length="findMaxValueDelimiterByteLength"
                    :other-comment-text="otherCommentText"
                    :other-escape-text="otherEscapeText"
                    :other-quote-text="otherQuoteText"
                    :other-value-delimiter-texts="readingOptionsOtherValueDelimiterTexts"
                    :parser="readingOptionsParser"
                    :preview-again-is-shown="previewAgainIsShown"
                    :other-record-delimiter-text="otherRecordDelimiterText"
                    :quote="readingOptionsQuote"
                    :record-delimiter="readingOptionsRecordDelimiter"
                    :record-limit="recordLimit"
                    :should-skip-empty-lines="shouldSkipEmptyLines"
                    :should-skip-empty-records="shouldSkipEmptyRecords"
                    :skipped-line-count="skippedLineCount"
                    :store="readingOptionsStore"
                    :trim-spaces="readingOptionsTrimSpaces"
                    :uneven-records="readingOptionsUnevenRecords"
                    :validate-other-character="constructOtherCharacterError"
                    :validate-other-value-delimiters="constructOtherValueDelimitersError"
                    :value-delimiter="readingOptionsValueDelimiter"
                    @apply="handleApplyReadingOptions"
                    @close="handleCloseReadingOptions"
                    @preview-again="handlePreviewAgainFromReadingOptions"
                >
                    <!-- Icons ─ Each select's own, as the toolbar draws them, for the closed select and for every option
                         in its open list. A box of the icon's size stands in where an option has none, so the labels
                         line up. A format with no reader yet, and a parser that does not read the format, are greyed
                         out. -->
                    <template #data-format-icon="{ optionId }">
                        <span class="flex size-5 flex-none">
                            <ConfigIcon
                                class="size-full"
                                :class="{ 'opacity-60 grayscale': constructDataFormatOptionIcon(optionId).isPlanned }"
                                :icon="constructDataFormatOptionIcon(optionId).iconConfig?.icon"
                                :icon-dark="constructDataFormatOptionIcon(optionId).iconConfig?.iconDark"
                            />
                        </span>
                    </template>
                    <!-- Encoding Comparison ─ Over the reading options dialog, which takes the encoding chosen in it. -->
                    <template #encoding-comparison="{ choose, close, optionId }">
                        <EncodingDialog
                            :initial-option-id="optionId"
                            :options="encodingOptions"
                            :read-preview="readEncodingPreview"
                            :sampled-option-ids="sampledEncodingOptionIds"
                            @choose="choose"
                            @close="close"
                        />
                    </template>
                    <!-- The closed select's mark sits in a box, as the toolbar's does, so a lone character such as a comma
                         reads as an icon. 'Other…' with nothing typed yet has no mark, so it shows an ellipsis with no
                         box. -->
                    <template #value-delimiter-icon="{ isClosedSelect, optionId }">
                        <SeparatorVerticalIcon
                            v-if="isClosedSelect && optionId !== OTHER_OPTION_ID && resolveValueDelimiterId(optionId) == null"
                            aria-hidden="true"
                            class="size-5 flex-none text-muted"
                            :stroke-width="1.5"
                        />
                        <ValueDelimiterIcon
                            v-else
                            :is-key-cap="isClosedSelect && resolveValueDelimiterId(optionId) != null"
                            :value-delimiter-id="resolveValueDelimiterOptionIconId(optionId)"
                        />
                    </template>
                    <!-- A character is boxed in the open list as well as the closed select, because a quote alone is too
                         small a mark to read as an icon. 'None' takes a line icon of the same size. 'Other…' with
                         nothing typed that fits the box shows an ellipsis with no box, as 'Other…' does in every
                         select, for a character yet to be named. -->
                    <template #quote-icon="{ optionId, otherText }">
                        <CharacterIcon
                            v-if="resolveTypedChoiceMark(QUOTE_OPTIONS, optionId, otherText)"
                            :character="resolveTypedChoiceMark(QUOTE_OPTIONS, optionId, otherText) ?? ''"
                            is-key-cap
                        />
                        <EllipsisIcon v-else-if="optionId === OTHER_OPTION_ID" aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                        <BanIcon v-else aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    </template>
                    <!-- The comment character's icons follow the quote character's: a boxed character, an ellipsis for
                         'Other…', and the 'no' circle for no comment character. -->
                    <template #comment-lines-icon="{ optionId, otherText }">
                        <CharacterIcon
                            v-if="resolveTypedChoiceMark(COMMENT_OPTIONS, optionId, otherText)"
                            :character="resolveTypedChoiceMark(COMMENT_OPTIONS, optionId, otherText) ?? ''"
                            is-key-cap
                        />
                        <EllipsisIcon v-else-if="optionId === OTHER_OPTION_ID" aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                        <BanIcon v-else aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    </template>
                    <!-- The size and stroke of the headers' icon, the select before it in the same group. -->
                    <template #uneven-records-icon="{ optionId }">
                        <component :is="resolveUnevenRecordsIcon(optionId)" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                    </template>
                    <template #trim-spaces-icon="{ optionId }">
                        <component :is="resolveTrimSpacesIcon(optionId)" aria-hidden="true" class="size-5 flex-none text-muted" :stroke-width="1.5" />
                    </template>
                    <template #escape-icon="{ optionId, otherText }">
                        <CharacterIcon
                            v-if="resolveTypedChoiceMark(ESCAPE_OPTIONS, optionId, otherText)"
                            :character="resolveTypedChoiceMark(ESCAPE_OPTIONS, optionId, otherText) ?? ''"
                            is-key-cap
                        />
                        <EllipsisIcon v-else aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    </template>
                    <template #record-delimiter-icon="{ optionId }">
                        <RecordDelimiterIcon v-if="resolveRecordDelimiterId(optionId)" :record-delimiter-id="assertDefined(resolveRecordDelimiterId(optionId), 'Expected a record delimiter.')" />
                        <!-- 'Other…' has no line ending of its own, so it takes a generic icon: a line between two records. -->
                        <EllipsisIcon v-else-if="optionId === OTHER_OPTION_ID" aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                        <span v-else aria-hidden="true" class="size-4.5 flex-none" />
                    </template>
                    <template #headers-icon="{ optionId }">
                        <HeadersIcon v-if="resolveHasHeaders(optionId) != null" class="size-5 flex-none text-muted" :has-headers="resolveHasHeaders(optionId) === true" />
                        <span v-else aria-hidden="true" class="size-5 flex-none" />
                    </template>
                    <template #parser-icon="{ optionId }">
                        <span class="flex size-5 flex-none">
                            <ConfigIcon
                                class="size-full"
                                :class="{ 'opacity-60 grayscale': !isParserUsable(optionId) }"
                                :icon="findParserToolConfig(optionId)?.icon"
                                :icon-dark="findParserToolConfig(optionId)?.iconDark"
                            />
                        </span>
                    </template>
                    <template #store-icon="{ optionId }">
                        <span class="flex size-5 flex-none">
                            <ConfigIcon
                                v-if="findStoreConfig(optionId)?.icon ?? findStoreConfig(optionId)?.iconDark"
                                class="size-full"
                                :class="{ 'opacity-60 grayscale': findStoreConfig(optionId)?.isPlanned }"
                                :icon="findStoreConfig(optionId)?.icon"
                                :icon-dark="findStoreConfig(optionId)?.iconDark"
                            />
                            <DatabaseIcon v-else aria-hidden="true" class="size-full text-muted" :stroke-width="1.5" />
                        </span>
                    </template>
                </ReadingOptionsDialog>
                <!-- Compare Encodings Dialog ─ Opened by the button beside the toolbar's encoding select. Mounted only
                     while open, so every opening starts on the encoding in use. -->
                <EncodingDialog
                    v-if="encodingDialogIsOpen"
                    :initial-option-id="encodingOptionId"
                    :options="encodingOptions"
                    :read-preview="readEncodingPreview"
                    :sampled-option-ids="sampledEncodingOptionIds"
                    @choose="handleChooseEncoding"
                    @close="handleCloseEncodingDialog"
                />
                <span class="flex-1" />

                <!-- Column Search ─ Opens over the whole toolbar, because the row has no room for both. -->
                <ColumnSearch v-if="columnSearchIsShown" :options="columnSearchOptions" @select="handleSelectColumn" />

                <!-- Divider ─ Between the controls and the view menu, which chooses a different view rather than acts
                     on this one. The same divider as before Audit. The view tabs need none, because their group has its
                     own line. -->
                <span v-if="previewTabsAreFolded" aria-hidden="true" class="w-px flex-none self-stretch bg-separator" />

                <!-- Preview Tabs ─ A segmented control, not underline tabs, because a toolbar is not the top edge of
                     the content it switches. It keeps the tab roles and arrow keys. The last segment meets the toolbar's
                     edge. -->
                <div v-if="!previewTabsAreFolded" :aria-label="t(TEXT, 'previewTabs.aria', { label: item.label })" :class="SEGMENT_GROUP_CLASSES" role="tablist">
                    <SegmentButton
                        v-for="(previewTab, previewTabIndex) in previewTabs"
                        :id="createPreviewTabElementId(previewTab.id)"
                        :key="previewTab.id"
                        :accessible-label="t(TEXT, previewTab.labelKey)"
                        :aria-controls="`${elementIdPrefix}-panel`"
                        :aria-selected="previewTab.id === currentPreviewTabId"
                        :disabled="isPreviewTabDisabled(previewTab.id)"
                        :is-selected="previewTab.id === currentPreviewTabId"
                        role="tab"
                        :tabindex="previewTab.id === currentPreviewTabId ? 0 : -1"
                        :title="t(TEXT, previewTab.labelKey)"
                        @click="currentPreviewTabId = previewTab.id"
                        @keydown="handleNavigatePreviewTabs($event, previewTabIndex)"
                    >
                        <component :is="previewTab.icon" aria-hidden="true" :stroke-width="1.5" />
                    </SegmentButton>
                </div>

                <!-- Preview Tab Menu ─ The tabs in a narrow toolbar, showing only the current view's icon, so the toolbar
                     keeps room for the rest. A cell as high as the toolbar. 'pr-3.5' centres its content 30px from the edge,
                     under the assistant toggle. -->
                <Menu.Root v-else class="flex flex-none self-stretch">
                    <template #trigger="{ triggerAttributes }">
                        <ActionWrapper
                            v-bind="triggerAttributes"
                            :aria-label="t(TEXT, 'previewTabMenu.aria', { label: item.label, view: t(TEXT, currentPreviewTab.labelKey) })"
                            class="flex items-center gap-x-0.5 pr-3.5 pl-2.5 text-accent hover:state-hover focus-visible:-outline-offset-2 active:state-press"
                            :title="t(TEXT, currentPreviewTab.labelKey)"
                        >
                            <component :is="currentPreviewTab.icon" aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" />
                            <ChevronDownIcon aria-hidden="true" class="size-3.5" :stroke-width="2" />
                        </ActionWrapper>
                    </template>
                    <Menu.Content class="min-w-40" :label="t(TEXT, 'previewTabs.aria', { label: item.label })" placement="bottom-end">
                        <Menu.Item
                            v-for="previewTab in previewTabs"
                            :key="previewTab.id"
                            :is-checked="previewTab.id === currentPreviewTabId"
                            :is-disabled="isPreviewTabDisabled(previewTab.id)"
                            kind="radio"
                            @select="handleSelectPreviewTab(previewTab.id)"
                        >
                            <template #icon><component :is="previewTab.icon" aria-hidden="true" class="size-5 flex-none" :stroke-width="1.5" /></template>
                            {{ t(TEXT, previewTab.labelKey) }}
                        </Menu.Item>
                    </Menu.Content>
                </Menu.Root>
            </div>
            <!-- Issues ─ Between the toolbar and the tabs, so they show on every tab without hiding the text or details. A
                 long list scrolls rather than pushing the preview out of view. -->
            <div
                v-if="itemFailure == null && sampleIssueItems.length > 0"
                class="max-h-32 flex-none overflow-y-auto border-b border-separator px-page py-2 text-sm focus-visible:-outline-offset-2"
                :class="sampleIssueBandClass"
                role="status"
            >
                <ul :aria-label="t(TEXT, 'issues.aria')" class="flex flex-col gap-y-1">
                    <li v-if="skippedRecordsAreSummarised" class="flex items-start gap-x-2">
                        <component
                            :is="SAMPLE_ISSUE_SEVERITIES.warning.icon"
                            aria-hidden="true"
                            class="mt-0.5 size-4 flex-none"
                            :class="SAMPLE_ISSUE_SEVERITIES.warning.colorClass"
                            :stroke-width="1.75"
                        />
                        <!-- The dot takes even margins, because Vue drops the whitespace between tags on separate lines. -->
                        <span class="min-w-0 wrap-break-word"
                            >{{
                                t(TEXT, skippedRecordIssueItems.length === 1 ? 'skippedRecordIssues.one.text' : 'skippedRecordIssues.other.text', {
                                    count: formatCount(skippedRecordIssueItems.length)
                                })
                            }}<template v-if="itemIsFile"
                                ><span aria-hidden="true" class="mx-2 text-muted">·</span
                                ><ActionWrapper class="text-accent hover:underline" @click="handleShowSkippedRecords">{{
                                    t(TEXT, 'skippedRecordIssues.show.label')
                                }}</ActionWrapper></template
                            ></span
                        >
                    </li>
                    <li v-for="issueItem in listedIssueItems" :key="issueItem.key" class="flex items-start gap-x-2">
                        <component :is="issueItem.icon" aria-hidden="true" class="mt-0.5 size-4 flex-none" :class="issueItem.colorClass" :stroke-width="1.75" />
                        <!-- Where it is, then what it is, then the value at fault. The lines link to the text, except in markdown,
                             which shows rendered rather than as lines, and for a line past the text the tab holds. -->
                        <span class="min-w-0 wrap-break-word">
                            <ActionWrapper
                                v-if="issueItem.lineNumber != null && issueItem.isLineShown && !previewIsMarkdown && itemIsFile"
                                class="mr-2 text-accent hover:underline"
                                @click="handleShowIssueLine(issueItem.lineNumber)"
                                >{{ issueItem.lineText }}</ActionWrapper><span v-else-if="issueItem.lineText" class="mr-2 text-muted">{{ issueItem.lineText }}</span
                            ><span v-if="issueItem.fieldText" class="mr-2 text-muted">{{ issueItem.fieldText }}</span
                            ><span :class="{ 'font-mono': issueItem.textIsParserMessage }">{{ issueItem.text }}</span>
                            <span v-if="issueItem.valueLabel" class="ml-1 text-muted">{{ issueItem.valueLabel }}</span>
                            <span v-if="issueItem.valueName" class="ml-1 italic">{{ issueItem.valueName }}</span>
                            <code v-else-if="issueItem.value != null" class="ml-1 font-mono whitespace-pre-wrap">{{ issueItem.value }}</code>
                        </span>
                    </li>
                    <li v-if="unlistedIssueCount > 0" class="text-muted">
                        {{ t(TEXT, unlistedIssueCount === 1 ? 'issues.unlisted.one.text' : 'issues.unlisted.other.text', { count: formatCount(unlistedIssueCount) }) }}
                    </li>
                </ul>
            </div>
            <!-- A tab panel only while the tabs show, because in a narrow toolbar they are a menu instead. -->
            <div
                v-if="itemFailure == null"
                :id="`${elementIdPrefix}-panel`"
                :aria-busy="previewIsPending"
                :aria-labelledby="previewTabsAreFolded ? undefined : createPreviewTabElementId(currentPreviewTabId)"
                class="relative flex min-h-0 flex-1 flex-col"
                :role="previewTabsAreFolded ? undefined : 'tabpanel'"
            >
                <!-- Busy Bar ─ Over the content, because taking up height would nudge the preview down on every read. -->
                <BusyBar v-if="previewIsPending" class="absolute inset-x-0 top-0 z-10 mx-page" />
                <!-- Table ─ A column's detail opens down over the rows and leaves the header in view, so the column names stay
                     on screen to choose another, as the names do beside the detail in the Columns tab. -->
                <div v-show="currentPreviewTabId === 'table' && activeItemReading != null" class="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                    <Table
                        ref="previewTable"
                        class="flex-1"
                        :column-definitions="previewTableColumnDefinitions"
                        :construct-cell-class="constructValueCellClass"
                        :construct-cell-title="constructValueCellTitle"
                        :data-source="previewTableDataSource"
                        is-column-menu-hidden
                        is-column-picker-hidden
                        is-header-tabbed
                        :scroll-area-padding-bottom="PREVIEW_SCROLL_PADDING_BOTTOM"
                        :selected-column-id="selectedColumnIndex == null ? undefined : String(selectedColumnIndex)"
                    >
                        <!-- Column Name ─ Opens the column's detail over the rows, or closes it on the selected tab. The
                         button's overlay covers the whole tab, so a click anywhere on it does the same, while the name
                         stays the button's accessible name. An ignored column is dimmed, and its title says why. -->
                        <template #header-label="{ columnId }">
                            <ActionWrapper
                                :aria-current="Number(columnId) === selectedColumnIndex ? 'true' : undefined"
                                class="min-w-0 flex-1 truncate text-left text-sm font-medium after:absolute after:inset-0"
                                :class="[Number(columnId) === selectedColumnIndex ? 'text-emphasis' : 'text-muted', { 'opacity-50': isIgnoredColumn(columnId) }]"
                                :title="t(TEXT, constructColumnDetailTitleKey(columnId), { label: String(previewTableColumnDefinitions[Number(columnId)]?.header) })"
                                @click="handleToggleColumnDetail(Number(columnId))"
                                >{{ previewTableColumnDefinitions[Number(columnId)]?.header }}</ActionWrapper
                            >
                        </template>
                        <!-- Marks and Value Bar ─ The column's key, unique and mandatory marks and its type icon, after its
                         name. The value bar is placed on the header cell, along its bottom edge, so it sits here only to
                         be in the cell. The selected tab has no value bar, so its white runs into the detail below, whose
                         Overview shows the same counts. -->
                        <template #header-label-end="{ columnId }">
                            <ColumnTabMarks
                                :column-facts="constructTabColumnFacts(columnId)"
                                :is-ignored="isIgnoredColumn(columnId)"
                                :is-type-chosen="selectedColumnTypes[columnId] != null"
                                :type-icon="constructColumnTypeIcon(columnId)"
                                :type-text="constructColumnTypeText(columnId)"
                            />
                            <ColumnValueBar
                                v-if="columnValueCounts[Number(columnId)] && Number(columnId) !== selectedColumnIndex"
                                :column-label="String(previewTableColumnDefinitions[Number(columnId)]?.header)"
                                :column-value-counts="columnValueCounts[Number(columnId)]!"
                                @click="handleToggleColumnDetail(Number(columnId))"
                            />
                        </template>
                        <!-- Value Marks ─ A shape as well as the tint, so an invalid value does not rely on colour. It goes at the far
                         end of the cell from the value, so the value never moves. Blank and missing values have nothing to
                         show, so a mark in the middle of the tint says they are empty rather than not loaded: '""' for blank
                         and a dash for missing, so they differ by shape as well as colour. -->
                        <template #cell-icon="{ columnId, rowIndex }">
                            <template v-if="constructValueState(columnId, rowIndex) === 'invalid'">
                                <TriangleAlertIcon
                                    aria-hidden="true"
                                    class="size-3.5 flex-none text-danger-text"
                                    :class="isNumericColumn(columnId) ? 'mr-auto' : 'order-1 ml-auto'"
                                    :stroke-width="2"
                                />
                                <span class="sr-only">{{ t(TEXT, 'value.invalid.aria') }}</span>
                            </template>
                            <span v-else-if="isValueEmpty(columnId, rowIndex)" class="absolute inset-0 flex items-center justify-center text-sm text-subtle">
                                <span aria-hidden="true">{{ constructValueState(columnId, rowIndex) === 'blank' ? '""' : '–' }}</span>
                                <span class="sr-only">{{ t(TEXT, constructValueState(columnId, rowIndex) === 'blank' ? 'value.blank.aria' : 'value.empty.aria') }}</span>
                            </span>
                        </template>
                        <!-- Decimal Padding ─ A number's missing separator and zeros show in a light colour straight after its last
                         digit, before any ending such as the ')' of '(3.2)', so the decimals line up and read as implied
                         rather than written. The room for a missing ending such as '%' stays 'invisible'. Both are hidden
                         from screen readers, so the value reads as written. A cell that renders nothing shows its plain
                         value. -->
                        <template #cell-value="{ columnId, rowIndex }">
                            <span v-if="constructValueDecimalPadding(columnId, rowIndex)" class="truncate text-sm text-emphasis dark:text-zinc-300"
                                >{{ constructValueDecimalPadding(columnId, rowIndex)?.numberText
                                }}<span aria-hidden="true" class="text-subtle">{{ constructValueDecimalPadding(columnId, rowIndex)?.shownPadding }}</span
                                >{{ constructValueDecimalPadding(columnId, rowIndex)?.writtenEnding
                                }}<span aria-hidden="true" class="invisible">{{ constructValueDecimalPadding(columnId, rowIndex)?.hiddenPadding }}</span></span
                            >
                        </template>
                    </Table>
                    <!-- Column Detail ─ Slides down from under the header, which is a 40px tab row. The box below the header
                     clips it, so it never passes over the header. The box lets clicks through to the rows when the detail is
                     closed. -->
                    <div class="pointer-events-none absolute inset-x-0 top-10 bottom-0 z-10 overflow-hidden">
                        <Transition name="dpuse-slide-down">
                            <ColumnDetail
                                v-if="selectedColumnIndex != null && activeItemReading != null"
                                class="pointer-events-auto absolute inset-0 bg-surface shadow-md"
                                :blank-value-reading="constructBlankValueReading(String(selectedColumnIndex))"
                                :column-index="selectedColumnIndex"
                                :date-order-options="constructDateOrderOptions(String(selectedColumnIndex))"
                                :date-order-value="constructDateOrderValue(String(selectedColumnIndex))"
                                :decimal-separator-options="constructDecimalSeparatorOptions(String(selectedColumnIndex))"
                                :decimal-separator-value="constructDecimalSeparatorValue(String(selectedColumnIndex))"
                                :detected-column-type="detectedColumnTypes[selectedColumnIndex]"
                                :has-next-column="selectedColumnStepIndex != null && selectedColumnStepIndex < tableColumnIndexes.length - 1"
                                :has-previous-column="selectedColumnStepIndex != null && selectedColumnStepIndex > 0"
                                :is-audit-complete="activeContentAuditConfig?.isComplete === true"
                                :is-date-order-disabled="isDateOrderFixed(String(selectedColumnIndex))"
                                :is-ignored="selectedIgnoredColumns[String(selectedColumnIndex)] === true"
                                :is-type-disabled="readChoicesAreLocked || isDerivedColumn(activeItemReading.columnConfigs[selectedColumnIndex]!)"
                                :item-reading="activeItemReading"
                                :null-word-reading="constructNullWordReading(String(selectedColumnIndex))"
                                :type-options="constructColumnTypeOptions(String(selectedColumnIndex))"
                                :type-value="constructColumnTypeValue(String(selectedColumnIndex))"
                                @close="selectedColumnIndex = undefined"
                                @step="handleStepColumn"
                                @update:blank-values-are-empty="handleSelectBlankValues(String(selectedColumnIndex), $event)"
                                @update:date-order-value="handleSelectDateOrder(String(selectedColumnIndex), $event)"
                                @update:decimal-separator-value="handleSelectDecimalSeparator(String(selectedColumnIndex), $event)"
                                @update:is-ignored="handleSelectIgnored(String(selectedColumnIndex), $event)"
                                @update:null-words-are-empty="handleSelectNullWords(String(selectedColumnIndex), $event)"
                                @update:type-value="handleSelectColumnType(String(selectedColumnIndex), $event)"
                            />
                        </Transition>
                    </div>
                </div>
                <!-- Structure ─ Only while shown, because it reads the item's parts as they are opened. Keyed by the item, so
                     another item starts closed. -->
                <StructureTree
                    v-if="currentPreviewTabId === 'structure' && previewIsStructured && activeItemReading != null && activeConnectionObjectConfig != null && dataViewConfig != null"
                    :key="constructItemPath(activeConnectionObjectConfig)"
                    :connection-id="dataViewConfig.connectionId"
                    :current-structure-path="activeItemReading.structurePath"
                    :data-format-id="activeItemReading.dataFormatId"
                    :item-label="activeConnectionObjectConfig.label"
                    :item-path="constructItemPath(activeConnectionObjectConfig)"
                    :parser-id="activeItemReading.parserId"
                    :structure-index="detectedStructureIndex"
                    @access-needed="handleStructureAccessNeeded"
                    @select="handleSelectStructurePath"
                />
                <TextViewer
                    v-show="currentPreviewTabId === 'text' && activeItemReading != null && !previewIsMarkdown"
                    ref="textViewer"
                    class="flex-1"
                    :line-highlights="previewLineHighlights"
                    :scroll-area-padding-bottom="PREVIEW_SCROLL_PADDING_BOTTOM"
                    :text="text"
                />
                <!-- Markdown ─ Rendered only while shown, as rendering parses the whole preview. 'renderMarkdown' sanitises
                     the HTML, which comes from the file itself. -->
                <ScrollArea v-if="currentPreviewTabId === 'text' && previewIsMarkdown" class="flex-1" :scroll-area-padding-bottom="PREVIEW_SCROLL_PADDING_BOTTOM">
                    <div class="dpuse-prose px-page py-3" data-markdown v-html="renderMarkdown(text ?? '')" />
                </ScrollArea>
                <ScrollArea
                    v-show="currentPreviewTabId === 'details' && activeItemReading != null"
                    class="flex-1"
                    :scroll-area-padding-bottom="PREVIEW_SCROLL_PADDING_BOTTOM"
                    scroll-area-padding-left="var(--spacing-page)"
                    @initialised="documentScrollElement = $event"
                >
                    <!-- Details Document ─ The same document the data views overview shows. Read-only, because the toolbar
                         changes how the item is read. -->
                    <DataViewDocument
                        :connection-id="dataViewConfig?.connectionId"
                        :connection-node-config="activeConnectionObjectConfig"
                        :content-audit-config="activeContentAuditConfig"
                        current-step-id="item"
                        :data-view-connection="activeDataViewConnection"
                        :data-view-id="dataViewConfig?.id"
                        :detected-reading-config="detectedReadingConfig"
                        :encoding-candidates="detectedEncodingCandidates"
                        :is-draft="draftIsCurrent"
                        :is-loaded="dataViewConfig != null && isDataViewLoaded(dataViewConfig, draftIsCurrent)"
                        :item-reading="activeItemReading"
                        :reading-choice-config="constructReadChoices()"
                        :store-connector-id="dataViewConfig?.storeConnectorId"
                        :title="t(TEXT, 'detail.title')"
                        @close="handleReturnToList"
                    >
                        <template #intro>
                            <p v-if="previewIsUnsupported" role="status">{{ previewUnsupportedText }}</p>
                        </template>
                    </DataViewDocument>
                </ScrollArea>
                <!-- Scroll End Buttons ─ At the start of the data view's pill. Only while this detail is on screen, because
                     on a narrow screen the list can cover it. -->
                <Teleport defer :to="`#${DATA_VIEW_SCROLL_ACTIONS_ID}`">
                    <Transition name="dpuse-pill-segment">
                        <ScrollEndButtons
                            v-if="currentPreviewTabId === 'details' && gridDetailPanelComponent?.detailPaneIsVisible === true"
                            is-in-pill
                            :scroll-element="documentScrollElement"
                        />
                    </Transition>
                </Teleport>
            </div>
            <!-- Status Bar ─ What was audited on the left and what the preview shows on the right, each labelled, so
                 neither is taken for the other. The running figures change too often to read out, so only the
                 progress bar announces them. -->
            <StatusBar v-if="itemFailure == null" :progress="auditProgress">
                <template v-if="auditStatus">
                    <span aria-hidden="true">{{ shownAuditStatusText }}</span>
                    <span class="sr-only">{{ auditStatus.text }}</span>
                </template>
                <template #end="{ isShort }">{{ isShort ? previewStatus?.shortText : previewStatus?.text }}</template>
            </StatusBar>
        </template>

        <template #no-selection>
            <SelectPlaceholder :message="t(TEXT, `${itemSubject}.select.text`)" />
        </template>
    </GridDetailPanel>
</template>
