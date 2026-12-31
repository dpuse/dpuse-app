<script setup lang="ts">
// Chooses the region that dates, times and numbers are written for, with an example under it. The session menu and the
// Workspace dialog both show it.

// ── External Dependencies & Registrations
import { computed } from 'vue';

// ── Local Framework
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { TEXT } from './RegionSelect_.json';
import { AUTOMATIC_ID, automaticRegionId, formatLocaleId, localeId, n, selectedRegionId, t } from '@/state/locale';
import { constructRegionOptions, getRegionLabel } from '@/state/regions';

// ── Static Components
import SelectInput from '@/components/ui/SelectInput.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// What the example shows. The day is over 12, the time is in the evening and the number is over a million, so that every
// difference between regions shows: the order of the date, the 24 hour clock and how digits are grouped.
const EXAMPLE_DATE = new Date(2026, 11, 31, 18, 56);
const EXAMPLE_NUMBER = 1_234_567.89;

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const { labelHidden } = defineProps<{ labelHidden?: boolean }>();

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

// The automatic option names what it stands for, so the user need not guess.
const regionOptions = computed<SelectOption[]>(() => {
    const label =
        automaticRegionId.value == null ? t(TEXT, 'automatic.unknown.label') : t(TEXT, 'automatic.label', { region: getRegionLabel(automaticRegionId.value, localeId.value) });
    return [{ hasSeparatorAfter: true, id: AUTOMATIC_ID, label }, ...constructRegionOptions(localeId.value)];
});

// The chosen region's date, time and number, because a region's name does not say how it writes them.
const regionExample = computed(() => {
    const date = new Intl.DateTimeFormat(formatLocaleId.value, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(EXAMPLE_DATE);
    const time = new Intl.DateTimeFormat(formatLocaleId.value, { timeStyle: 'short' }).format(EXAMPLE_DATE);
    return [date, time, n(EXAMPLE_NUMBER)].join(' · ');
});
</script>

<template>
    <div>
        <SelectInput v-model="selectedRegionId" :description="regionExample" :label="t(TEXT, 'region.label')" :label-hidden="labelHidden" :options="regionOptions" />

        <!-- Region Example ─ In line with the select's value. Hidden from screen readers, because the select reads it out as
             its description. -->
        <div aria-hidden="true" class="px-[calc(--spacing(2.5)+1px)] pt-1 text-xs text-muted" data-region="RegionExample">{{ regionExample }}</div>
    </div>
</template>
