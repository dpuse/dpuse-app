// ── External Dependencies & Registrations
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { parseThemeTokens } from '@/features/session/aboutPanel/theme/_themeTokens';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('parseThemeTokens', () => {
    it('groups tokens by blank line and pairs each with its light and dark values', () => {
        const css = `
            @theme inline {
                --color-surface: var(--surface); /* Content background */

                /* Status ─ for tags. */
                --color-info: var(--info);
            }
            :root, .light { --surface: white; --info: blue; }
            .dark { --surface: black; }
            .dark { --info: navy; }
        `;

        expect(parseThemeTokens(css)).toEqual([
            {
                id: 'surface',
                note: undefined,
                tokens: [{ id: 'surface', variableId: 'surface', note: 'Content background', lightValue: 'white', darkValue: 'black' }]
            },
            { id: 'info', note: 'Status ─ for tags.', tokens: [{ id: 'info', variableId: 'info', note: undefined, lightValue: 'blue', darkValue: 'navy' }] }
        ]);
    });

    it('finds a light and dark value for every token in the app theme', () => {
        const themeCss = readFileSync('src/assets/theme.css', 'utf-8'); // Read from disk, because Vitest turns every CSS import, '?raw' included, into an empty string.
        const tokens = parseThemeTokens(themeCss).flatMap((group) => group.tokens);

        expect(tokens.length).toBeGreaterThan(0);
        expect(tokens.filter((token) => token.lightValue == null || token.darkValue == null)).toEqual([]);
    });
});

describe('theme.css', () => {
    it('gives a light part of a dark page back every colour that dark mode softens and the light tokens use', () => {
        const themeCss = readFileSync('src/assets/theme.css', 'utf-8').replaceAll(/\/\*[\s\S]*?\*\//g, '');
        const softenedColors = new Set(Array.from(themeCss.matchAll(/(--color-[a-z]+-\d+): oklch/g), ([, name]) => name));
        const lightTokens = /:root,\s*\.light\s*\{([^}]*)\}/.exec(themeCss)?.[1] ?? '';
        const lightColors = new Set(Array.from(lightTokens.matchAll(/var\((--color-[a-z]+-\d+)\)/g), ([, name]) => name));
        const restoredColors = new Set(Array.from(themeCss.matchAll(/(--color-[a-z]+-\d+): --theme\(\1 inline\)/g), ([, name]) => name));

        expect(restoredColors.size).toBeGreaterThan(0);
        expect(restoredColors).toEqual(softenedColors.intersection(lightColors));
    });
});
