// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type OtherServiceId = 'axiom' | 'cloudflare' | 'hanko';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The services outside DPUse that handle the user's data, in alphabetical order. Their names are brands, so they are
// not translated.
export const OTHER_SERVICE_CONFIGS: { id: OtherServiceId; label: string }[] = [
    { id: 'axiom', label: 'Axiom' },
    { id: 'cloudflare', label: 'Cloudflare' },
    { id: 'hanko', label: 'Hanko' }
];
