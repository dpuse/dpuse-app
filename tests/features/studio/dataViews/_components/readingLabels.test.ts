// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── DPUse Framework
import { constructOtherValueDelimiterId } from '@dpuse/dpuse-shared';

// ── Local Framework
import { constructTypedTextLabel, constructValueDelimiterLabel } from '@/features/studio/dataViews/_components/readingLabels';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('constructValueDelimiterLabel', () => {
    it('names an offered delimiter', () => {
        expect(constructValueDelimiterLabel(';')).toBe('Semicolon');
    });

    it('shows a typed delimiter as typed', () => {
        expect(constructValueDelimiterLabel(constructOtherValueDelimiterId('||'))).toBe('Other (||)');
    });

    it('shows each of several typed delimiters, naming one that cannot be seen', () => {
        expect(constructValueDelimiterLabel(constructOtherValueDelimiterId('||', ' ', ';'))).toBe('Other (|| · Space · ;)');
    });
});

describe('constructTypedTextLabel', () => {
    it.each([
        [' ', 'Space'],
        ['\t', 'Tab'],
        ['\n', 'Newline'],
        ['"', 'Double quote']
    ])('names %j, which cannot be seen or reads as punctuation', (text, label) => {
        expect(constructTypedTextLabel(text)).toBe(label);
    });

    it('shows any other text as typed', () => {
        expect(constructTypedTextLabel('||')).toBe('||');
    });
});
