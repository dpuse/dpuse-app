// The figures the audit and the load show in their status bars, formatted the same way on both steps, and the colours of
// the bars that show how much of an item was read.

// ── DPUse Framework
import { formatNumberAsDecimalNumber } from '@dpuse/dpuse-shared';

// ── Local Framework
import { formatLocaleId } from '@/state/locale';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Green when the whole item was read, the same green as valid values in the column headers' value bars, and blue in the
// same strength for part of it.
export const COMPLETE_AMOUNT_COLOR_CLASS = 'bg-[color-mix(in_srgb,var(--color-success-text)_40%,var(--color-card))]';
export const PART_AMOUNT_COLOR_CLASS = 'bg-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-card))]';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Up to two decimal places, rounded down so part of an item never reads as 100. A share too small to show reads as under
// the smallest one that can be shown, rather than as 0.
export function formatStatusPercentage(percentage: number): string {
    const shownPercentage = Math.floor(percentage * 100) / 100;
    const isTooSmallToShow = percentage > 0 && shownPercentage === 0;
    const percentageText = formatNumberAsDecimalNumber(isTooSmallToShow ? 0.01 : shownPercentage, 2, 0, formatLocaleId.value);
    return isTooSmallToShow ? `<${percentageText}` : percentageText;
}

// Two decimal places, as the finished time has, so the time does not change its form when the work ends. Rounded down,
// so a time that counts up never reads ahead of the finished time.
export function formatElapsedDuration(milliseconds: number): string {
    return constructSecondsFormat().format(Math.floor(milliseconds / 10) / 100);
}

// Two decimal places, as the data view's document shows the same time. A time under 0.01 seconds reads as under that
// limit, rather than as 0.
export function formatFinishedDuration(milliseconds: number): string {
    const secondsFormat = constructSecondsFormat();
    const seconds = milliseconds / 1000;
    return seconds < 0.01 ? `<${secondsFormat.format(0.01)}` : secondsFormat.format(seconds);
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function constructSecondsFormat(): Intl.NumberFormat {
    return new Intl.NumberFormat(formatLocaleId.value, { maximumFractionDigits: 2, minimumFractionDigits: 2, style: 'unit', unit: 'second' });
}
