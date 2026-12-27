// ── DPUse Framework
import type { DataFormatId, OfferedValueDelimiterId, RecordDelimiterId, ValueDelimiterId } from '@dpuse/dpuse-shared';
import { isOtherValueDelimiterId, listValueDelimiterCharacters } from '@dpuse/dpuse-shared';

// ── Local Framework
import { t } from '@/state/locale';
import { TEXT } from './readingLabels_.json';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DATA_FORMAT_LABEL_KEYS: Record<DataFormatId, keyof typeof TEXT> = {
    arrow: 'dataFormat.arrow.label',
    avro: 'dataFormat.avro.label',
    dtv: 'dataFormat.dtv.label',
    json: 'dataFormat.json.label',
    jsonl: 'dataFormat.jsonl.label',
    markdown: 'dataFormat.markdown.label',
    ods: 'dataFormat.ods.label',
    parquet: 'dataFormat.parquet.label',
    sav: 'dataFormat.sav.label',
    sqlite: 'dataFormat.sqlite.label',
    unknown: 'dataFormat.unknown.label',
    xlsx: 'dataFormat.xlsx.label',
    xml: 'dataFormat.xml.label'
};

const RECORD_DELIMITER_LABEL_KEYS: Record<RecordDelimiterId, keyof typeof TEXT> = {
    '\n': 'recordDelimiter.newline.label',
    '\r': 'recordDelimiter.carriageReturn.label',
    '\r\n': 'recordDelimiter.carriageReturnNewline.label'
};

const VALUE_DELIMITER_LABEL_KEYS: Record<OfferedValueDelimiterId | '', keyof typeof TEXT> = {
    '': 'valueDelimiter.other.label',
    ':': 'valueDelimiter.colon.label',
    ',': 'valueDelimiter.comma.label',
    '!': 'valueDelimiter.exclamationMark.label',
    ';': 'valueDelimiter.semicolon.label',
    ' ': 'valueDelimiter.space.label',
    '\t': 'valueDelimiter.tab.label',
    _: 'valueDelimiter.underscore.label',
    '0x1F': 'valueDelimiter.unitSeparator.label',
    '|': 'valueDelimiter.verticalBar.label'
};

// Characters that cannot be seen, or that read as punctuation of the sentence around them, by the name shown in their
// place.
const CHARACTER_LABEL_KEYS: Partial<Record<string, keyof typeof TEXT>> = {
    '\n': 'character.newline.label',
    '\r': 'character.carriageReturn.label',
    '\t': 'valueDelimiter.tab.label',
    ' ': 'valueDelimiter.space.label',
    '"': 'character.doubleQuote.label',
    '\u{1F}': 'valueDelimiter.unitSeparator.label',
    '\u{FEFF}': 'character.byteOrderMark.label'
};

const TYPED_VALUE_DELIMITER_SEPARATOR = ' · '; // Between several typed delimiters. A middle dot, because a comma or a space is often a delimiter itself.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function constructDataFormatLabel(dataFormatId: DataFormatId): string {
    return t(TEXT, DATA_FORMAT_LABEL_KEYS[dataFormatId]);
}

export function constructRecordDelimiterLabel(recordDelimiterId: RecordDelimiterId): string {
    return t(TEXT, RECORD_DELIMITER_LABEL_KEYS[recordDelimiterId]);
}

// A delimiter the user typed shows what they typed, and several typed delimiters show each of them.
export function constructValueDelimiterLabel(valueDelimiterId: ValueDelimiterId): string {
    if (!isOtherValueDelimiterId(valueDelimiterId)) return t(TEXT, VALUE_DELIMITER_LABEL_KEYS[valueDelimiterId]);
    const text = listValueDelimiterCharacters(valueDelimiterId)
        .map((typedText) => constructTypedTextLabel(typedText))
        .join(TYPED_VALUE_DELIMITER_SEPARATOR);
    return t(TEXT, 'valueDelimiter.typed.label', { text });
}

// Text the user typed as a delimiter, or a character of it, as it is shown. A character that cannot be seen, such as a
// space or a tab, shows its name, because the text itself would look empty.
export function constructTypedTextLabel(text: string): string {
    const labelKey = CHARACTER_LABEL_KEYS[text];
    return labelKey === undefined ? text : t(TEXT, labelKey);
}
