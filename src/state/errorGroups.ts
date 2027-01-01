// The news that the status of an error the signed-in user met has changed, as the account monitor receives it. Shared
// by the notice that an error is fixed and the Issues list.

// ── External Dependencies & Registrations
import { shallowRef } from 'vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface ErrorGroupStatusChange {
    id: string; // The id the Issues list knows the error by.
    statusId: ErrorGroupStatusId;
}

export type ErrorGroupStatusId = 'fixed' | 'noActionPlanned' | 'open' | 'recurred';

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const fixedErrorGroupIds = shallowRef<string[]>([]); // Fixed while the app is open, and not yet seen by the user.
export const latestErrorGroupStatusChange = shallowRef<ErrorGroupStatusChange>();

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// An error that is no longer fixed, such as one that has happened again, leaves the notice.
export function announceErrorGroupStatus(statusChange: ErrorGroupStatusChange): void {
    const otherIds = fixedErrorGroupIds.value.filter((id) => id !== statusChange.id);
    fixedErrorGroupIds.value = statusChange.statusId === 'fixed' ? [...otherIds, statusChange.id] : otherIds;
    latestErrorGroupStatusChange.value = statusChange;
}

export function clearFixedErrorGroups(): void {
    fixedErrorGroupIds.value = [];
}
