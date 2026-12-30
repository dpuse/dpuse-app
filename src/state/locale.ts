// ── External Dependencies & Registrations
import { computed } from 'vue';
import { useLocalStorage } from '@vueuse/core';

// ── DPUse Framework
import { DEFAULT_LOCALE_ID, type LocaleId, type LocaleLabel, resolveLocaleText, SUPPORTED_LANGUAGES } from '@dpuse/dpuse-shared';

// ── Local Framework
import { REGION_IDS } from '@/state/regions';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Translations = Record<string, LocaleLabel>;

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const AUTOMATIC_ID = 'auto'; // Chosen for a language or region that follows the browser.
const INTERNATIONAL_ENGLISH_ID = 'en-001'; // Formats a date with the day before the month, where 'en' alone means American English.

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Selections ─ 'auto' is saved as itself, not as what it stands for, so the app follows the browser when its settings
// change.
export const selectedLanguageId = useLocalStorage<string>('dpuse-language', AUTOMATIC_ID);
export const selectedRegionId = useLocalStorage<string>('dpuse-region', AUTOMATIC_ID);

// ── Browser Settings
export const automaticLocaleId = establishBrowserLocaleId();
const browserRegionId = establishBrowserRegionId(); // Undefined when the browser lists only languages, such as 'en'.

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// Undefined while the language is automatic. A saved language the app does not offer counts as automatic.
const selectedLanguage = computed(() => SUPPORTED_LANGUAGES.find((language) => language.id === selectedLanguageId.value));

// The language of the app's text.
export const localeId = computed<LocaleId>({
    get: () => selectedLanguage.value?.id ?? automaticLocaleId,
    set: (languageId) => (selectedLanguageId.value = languageId)
});

// The language that names and descriptions the user writes are saved under. Every English shares one entry, so what is
// written in one shows in the others.
export const contentLocaleId = computed<LocaleId>(() => (localeId.value.startsWith('en-') ? 'en' : localeId.value));

// The region used until the user chooses one. A language the user chose brings its own country, which its flag names, so
// 'English (US)' gives American dates. An automatic language leaves the region to the browser, because the app may not
// offer the browser's exact language: 'es-MX' shows the text for Spain but keeps Mexico's formats.
export const automaticRegionId = computed(() => selectedLanguage.value?.flag.toUpperCase() ?? browserRegionId);

// The locale that dates, times and numbers are formatted in. The language chooses the words, and the region chooses how
// a value is written: 'en-GB' shows '18:56' where 'en-US' shows '6:56 PM'.
export const formatLocaleId = computed(() => {
    const regionId = REGION_IDS.includes(selectedRegionId.value) ? selectedRegionId.value : automaticRegionId.value;
    return constructFormatLocaleId(localeId.value, regionId);
});

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function n(value: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(formatLocaleId.value, options).format(value);
}

export function t<T extends Translations>(translations: T, id: keyof T & string, parameters?: Record<string, number | string>): string {
    const translation = translations[id] as LocaleLabel | undefined; // Undefined only when a key is built at run time, so the key is shown rather than crashing.
    const text = resolveLocaleText(translation, localeId.value) ?? id;
    return parameters ? interpolateParameters(text, parameters) : text;
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// A region replaces the one a language such as 'en-US' names, so American spelling can go with British dates. Browsers have
// no English format for some regions, such as Brazil, and format those as American English. International English is used
// instead, and when no region is known, because most of the world puts the day before the month.
function constructFormatLocaleId(languageId: LocaleId, regionId: string | undefined): string {
    const [baseLanguageId = languageId] = languageId.split('-', 1);
    const regionalLocaleId = regionId == null ? languageId : `${baseLanguageId}-${regionId}`;
    const resolvedLocaleId = new Intl.DateTimeFormat(regionalLocaleId).resolvedOptions().locale;
    return resolvedLocaleId === 'en' ? INTERNATIONAL_ENGLISH_ID : regionalLocaleId;
}

// Each browser language is matched in full first, so 'en-US' gives American English. An English the app does not
// offer, such as 'en-NZ', gives British.
function establishBrowserLocaleId(): LocaleId {
    for (const browserLanguageId of navigator.languages) {
        const lowerCaseId = browserLanguageId.toLowerCase();
        const language = SUPPORTED_LANGUAGES.find(({ id }) => id.toLowerCase() === lowerCaseId) ?? SUPPORTED_LANGUAGES.find(({ id }) => id === lowerCaseId.split('-', 1)[0]);
        if (language) return language.id;
    }
    return DEFAULT_LOCALE_ID;
}

// The first region the browser lists, whatever its language, because any region says more about the user than none. Read
// with a pattern because 'Intl.Locale' throws on a tag such as 'en-US@posix', which Chromium can list on Linux.
function establishBrowserRegionId(): string | undefined {
    for (const languageId of navigator.languages) {
        const regionId = /-([a-z]{2}|\d{3})\b/iu.exec(languageId)?.[1];
        if (regionId != null) return regionId.toUpperCase();
    }
    return undefined;
}

// '{name}' is replaced by the parameter of that name. "{'text'}" is replaced by the text inside the quotes, so a
// translation can include a brace or other character that would otherwise be read as a placeholder.
function interpolateParameters(text: string, parameters: Record<string, number | string>): string {
    return text.replaceAll(/\{(\w+)\}|\{('.*?')\}/gu, (match, parameterId, fixedString): string => {
        if (fixedString != null) {
            return fixedString.slice(1, -1);
        }
        return Object.hasOwn(parameters, parameterId) ? String(parameters[parameterId]) : parameterId;
    });
}
