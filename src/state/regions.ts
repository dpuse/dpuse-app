// ── DPUse Framework
import { COUNTRY_CODE_PAIRS } from '@dpuse/dpuse-shared';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const REGION_IDS = COUNTRY_CODE_PAIRS.map(([alpha2Code]) => alpha2Code);

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Every region with its name in a language, in that language's alphabetical order.
export function constructRegionOptions(localeId: string): { id: string; label: string }[] {
    const regionNames = new Intl.DisplayNames(localeId, { type: 'region' });
    const collator = new Intl.Collator(localeId);
    return REGION_IDS.map((id) => ({ id, label: regionNames.of(id) ?? id })).toSorted((left, right) => collator.compare(left.label, right.label));
}

export function getRegionLabel(regionId: string, localeId: string): string {
    return new Intl.DisplayNames(localeId, { type: 'region' }).of(regionId) ?? regionId;
}
