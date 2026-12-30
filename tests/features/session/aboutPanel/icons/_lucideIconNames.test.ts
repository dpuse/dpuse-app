// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { constructLucideIconLabel, readLucideIconNames } from '@/features/session/aboutPanel/icons/_lucideIconNames';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('readLucideIconNames', () => {
    it('lists each icon once, in order, whether it is imported with or without its suffix', () => {
        const sources = [
            "import { PlusIcon, ChevronDown } from '@lucide/vue';",
            "import {\n    ChevronDownIcon,\n    CheckIcon as TickIcon,\n    type LucideIcon\n} from '@lucide/vue';"
        ];

        expect(readLucideIconNames(sources)).toEqual(['Check', 'ChevronDown', 'Plus']);
    });

    it('leaves out imports from other packages and imports that are commented out', () => {
        const sources = ["import { computed } from 'vue';\n// import { StarIcon } from '@lucide/vue';\nimport { SunIcon } from '@lucide/vue';"];

        expect(readLucideIconNames(sources)).toEqual(['Sun']);
    });
});

describe('constructLucideIconLabel', () => {
    it.each([
        ['ArrowDownNarrowWide', 'arrow-down-narrow-wide'],
        ['Columns3Cog', 'columns-3-cog'],
        ['Maximize2', 'maximize-2'],
        ['X', 'x']
    ])('names %s as lucide.dev does', (name, label) => {
        expect(constructLucideIconLabel(name)).toBe(label);
    });
});
