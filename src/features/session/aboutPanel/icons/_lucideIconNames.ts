// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LUCIDE_IMPORT_PATTERN = /^import \{([^}]*)\} from '@lucide\/vue';/gm; // From the start of a line, so an import that is commented out is not matched.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Reads the names of the Lucide icons the app uses from its own source files, so the icons page lists a new icon
// without being edited. Each name is without the 'Icon' that an import can end with, so an icon imported both ways is
// listed once.
export function readLucideIconNames(sources: string[]): string[] {
    const names = new Set<string>();
    for (const source of sources) {
        for (const [, specifiers = ''] of source.matchAll(LUCIDE_IMPORT_PATTERN)) {
            for (const specifier of specifiers.split(',')) {
                const name = specifier.trim().split(' as ', 1)[0];
                if (name !== '' && !name.startsWith('type ')) names.add(name.replace(/Icon$/, ''));
            }
        }
    }
    return [...names].toSorted((nameA, nameB) => nameA.localeCompare(nameB));
}

// The name an icon has on lucide.dev, such as 'columns-3-cog' for 'Columns3Cog'.
export function constructLucideIconLabel(name: string): string {
    return name.replaceAll(/(?<=[a-z\d])(?=[A-Z])|(?<=[a-z])(?=\d)/g, '-').toLowerCase();
}
