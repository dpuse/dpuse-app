// ── External Dependencies & Registrations
import { shallowRef } from 'vue';
import type { ShallowRef } from 'vue';
import { useAsyncState } from '@vueuse/core';
import type { User } from '@teamhanko/hanko-frontend-sdk';

// ── DPUse Framework
import { AppError } from '@dpuse/dpuse-shared';

// ── Local Framework
import { retrieveAuthUser } from '@/services/auth';
import { type AppFailure, raiseFailure } from '@/state/errors';

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

// What Hanko keeps about the signed-in user, read as the page that shows it opens, so a change made elsewhere shows the
// next time the page is opened.
export function useAccountUser(): {
    reloadUser: () => void;
    retrievalFailure: ShallowRef<AppFailure | undefined>;
    user: ShallowRef<User | undefined>;
    userIsLoading: ShallowRef<boolean>;
} {
    const retrievalFailure = shallowRef<AppFailure>();
    const {
        executeImmediate,
        isLoading: userIsLoading,
        state: user
    } = useAsyncState(retrieveAuthUser, undefined, {
        onError: (error) => {
            retrievalFailure.value = raiseFailure(new AppError('Failed to retrieve your account details.', 'dpuse-app._useAccountUser.useAccountUser', { cause: error }));
        },
        onSuccess: () => {
            retrievalFailure.value = undefined;
        }
    });
    return { reloadUser: () => void executeImmediate(), retrievalFailure, user, userIsLoading };
}
