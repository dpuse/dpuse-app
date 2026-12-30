// ── External Dependencies & Registrations
import type { Component } from 'vue';

// ── DPUse Framework
import type { ColumnAuditConfig, DataSubtypeId, DataTypeId } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './previewColumnRows_.json';
import { type ColumnType, constructColumnTypeId, type ItemReading } from '@/features/studio/dataViews/_state/dataViewColumns';
import { DATA_SUBTYPE_ICONS, DATA_TYPE_ICONS } from './columnTypeIcons';
import { formatLocaleId, localeId, t } from '@/state/locale';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Blank, empty and null values together are the column's missing values.
export interface ColumnValueCounts {
    blankCount: number;
    emptyCount: number;
    invalidCount: number;
    nullCount: number;
    validCount: number;
}

// What a whole audit suggests about a column. Each is undefined while it cannot be settled.
export interface ColumnFacts {
    isKey: boolean | undefined;
    isMandatory: boolean | undefined;
    isUnique: boolean | undefined;
}

export type PreviewColumnRow = Record<(typeof PREVIEW_COLUMN_KEYS)[number], string>;

// A number's length in its parts, so the table can set the decimal places apart from the whole digits.
export interface DecimalLengthParts {
    decimalsText: string;
    separator: string; // The column's own decimal separator, so the length reads like its numbers.
    wholeDigitsText: string;
}

// The format most of a column's values are written in, with how many values have it and how many have any other.
export interface MostCommonFormat {
    count: number;
    format: string;
    otherCount: number;
}

export interface PreviewColumnIcons {
    dataSubtypeIcon: Component | undefined; // Undefined when the subtype has no label.
    dataTypeIcon: Component;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The colour of each kind of value, shared by the value bar in a column's header and the chart in its detail, so the
// two always agree.
export const COLUMN_VALUE_SEGMENTS: { colorClass: string; id: keyof ColumnValueCounts }[] = [
    { colorClass: 'bg-[color-mix(in_srgb,var(--color-success-text)_40%,var(--color-card))]', id: 'validCount' },
    { colorClass: 'bg-danger-text', id: 'invalidCount' },
    { colorClass: 'bg-null-value', id: 'nullCount' },
    { colorClass: 'bg-blank-value', id: 'blankCount' },
    { colorClass: 'bg-subtle', id: 'emptyCount' }
];

export const PREVIEW_COLUMN_KEYS = [
    'label',
    'dataTypeLabel',
    'dataSubtypeLabel',
    'validValueText',
    'distinctValueText',
    'invalidValueText',
    'nullValueText',
    'blankValueText',
    'emptyValueText',
    'uniqueText',
    'lengthText',
    'notationText',
    'formatText'
] as const;

export const THIN_SPACE = '\u{2009}'; // Either side of the decimal separator in a number's length.

export const PREVIEW_COLUMN_MARKS_WIDTH_PX = 60; // A tab's marks beside its name: the type icon, 22px, the mandatory and key marks, 34px, and 4px so a measured name is never a pixel short.

const DATA_TYPE_LABEL_KEYS: Record<DataTypeId, keyof typeof TEXT> = {
    boolean: 'dataType.boolean.label',
    numeric: 'dataType.numeric.label',
    string: 'dataType.string.label',
    temporal: 'dataType.temporal.label',
    unknown: 'dataType.unknown.label'
};

const DATA_SUBTYPE_LABEL_KEYS: Record<DataSubtypeId, keyof typeof TEXT> = {
    bigint: 'dataSubtype.bigint.label',
    countryCode: 'dataSubtype.countryCode.label',
    currencyCode: 'dataSubtype.currencyCode.label',
    date: 'dataSubtype.date.label',
    dateTime: 'dataSubtype.dateTime.label',
    decimal: 'dataSubtype.decimal.label',
    email: 'dataSubtype.email.label',
    hexColor: 'dataSubtype.hexColor.label',
    iban: 'dataSubtype.iban.label',
    integer: 'dataSubtype.integer.label',
    ipRange: 'dataSubtype.ipRange.label',
    ipv4: 'dataSubtype.ipv4.label',
    ipv6: 'dataSubtype.ipv6.label',
    isbn: 'dataSubtype.isbn.label',
    json: 'dataSubtype.json.label',
    languageCode: 'dataSubtype.languageCode.label',
    macAddress: 'dataSubtype.macAddress.label',
    paymentCard: 'dataSubtype.paymentCard.label',
    plain: 'dataSubtype.plain.label',
    time: 'dataSubtype.time.label',
    ulid: 'dataSubtype.ulid.label',
    url: 'dataSubtype.url.label',
    uuid: 'dataSubtype.uuid.label'
};

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function constructDataTypeLabel(dataTypeId: DataTypeId): string {
    return t(TEXT, DATA_TYPE_LABEL_KEYS[dataTypeId]);
}

// The most specific name for a column's type, for where one name stands for its whole type.
export function constructColumnTypeLabel({ dataSubtypeId, dataTypeId }: Pick<ColumnAuditConfig, 'dataSubtypeId' | 'dataTypeId'>): string {
    return dataSubtypeId == null ? constructDataTypeLabel(dataTypeId) : t(TEXT, DATA_SUBTYPE_LABEL_KEYS[dataSubtypeId]);
}

export function constructPreviewColumnHeaders(): PreviewColumnRow {
    return {
        blankValueText: t(TEXT, 'column.blankValues.label'),
        dataSubtypeLabel: t(TEXT, 'column.dataSubtype.label'),
        dataTypeLabel: t(TEXT, 'column.dataType.label'),
        distinctValueText: t(TEXT, 'column.distinctValues.label'),
        emptyValueText: t(TEXT, 'column.emptyValues.label'),
        formatText: t(TEXT, 'column.format.label'),
        invalidValueText: t(TEXT, 'column.invalidValues.label'),
        label: t(TEXT, 'column.label'),
        lengthText: t(TEXT, 'column.length.label'),
        notationText: t(TEXT, 'column.notation.label'),
        nullValueText: t(TEXT, 'column.nullValues.label'),
        uniqueText: t(TEXT, 'column.unique.label'),
        validValueText: t(TEXT, 'column.validValues.label')
    };
}

// One row per column of the preview. The invalid count is the sampled values, the header excluded, that do not fit the
// column's type, as the engine counts them when it chooses. A column with no sampled values has none to count. A fact
// that does not apply to the column's type, such as a date order for text, is left blank.
export function constructPreviewColumnRows(itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>): PreviewColumnRow[] {
    const numberFormat = new Intl.NumberFormat(formatLocaleId.value);
    return itemReading.columnConfigs.map((columnConfig, index) => {
        const { count, total } = countColumnValues(columnConfig, itemReading.hasHeaders === true);
        const isNumeric = columnConfig.dataTypeId === 'numeric';
        return {
            label: constructColumnLabel(columnConfig, index),
            dataTypeLabel: constructDataTypeLabel(columnConfig.dataTypeId),
            dataSubtypeLabel:
                columnConfig.dataSubtypeId === undefined || columnConfig.dataSubtypeId === 'plain' ? '' : t(TEXT, DATA_SUBTYPE_LABEL_KEYS[columnConfig.dataSubtypeId]), // Plain text has no special format, so it gets no subtype label and real subtypes stand out.
            uniqueText: formatYesNo(columnConfig.validIsUnique),
            validValueText: formatCount(columnConfig.validValueCount, numberFormat),
            distinctValueText: formatCount(columnConfig.validDistinctValueCount, numberFormat), // An estimate for a column with too many distinct values to count exactly, which the table marks.
            invalidValueText: total === 0 ? '' : numberFormat.format(total - count),
            nullValueText: formatCount(columnConfig.nullValueCount, numberFormat),
            blankValueText: formatCount(columnConfig.blankValueCount, numberFormat),
            emptyValueText: formatCount(columnConfig.emptyValueCount, numberFormat),
            lengthText: formatLength(columnConfig, numberFormat),
            notationText: formatNotation(itemReading, index, isNumeric),
            formatText: formatMostCommonFormat(columnConfig, count) // How many values have it, the table shows as a bar.
        };
    });
}

// A derived column says so, because the item does not hold it.
function constructColumnLabel(columnConfig: ItemReading['columnConfigs'][number], index: number): string {
    const label = columnConfig.label[localeId.value] ?? columnConfig.label.en ?? String(index + 1);
    return columnConfig.derivedFromColumnIndex == null ? label : t(TEXT, 'column.derived.label', { label });
}

// What each column's values are, for the bar in its header. Follows a type the user chose, as the rows do.
export function constructColumnValueCounts(itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>): ColumnValueCounts[] {
    return itemReading.columnConfigs.map((columnConfig) => {
        const { count, total } = countColumnValues(columnConfig, itemReading.hasHeaders === true);
        return {
            blankCount: columnConfig.blankValueCount ?? 0,
            emptyCount: columnConfig.emptyValueCount ?? 0,
            invalidCount: total - count,
            nullCount: columnConfig.nullValueCount ?? 0,
            validCount: count
        };
    });
}

// How many of a column's values do not fit a type the user chose in place of the detected one. A load stores them as
// empty, so they are lost unless the user notices. Text fits any value, so a text type has none.
export function countChosenTypeMisfits(itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>, columnIndex: number, detectedColumnType: ColumnType | undefined): number {
    const columnConfig = itemReading.columnConfigs.at(columnIndex);
    if (
        columnConfig == null ||
        detectedColumnType == null ||
        columnConfig.dataTypeId === 'string' ||
        constructColumnTypeId(columnConfig) === constructColumnTypeId(detectedColumnType)
    )
        return 0;
    const { count, total } = countColumnValues(columnConfig, itemReading.hasHeaders === true);
    return total - count;
}

// The icons beside a row's type and subtype labels, kept apart from the rows because the table's cells hold only text.
export function constructPreviewColumnIcons(itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>): PreviewColumnIcons[] {
    return itemReading.columnConfigs.map(({ dataSubtypeId, dataTypeId }) => ({
        dataSubtypeIcon: dataSubtypeId === undefined || dataSubtypeId === 'plain' ? undefined : DATA_SUBTYPE_ICONS[dataSubtypeId],
        dataTypeIcon: DATA_TYPE_ICONS[dataTypeId]
    }));
}

// The whole digits and decimal places of a number column with decimals. Undefined for any other column, whose length
// is one range.
export function constructDecimalLengthParts(columnConfig: ColumnAuditConfig): DecimalLengthParts | undefined {
    const { decimalSeparatorId = '.', dataTypeId, validMaxDecimals, validMaxWholeDigits, validMinDecimals, validMinWholeDigits } = columnConfig;
    if (dataTypeId !== 'numeric' || validMaxDecimals == null || validMaxDecimals === 0) return;
    const numberFormat = new Intl.NumberFormat(formatLocaleId.value);
    const wholeDigitsText = formatRange(validMinWholeDigits, validMaxWholeDigits, numberFormat);
    if (wholeDigitsText === '') return;
    return { decimalsText: formatRange(validMinDecimals, validMaxDecimals, numberFormat), separator: decimalSeparatorId, wholeDigitsText };
}

// Undefined for a column with no formats. Counts may be missing from a preview read before they were measured.
export function constructMostCommonFormat(formatCounts: Record<string, number> = {}): MostCommonFormat | undefined {
    const entries = Object.entries(formatCounts).toSorted((left, right) => right[1] - left[1]);
    const mostCommon = entries.at(0);
    if (mostCommon == null) return;
    const otherCount = entries.slice(1).reduce((sum, [, count]) => sum + count, 0);
    return { count: mostCommon[1], format: mostCommon[0], otherCount };
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function formatCount(count: number | undefined, numberFormat: Intl.NumberFormat): string {
    return count == null ? '' : numberFormat.format(count);
}

// The rules shared by a column's tab icons and its Overview, so the two always agree. Each is unknown until the whole
// item is read, because the rest of it could still lack or repeat a value.
// Mandatory ─ every record has a value. An invalid value still counts, because the field was filled in.
// Unique ─ no value repeats. Missing values are left out, as a unique index allows.
// Key ─ unique, mandatory and with no invalid value, because a key must hold in the loaded table and an invalid value
// loads empty.
export function constructColumnFacts(
    itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>,
    columnIndex: number,
    detectedColumnType: ColumnType | undefined,
    isAuditComplete: boolean
): ColumnFacts {
    const columnConfig = itemReading.columnConfigs.at(columnIndex);
    if (!isAuditComplete || columnConfig == null) return { isKey: undefined, isMandatory: undefined, isUnique: undefined };
    const isMandatory = columnConfig.hasMissingValues == null ? undefined : !columnConfig.hasMissingValues;
    const isUnique = columnConfig.validIsUnique;
    const isKey = isMandatory == null || isUnique == null ? undefined : isUnique && doesEveryColumnValueLoad(itemReading, columnIndex, detectedColumnType);
    return { isKey, isMandatory, isUnique };
}

// Every record has a value that loads. A value that does not fit a type the user chose loads empty, like an invalid one.
export function doesEveryColumnValueLoad(itemReading: Pick<ItemReading, 'columnConfigs' | 'hasHeaders'>, columnIndex: number, detectedColumnType: ColumnType | undefined): boolean {
    const columnConfig = itemReading.columnConfigs.at(columnIndex);
    return columnConfig?.hasMissingValues === false && (columnConfig.invalidValueCount ?? 0) === 0 && countChosenTypeMisfits(itemReading, columnIndex, detectedColumnType) === 0;
}

// A fact the engine could not settle says so, rather than leaving its row out.
export function formatYesNo(isTrue: boolean | undefined): string {
    if (isTrue == null) return t(TEXT, 'answer.unknown.label');
    return t(TEXT, isTrue ? 'answer.yes.label' : 'answer.no.label');
}

// From the smallest to the largest, or one figure when they are the same.
function formatRange(minimum: number | undefined, maximum: number | undefined, numberFormat: Intl.NumberFormat): string {
    if (minimum == null || maximum == null) return '';
    if (minimum === maximum) return numberFormat.format(minimum);
    return t(TEXT, 'column.range.text', { maximum: numberFormat.format(maximum), minimum: numberFormat.format(minimum) });
}

// How long a column's values are: text by its characters, and numbers by their whole digits then their decimal places.
// Thin spaces either side of the separator make the two ranges read as two, rather than as one number. A number with no
// decimal places shows its whole digits alone.
function formatLength(columnConfig: ColumnAuditConfig, numberFormat: Intl.NumberFormat): string {
    if (columnConfig.dataTypeId === 'string') return formatRange(columnConfig.validMinSize, columnConfig.validMaxSize, numberFormat);
    if (columnConfig.dataTypeId !== 'numeric') return '';
    const parts = constructDecimalLengthParts(columnConfig);
    return parts == null
        ? formatRange(columnConfig.validMinWholeDigits, columnConfig.validMaxWholeDigits, numberFormat)
        : `${parts.wholeDigitsText}${THIN_SPACE}${parts.separator}${THIN_SPACE}${parts.decimalsText}`;
}

// How a column's values are written, where that applies: the unit of its numbers, its decimal separator and its date
// order. A unit shows only when there is one, because a lone 'None' would not say what it is about.
function formatNotation(itemReading: Pick<ItemReading, 'columnConfigs'>, columnIndex: number, isNumeric: boolean): string {
    const columnConfig = itemReading.columnConfigs.at(columnIndex);
    if (columnConfig == null) return '';
    const unitColumnConfig = itemReading.columnConfigs.find((config) => config.derivedFromColumnIndex === columnIndex);
    let unitIds: string[] = [];
    if (isNumeric) unitIds = columnConfig.unitId == null ? Object.keys(unitColumnConfig?.validFrequentValues ?? {}) : [columnConfig.unitId];
    const parts = [...unitIds, formatDecimalSeparator(columnConfig.decimalSeparatorId), formatDateOrder(columnConfig.dateOrderId)].filter((part) => part !== '');
    return new Intl.ListFormat(localeId.value, { style: 'short', type: 'unit' }).format(parts);
}

function formatDecimalSeparator(decimalSeparatorId: ColumnAuditConfig['decimalSeparatorId']): string {
    if (decimalSeparatorId == null) return '';
    return t(TEXT, decimalSeparatorId === ',' ? 'column.decimalSeparator.comma.text' : 'column.decimalSeparator.point.text');
}

function formatDateOrder(dateOrderId: ColumnAuditConfig['dateOrderId']): string {
    if (dateOrderId == null) return '';
    return t(TEXT, dateOrderId === 'dayFirst' ? 'column.dateOrder.dayFirst.text' : 'column.dateOrder.monthFirst.text');
}

// A column with no format says why. The engine gives every value of 50 characters or fewer a format, so text with
// values but no format has only longer values.
function formatMostCommonFormat(columnConfig: ColumnAuditConfig, validValueCount: number): string {
    const mostCommonFormat = constructMostCommonFormat(columnConfig.validFormats);
    if (mostCommonFormat != null) return mostCommonFormat.format;
    if (validValueCount === 0) return t(TEXT, 'column.format.noValues.text');
    return columnConfig.dataTypeId === 'string' ? t(TEXT, 'column.format.tooLong.text') : '';
}

// How many of a column's values fit its current type, of those it holds. A header record's own value is not data.
function countColumnValues(columnConfig: ColumnAuditConfig, hasHeaders: boolean): { count: number; total: number } {
    const sampleCounts = Object.entries(columnConfig.inferenceCounts).map(([inferenceTypeId, count]) => ({
        inferenceTypeId,
        count: hasHeaders ? count - (columnConfig.leadingInferenceCounts[inferenceTypeId] ?? 0) : count
    }));
    const total = sampleCounts.reduce((sum, sampleCount) => sum + sampleCount.count, 0);
    return { count: countColumnMatches(columnConfig.dataTypeId, sampleCounts, total), total };
}

// A full match is just '100%'. The counts are only added below that, so a weak guess stands out.
// A column takes its main type, so every subtype of that type matches. Text fits any value.
function countColumnMatches(dataTypeId: DataTypeId, sampleCounts: { count: number; inferenceTypeId: string }[], total: number): number {
    if (dataTypeId === 'string') return total;
    let matchCount = 0;
    for (const { count, inferenceTypeId } of sampleCounts) if (inferenceTypeId === dataTypeId || inferenceTypeId.startsWith(`${dataTypeId}.`)) matchCount += count;
    return matchCount;
}
