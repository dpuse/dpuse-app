// The words for a record a parser could not read, shared by every list of them, so an audit's issues on the item step
// and a load's errors on the explore step read the same way.

// ── DPUse Framework
import { formatNumberAsDecimalNumber, type SampleIssue } from '@dpuse/dpuse-shared';

// ── Local Framework
import { TEXT } from './issueLabels_.json';
import { formatLocaleId, t } from '@/state/locale';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Everything an issue can say, each part as its own phrase, so a language can order its words: where it is, by its
// lines and its value within the record, then what it is, then the value at fault.
export interface IssueLabels {
    fieldText: string | undefined;
    lineText: string | undefined;
    text: string;
    textIsParserMessage: boolean; // Shown in the text tab's font, because its quoted characters are the item's own.
    value: string | undefined; // As it appears in the item.
    valueLabel: string | undefined; // Says what the value is after a parser's message. The app's own wording leads into it.
    valueName: string | undefined; // In place of a value that cannot be seen, such as a space.
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The app's own wording for the issues it knows, by the parser's code. Any other issue shows the parser's message, which
// is in English.
const ISSUE_TEXT_KEYS: Partial<Record<string, keyof typeof TEXT>> = {
    CSV_INVALID_CLOSING_QUOTE: 'issue.invalidClosingQuote.text',
    CSV_NON_TRIMABLE_CHAR_AFTER_CLOSING_QUOTE: 'issue.charAfterClosingQuote.text',
    CSV_QUOTE_NOT_CLOSED: 'issue.quoteNotClosed.text',
    empty: 'issue.empty.text',
    INVALID_OPENING_QUOTE: 'issue.invalidOpeningQuote.text'
};

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A reading's issues, then the issues an audit found that the reading had not, so one found by both is listed once. An
// audit reads the item as its preview did, so the same problem has the same code, line and column in both.
export function combineIssues(readingIssues: SampleIssue[], auditIssues: SampleIssue[]): SampleIssue[] {
    const isAlreadyListed = (issue: SampleIssue): boolean =>
        readingIssues.some((readingIssue) => readingIssue.id === issue.id && readingIssue.lineNumber === issue.lineNumber && readingIssue.columnNumber === issue.columnNumber);
    return [...readingIssues, ...auditIssues.filter((issue) => !isAlreadyListed(issue))];
}

export function constructIssueLabels(issue: SampleIssue): IssueLabels {
    const textKey = ISSUE_TEXT_KEYS[issue.id];
    return {
        fieldText: issue.fieldNumber == null ? undefined : t(TEXT, 'issue.field.text', { field: formatCount(issue.fieldNumber) }),
        lineText: constructLineText(issue),
        text: textKey ? t(TEXT, textKey) : issue.message,
        textIsParserMessage: textKey == null,
        value: issue.value,
        valueLabel: textKey == null && issue.value != null ? t(TEXT, 'issue.value.label') : undefined,
        valueName: constructValueName(issue.value)
    };
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructLineText(issue: SampleIssue): string | undefined {
    if (issue.lineNumber == null) return;
    if (issue.columnNumber != null) return t(TEXT, 'issue.lineColumn.text', { column: formatCount(issue.columnNumber), line: formatCount(issue.lineNumber) });
    if (issue.endLineNumber == null) return t(TEXT, 'issue.line.text', { line: formatCount(issue.lineNumber) });
    return t(TEXT, 'issue.lines.text', { end: formatCount(issue.endLineNumber), start: formatCount(issue.lineNumber) });
}

// A value of only spaces or tabs cannot be seen, so it is named instead.
function constructValueName(value: string | undefined): string | undefined {
    if (value?.trim() !== '') return;
    if (value === ' ') return t(TEXT, 'issue.value.space.text');
    if (value === '\t') return t(TEXT, 'issue.value.tab.text');
    return t(TEXT, 'issue.value.whitespace.text');
}

function formatCount(count: number): string {
    return formatNumberAsDecimalNumber(count, 0, 0, formatLocaleId.value);
}
