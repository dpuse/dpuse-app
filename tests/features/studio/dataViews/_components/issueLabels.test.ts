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

    it('says where an issue is, by its lines, record and value, each as its own phrase', () => {
        const labels = constructIssueLabels(buildIssue({ endLineNumber: 250_115, fieldNumber: 2, lineNumber: 250_113, recordNumber: 250_112 }));

        expect(labels).toMatchObject({ fieldText: 'Value 2', lineText: 'Lines 250,113–250,115', recordText: 'Record 250,112' });
        expect(constructIssueLabels(buildIssue({ lineNumber: 4 })).lineText).toBe('Line 4');
        expect(constructIssueLabels(buildIssue({ columnNumber: 9, lineNumber: 4 })).lineText).toBe('Line 4, column 9');
        expect(constructIssueLabels(buildIssue({}))).toMatchObject({ fieldText: undefined, lineText: undefined, recordText: undefined });
    });

    it('words an issue it knows in the app’s language, and gives the parser’s message for any other', () => {
        expect(constructIssueLabels(buildIssue({ id: 'CSV_QUOTE_NOT_CLOSED' })).text).toBe('A quote opens here and is never closed.');
        expect(constructIssueLabels(buildIssue({ id: 'SOMETHING_NEW', message: 'The parser said this.' })).text).toBe('The parser said this.');

        localeId.value = 'es';
        expect(constructIssueLabels(buildIssue({ id: 'CSV_QUOTE_NOT_CLOSED' })).text).toBe('Aquí se abren unas comillas que nunca se cierran.');
    });

    it('names a value that cannot be seen, and shows any other as it is', () => {
        expect(constructIssueLabels(buildIssue({ value: ' ' }))).toMatchObject({ value: ' ', valueName: 'a space' });
        expect(constructIssueLabels(buildIssue({ value: '\t' })).valueName).toBe('a tab');
        expect(constructIssueLabels(buildIssue({ value: ' \t ' })).valueName).toBe('blank space');
        expect(constructIssueLabels(buildIssue({ value: 'ab' }))).toMatchObject({ value: 'ab', valueName: undefined });
    });
});

describe('combineIssues', () => {
    it('adds the issues an audit found past the preview, and lists one found by both once', () => {
        const noteIssue = buildIssue({ id: 'columnTypesReset', severityId: 'info' });
        const previewIssue = buildIssue({ lineNumber: 5, recordNumber: 5 });
        const laterIssue = buildIssue({ lineNumber: 250_113, recordNumber: 250_112 });

        expect(combineIssues([previewIssue, noteIssue], [{ ...previewIssue }, laterIssue])).toEqual([previewIssue, noteIssue, laterIssue]);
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
        recordNumber: undefined,
        severityId: 'warning',
        value: undefined,
        ...overrides
    };
}
