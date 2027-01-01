// ── External Dependencies & Registrations
import { afterEach, describe, expect, it } from 'vitest';

// ── Local Framework
import { announceErrorGroupStatus, clearFixedErrorGroups, fixedErrorGroupIds } from '@/state/errorGroups';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('errorGroups', () => {
    afterEach(() => {
        clearFixedErrorGroups();
    });

    it('counts an error announced as fixed twice once', () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });
        announceErrorGroupStatus({ id: 'b', statusId: 'fixed' });
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });

        expect(fixedErrorGroupIds.value).toStrictEqual(['b', 'a']);
    });

    it('drops a fixed error that happens again', () => {
        announceErrorGroupStatus({ id: 'a', statusId: 'fixed' });
        announceErrorGroupStatus({ id: 'a', statusId: 'recurred' });

        expect(fixedErrorGroupIds.value).toStrictEqual([]);
    });
});
