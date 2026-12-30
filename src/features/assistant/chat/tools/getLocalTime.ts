// ── Local Framework
import { formatLocaleId } from '@/state/locale';

// ── Tools ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function executeGetLocalTime(): { time: string; timezone: string; date: string } {
    return {
        time: new Date().toLocaleTimeString(formatLocaleId.value),
        timezone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
        date: new Date().toLocaleDateString(formatLocaleId.value)
    };
}
