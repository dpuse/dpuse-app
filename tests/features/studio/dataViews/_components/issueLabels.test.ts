// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';

// ── DPUse Framework
import type { SampleIssue } from '@dpuse/dpuse-shared';

// ── Local Framework
import { localeId } from '@/state/locale';
import { combineIssues, constructIssueLabels } from '@/features/studio/dataViews/_components/issueLabels';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('constructIssueLabels', () => {
    afterEach(() => {
        localeId.value = 'en';
    });

    it('says where an issue is, by its lines and value, each as its own phrase', () => {
        const labels = constructIssueLabels(buildIssue({ endLineNumber: 250_115, fieldNumber: 2, lineNumber: 250_113 }));

        expect(labels).toMatchObject({ fieldText: 'Value 2', lineText: 'Lines 250,113–250,115' });
        expect(constructIssueLabels(buildIssue({ lineNumber: 4 })).lineText).toBe('Line 4');
        expect(constructIssueLabels(buildIssue({ columnNumber: 9, lineNumber: 4 })).lineText).toBe('Line 4, column 9');
        expect(constructIssueLabels(buildIssue({}))).toMatchObject({ fieldText: undefined, lineText: undefined });
    });

    it('words an issue it knows in the app’s language, and gives the parser’s message for any other', () => {
        expect(constructIssueLabels(buildIssue({ id: 'CSV_QUOTE_NOT_CLOSED' }))).toMatchObject({ text: 'A quote opens here and is never closed.', textIsParserMessage: false });
        expect(constructIssueLabels(buildIssue({ id: 'SOMETHING_NEW', message: 'The parser said this.' }))).toMatchObject({ text: 'The parser said this.', textIsParserMessage: true });

        localeId.value = 'es';
        expect(constructIssueLabels(buildIssue({ id: 'CSV_QUOTE_NOT_CLOSED' })).text).toBe('Aquí se abren unas comillas que nunca se cierran.');
    });

    it('names a value that cannot be seen, and shows any other as it is', () => {
        expect(constructIssueLabels(buildIssue({ value: ' ' }))).toMatchObject({ value: ' ', valueName: 'a space' });
        expect(constructIssueLabels(buildIssue({ value: '\t' })).valueName).toBe('a tab');
        expect(constructIssueLabels(buildIssue({ value: ' \t ' })).valueName).toBe('blank space');
        expect(constructIssueLabels(buildIssue({ value: 'ab' }))).toMatchObject({ value: 'ab', valueName: undefined });
    });

    it('labels a value only after a parser’s message, because the app’s own wording leads into it', () => {
        expect(constructIssueLabels(buildIssue({ id: 'SOMETHING_NEW', value: 'ab' })).valueLabel).toBe('Found:');
        expect(constructIssueLabels(buildIssue({ id: 'SOMETHING_NEW', value: undefined })).valueLabel).toBeUndefined();
        expect(constructIssueLabels(buildIssue({ id: 'INVALID_OPENING_QUOTE', value: 'ab' })).valueLabel).toBeUndefined();
    });
});

describe('combineIssues', () => {
    it('adds the issues an audit found past the preview, and lists one found by both once', () => {
        const noteIssue = buildIssue({ id: 'columnTypesReset', severityId: 'info' });
        const previewIssue = buildIssue({ columnNumber: 3, lineNumber: 5 });
        const sameLineIssue = buildIssue({ columnNumber: 8, lineNumber: 5 });
        const laterIssue = buildIssue({ lineNumber: 250_113 });

        expect(combineIssues([previewIssue, noteIssue], [{ ...previewIssue }, sameLineIssue, laterIssue])).toEqual([previewIssue, noteIssue, sameLineIssue, laterIssue]);
        expect(combineIssues([], [])).toEqual([]);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildIssue(overrides: Partial<SampleIssue>): SampleIssue {
    return {
        endLineNumber: undefined,
        fieldNumber: undefined,
        id: 'INVALID_OPENING_QUOTE',
        lineNumber: undefined,
        message: 'A quote opens in the middle of a value.',
        severityId: 'warning',
        value: undefined,
        ...overrides
    };
}
