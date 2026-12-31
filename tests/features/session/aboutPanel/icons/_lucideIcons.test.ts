// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { TEXT } from '@/features/session/aboutPanel/icons/_lucideIcons_.json';
import { constructLucideIconLabel, constructLucideIconUsage, LUCIDE_ICONS } from '@/features/session/aboutPanel/icons/_lucideIcons';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The list's own file is left out, because it imports every icon it lists and would hide one the app no longer uses.
const APP_SOURCES = import.meta.glob<string>(['@/**/*.{ts,vue}', '!**/_lucideIcons.ts'], { eager: true, import: 'default', query: '?raw' });
const LUCIDE_IMPORT_PATTERN = /^import \{([^}]*)\} from '@lucide\/vue';/gm; // From the start of a line, so an import that is commented out is not matched.

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('LUCIDE_ICONS', () => {
    it('lists exactly the Lucide icons the app imports', () => {
        expect(new Set(Object.keys(LUCIDE_ICONS))).toEqual(readImportedIconNames(Object.values(APP_SOURCES)));
    });
});

describe('constructLucideIconLabel', () => {
    it.each([
        ['ArrowDownNarrowWideIcon', 'arrow-down-narrow-wide'],
        ['Columns3CogIcon', 'columns-3-cog'],
        ['Maximize2Icon', 'maximize-2'],
        ['XIcon', 'x']
    ])('names %s as lucide.dev does', (name, label) => {
        expect(constructLucideIconLabel(name)).toBe(label);
    });
});

describe('constructLucideIconUsage', () => {
    it('has a label for every icon, and none for an icon that is no longer listed', () => {
        const names = Object.keys(LUCIDE_ICONS);
        const namesWithoutUsage = names.filter((name) => constructLucideIconUsage(name).endsWith('.label')); // A key with no label is shown as itself.
        expect(namesWithoutUsage).toEqual([]);
        expect(Object.keys(TEXT)).toHaveLength(names.length);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Every name is given the 'Icon' that an import can leave off, so an icon imported both ways is listed once.
function readImportedIconNames(sources: string[]): Set<string> {
    const names = new Set<string>();
    for (const source of sources) {
        for (const [, specifiers = ''] of source.matchAll(LUCIDE_IMPORT_PATTERN)) {
            for (const specifier of specifiers.split(',')) {
                const name = specifier.trim().split(' as ', 1)[0];
                if (name !== '' && !name.startsWith('type ')) names.add(`${name.replace(/Icon$/, '')}Icon`);
            }
        }
    }
    return names;
}
