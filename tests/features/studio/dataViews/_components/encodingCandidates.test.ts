// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── DPUse Framework
import type { EncodingDetectionConfig } from '@dpuse/dpuse-shared';

// ── Local Framework
import { selectShownEncodingCandidates } from '@/features/studio/dataViews/_components/encodingCandidates';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('selectShownEncodingCandidates', () => {
    it('keeps the best five that can be decoded, with any better ones that cannot, and drops the rest', () => {
        const candidates = buildCandidates(['big5', 'gb18030', 'johab', 'ibm866', 'cp1125', 'koi8-u', 'cp875', 'cp500', 'ibm855']); // 'johab' and 'cp875' cannot be decoded.

        expect(selectShownEncodingCandidates(candidates).map(({ id }) => id)).toEqual(['big5', 'gb18030', 'johab', 'ibm866', 'cp1125', 'koi8-u']);
    });

    it('keeps every candidate when there are no more than five that can be decoded', () => {
        const candidates = buildCandidates(['cp500', 'cp850', 'macroman']);

        expect(selectShownEncodingCandidates(candidates)).toEqual(candidates);
        expect(selectShownEncodingCandidates([])).toEqual([]);
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildCandidates(ids: string[]): EncodingDetectionConfig[] {
    return ids.map((id, index) => ({ confidenceLevel: 1 - index / 10, id }) as EncodingDetectionConfig);
}
