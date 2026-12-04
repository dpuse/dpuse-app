// ── DPUse Framework
import { type EncodingDetectionConfig, getEncodingTypeConfigs } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const ENCODING_CANDIDATE_LIMIT = 5; // In hard cases many candidates tie at a low confidence, so only the best few are shown.
const DECODABLE_ENCODING_IDS = new Set<string>(
    getEncodingTypeConfigs()
        .filter(({ isDecodable }) => isDecodable)
        .map(({ id }) => id)
);

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The encodings detection found that are worth showing, best first: the best few that can be decoded, after any better
// ones that cannot, so the reader sees why those were passed over. The item step's encoding list and the data view's
// summary both show these, so they always agree.
export function selectShownEncodingCandidates(candidates: EncodingDetectionConfig[]): EncodingDetectionConfig[] {
    const shownCandidates: EncodingDetectionConfig[] = [];
    let decodableCount = 0;
    for (const candidate of candidates) {
        if (decodableCount === ENCODING_CANDIDATE_LIMIT) break;
        shownCandidates.push(candidate);
        if (DECODABLE_ENCODING_IDS.has(candidate.id)) decodableCount++;
    }
    return shownCandidates;
}
