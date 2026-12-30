// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── Local Framework
import { constructRegionOptions, REGION_IDS } from '@/state/regions';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('constructRegionOptions', () => {
    it('names every region, each once', () => {
        const options = constructRegionOptions('en');

        expect(new Set(options.map((option) => option.id)).size).toBe(REGION_IDS.length);
        expect(options.filter((option) => option.label === option.id)).toStrictEqual([]);
    });

    it('names and orders the regions in the language given', () => {
        const labels = constructRegionOptions('es').map((option) => option.label);

        expect(labels.indexOf('Alemania')).toBeLessThan(labels.indexOf('España'));
        expect(labels).not.toContain('Germany');
    });
});
