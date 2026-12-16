// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type OtherServiceId = 'anthropic' | 'axiom' | 'cloudflare' | 'hanko' | 'openAI';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// The services outside DPUse that handle the user's data, in the order a user meets them: hosting, sign-in, activity,
// then the Assistant's providers. Their names are brands, so they are not translated.
export const OTHER_SERVICE_CONFIGS: { id: OtherServiceId; label: string }[] = [
    { id: 'cloudflare', label: 'Cloudflare' },
    { id: 'hanko', label: 'Hanko' },
    { id: 'axiom', label: 'Axiom' },
    { id: 'anthropic', label: 'Anthropic' },
    { id: 'openAI', label: 'OpenAI' }
];
