// ── External Dependencies & Registrations
import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── Local Framework
import type * as Locale from '@/state/locale';
import { AUTOMATIC_ID, localeId, n, selectedLanguageId, selectedRegionId, t } from '@/state/locale';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'greeting.text': { en: 'Hello {name}', es: 'Hola {name}' },
    'colour.text': { en: 'Colour', 'en-CA': 'Colour', 'en-US': 'Color' },
    'organisation.text': { en: 'Organisation', 'en-US': 'Organization' },
    'english.text': { en: 'Only in English' },
    'brace.text': { en: "Wrap it in {'{'}braces{'}'}" }
};

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('t', () => {
    afterEach(() => {
        selectedLanguageId.value = AUTOMATIC_ID;
        selectedRegionId.value = AUTOMATIC_ID;
    });

    it('reads the current language and follows a change to it', () => {
        expect(t(TEXT, 'greeting.text', { name: 'Ana' })).toBe('Hello Ana');

        localeId.value = 'es';
        expect(t(TEXT, 'greeting.text', { name: 'Ana' })).toBe('Hola Ana');
    });

    it('falls back to English where a language has no translation yet', () => {
        localeId.value = 'es';
        expect(t(TEXT, 'english.text')).toBe('Only in English');
    });

    it('uses American spelling where it differs, and British English elsewhere', () => {
        localeId.value = 'en-US';
        expect(t(TEXT, 'colour.text')).toBe('Color');
        expect(t(TEXT, 'english.text')).toBe('Only in English');
    });

    it('uses Canadian spelling where it differs, and American elsewhere', () => {
        localeId.value = 'en-CA';
        expect(t(TEXT, 'colour.text')).toBe('Colour');
        expect(t(TEXT, 'organisation.text')).toBe('Organization');
    });

    it('shows the key rather than crashing when a key built at run time does not exist', () => {
        expect(t(TEXT as Record<string, { en: string }>, 'missing.text')).toBe('missing.text');
    });

    it('leaves a placeholder with no matching parameter showing its name', () => {
        expect(t(TEXT, 'greeting.text', { other: 'Ana' })).toBe('Hello name');
    });

    it('writes quoted text out as it is, so a translation can include a brace', () => {
        expect(t(TEXT, 'brace.text', {})).toBe('Wrap it in {braces}');
    });
});

describe('n', () => {
    afterEach(() => {
        selectedLanguageId.value = AUTOMATIC_ID;
        selectedRegionId.value = AUTOMATIC_ID;
    });

    it('formats a number for the current language and region', () => {
        expect(n(1234.5)).toBe('1,234.5');

        localeId.value = 'es';
        selectedRegionId.value = 'ES';
        expect(n(12_345.5)).toBe('12.345,5');
    });
});

describe('localeId', () => {
    afterEach(resetLocale);

    it('takes the first browser language the app supports', async () => {
        await expect(loadLocaleId(['fr-FR', 'es', 'en'])).resolves.toBe('es');
    });

    it('matches a regional language by its base language', async () => {
        await expect(loadLocaleId(['es-MX'])).resolves.toBe('es');
    });

    it('gives a browser its own English where the app offers it, and British English otherwise', async () => {
        await expect(loadLocaleId(['en-US', 'en'])).resolves.toBe('en-US');
        await expect(loadLocaleId(['en-GB', 'en-US'])).resolves.toBe('en');
        await expect(loadLocaleId(['en-AU'])).resolves.toBe('en-AU');
        await expect(loadLocaleId(['en-CA', 'en'])).resolves.toBe('en-CA');
        await expect(loadLocaleId(['en-NZ'])).resolves.toBe('en');
        await expect(loadLocaleId(['en'])).resolves.toBe('en');
    });

    it('falls back to English when no browser language is supported', async () => {
        await expect(loadLocaleId(['fr-FR', 'de'])).resolves.toBe('en');
    });
});

describe('selectedLanguageId', () => {
    afterEach(resetLocale);

    it('keeps a chosen language after a reload, over the browser’s', async () => {
        const locale = await loadLocale(['en-GB']);
        locale.selectedLanguageId.value = 'es';
        await nextTick();

        await expect(loadLocaleId(['en-GB'])).resolves.toBe('es');
    });

    it('follows the browser again once automatic is chosen', async () => {
        localStorage.setItem('dpuse-language', 'es');
        const locale = await loadLocale(['en-GB']);

        locale.selectedLanguageId.value = locale.AUTOMATIC_ID;
        expect(locale.localeId.value).toBe('en');
    });

    it('treats a saved language the app does not offer as automatic', async () => {
        localStorage.setItem('dpuse-language', 'fr');

        await expect(loadLocaleId(['es-MX'])).resolves.toBe('es');
    });
});

describe('formatLocaleId', () => {
    afterEach(resetLocale);

    it('takes the browser’s region, so a British browser gets British dates', async () => {
        const locale = await loadLocale(['en-GB', 'en']);

        expect(locale.formatLocaleId.value).toBe('en-GB');
        expect(new Intl.DateTimeFormat(locale.formatLocaleId.value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(Date.UTC(2026, 9, 1, 18, 56))).toBe(
            '1 Oct 2026, 18:56'
        );
    });

    it('takes the first region the browser lists, whatever its language', async () => {
        const locale = await loadLocale(['en', 'zh-Hant-TW', 'de-DE']);

        expect(locale.automaticRegionId.value).toBe('TW');
    });

    it('reads the region of a tag that is not a valid locale', async () => {
        const locale = await loadLocale(['en-US@posix']);

        expect(locale.formatLocaleId.value).toBe('en-US');
    });

    it('puts the day first in English when the browser lists no region', async () => {
        const locale = await loadLocale(['en']);

        expect(new Intl.DateTimeFormat(locale.formatLocaleId.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(Date.UTC(2026, 9, 1))).toBe('1 Oct 2026');
    });

    it('formats American English for the chosen region, not the United States', async () => {
        const locale = await loadLocale(['en-US']);
        expect(locale.formatLocaleId.value).toBe('en-US');

        locale.selectedRegionId.value = 'GB';
        expect(locale.localeId.value).toBe('en-US');
        expect(locale.formatLocaleId.value).toBe('en-GB');
    });

    it('takes the country of a chosen language while the region is automatic', async () => {
        const locale = await loadLocale(['en-NZ']);

        locale.selectedLanguageId.value = 'en-US';
        expect(locale.formatLocaleId.value).toBe('en-US');

        locale.selectedLanguageId.value = 'en';
        expect(locale.formatLocaleId.value).toBe('en-GB');

        locale.selectedLanguageId.value = 'es';
        expect(locale.formatLocaleId.value).toBe('es-ES');
    });

    it('keeps the browser’s region while the language is automatic, and returns to it', async () => {
        const locale = await loadLocale(['es-MX']);
        expect(locale.formatLocaleId.value).toBe('es-MX');

        locale.selectedLanguageId.value = 'en-US';
        expect(locale.formatLocaleId.value).toBe('en-US');

        locale.selectedLanguageId.value = locale.AUTOMATIC_ID;
        expect(locale.formatLocaleId.value).toBe('es-MX');
    });

    it('keeps a chosen region when the language changes', async () => {
        const locale = await loadLocale(['en-GB']);
        locale.selectedRegionId.value = 'DE';

        locale.selectedLanguageId.value = 'es';
        expect(locale.formatLocaleId.value).toBe('es-DE');
    });

    it('keeps a chosen region after a reload, and writes numbers its way', async () => {
        const locale = await loadLocale(['en-GB']);
        locale.selectedRegionId.value = 'DE';
        await nextTick();

        const reloadedLocale = await loadLocale(['en-GB']);
        expect(reloadedLocale.formatLocaleId.value).toBe('en-DE');
        expect(reloadedLocale.n(12_345.5)).toBe('12.345,5');
    });

    it('treats a saved region that does not exist as automatic', async () => {
        localStorage.setItem('dpuse-region', 'ZZ');
        const locale = await loadLocale(['en-GB']);

        expect(locale.formatLocaleId.value).toBe('en-GB');
    });

    it('puts the day first in English for a region with no English format of its own', async () => {
        localStorage.setItem('dpuse-region', 'BR');
        const locale = await loadLocale(['en-US']);

        expect(new Intl.DateTimeFormat(locale.formatLocaleId.value, { dateStyle: 'medium', timeZone: 'UTC' }).format(Date.UTC(2026, 9, 1))).toBe('1 Oct 2026');
    });
});

describe('contentLocaleId', () => {
    afterEach(resetLocale);

    it('saves what the user writes in any English under one entry', async () => {
        const locale = await loadLocale(['en-US']);
        expect(locale.contentLocaleId.value).toBe('en');

        locale.selectedLanguageId.value = 'en-AU';
        expect(locale.contentLocaleId.value).toBe('en');

        locale.selectedLanguageId.value = 'es';
        expect(locale.contentLocaleId.value).toBe('es');
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The browser's settings are read once, as the module loads, so this loads it afresh under the browser languages given.
async function loadLocaleId(languages: string[]): Promise<string> {
    const locale = await loadLocale(languages);
    return locale.localeId.value;
}

async function loadLocale(languages: string[]): Promise<typeof Locale> {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);
    vi.resetModules();
    return import('@/state/locale');
}

function resetLocale(): void {
    vi.restoreAllMocks();
    vi.resetModules();
    localStorage.clear();
}
