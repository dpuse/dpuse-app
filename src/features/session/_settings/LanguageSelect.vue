<script setup lang="ts">
// Chooses the language of the app's text. The session menu and the Workspace dialog both show it.

// ── External Dependencies & Registrations
import auFlagURL from 'flag-icons/flags/4x3/au.svg';
import caFlagURL from 'flag-icons/flags/4x3/ca.svg';
import { computed } from 'vue';
import esFlagURL from 'flag-icons/flags/4x3/es.svg';
import gbFlagURL from 'flag-icons/flags/4x3/gb.svg';
import inFlagURL from 'flag-icons/flags/4x3/in.svg';
import usFlagURL from 'flag-icons/flags/4x3/us.svg';

// ── DPUse Framework
import { SUPPORTED_LANGUAGES } from '@dpuse/dpuse-shared';

// ── Local Framework
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { TEXT } from './LanguageSelect_.json';
import { AUTOMATIC_ID, automaticLocaleId, localeId, selectedLanguageId, t } from '@/state/locale';

// ── Static Components
import SelectInput from '@/components/ui/SelectInput.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Each flag is imported by name, so the build ships only these from 'flag-icons' and not all of its flags.
const FLAG_URLS: Record<(typeof SUPPORTED_LANGUAGES)[number]['flag'], string> = { au: auFlagURL, ca: caFlagURL, es: esFlagURL, gb: gbFlagURL, in: inFlagURL, us: usFlagURL };
const LANGUAGE_FLAG_URLS: Record<string, string> = Object.fromEntries(SUPPORTED_LANGUAGES.map((language) => [language.id, FLAG_URLS[language.flag]]));

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { labelHidden } = defineProps<{ labelHidden?: boolean }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The automatic option names what it stands for, so the user need not guess.
const languageOptions = computed<SelectOption[]>(() => {
    const language = SUPPORTED_LANGUAGES.find(({ id }) => id === automaticLocaleId)?.label ?? automaticLocaleId;
    return [{ hasSeparatorAfter: true, id: AUTOMATIC_ID, label: t(TEXT, 'automatic.label', { language }) }, ...SUPPORTED_LANGUAGES];
});
</script>

<template>
    <!-- Each flag has no text, because the name is beside it. See https://github.com/lipis/flag-icons. -->
    <SelectInput v-model="selectedLanguageId" :label="t(TEXT, 'language.label')" :label-hidden="labelHidden" :options="languageOptions">
        <template #icon><img alt="" class="h-4 w-5.5 object-fill ring-1 ring-black/10 dark:ring-white/10" :src="LANGUAGE_FLAG_URLS[localeId]" /></template>
        <template #option-icon="{ option }">
            <img
                alt=""
                class="mt-[calc((1lh-1rem)/2)] h-4 w-5.5 flex-none object-fill ring-1 ring-black/10 dark:ring-white/10"
                :src="LANGUAGE_FLAG_URLS[option.id] ?? LANGUAGE_FLAG_URLS[automaticLocaleId]"
            />
        </template>
    </SelectInput>
</template>
