<script setup lang="ts">
// ── External Dependencies & Registrations
import type { Action, AnyState, ContinueWithLoginIdentifierInputs, State } from '@teamhanko/hanko-frontend-sdk';
import { onMounted, onUnmounted, ref, shallowRef, useTemplateRef } from 'vue';

// ── Local Framework
import { AppError } from '@dpuse/dpuse-shared';
import { emailAddress } from '@/state/session';
import { t } from '@/state/locale';
import { useDialogs } from '@/state/dialogs';
import { type AppFailure, raiseFailure } from '@/state/errors';
import { constructFlow, destroyFlow } from '@/services/auth';

// ── Static Components
import BusyBar from '@/components/ui/BusyBar.vue';
import DPUseLogo from '@/components/branding/DPUseLogo.vue';
import ErrorNotice from '@/components/ui/error/ErrorNotice.vue';
import LoginForm from '@/features/session/authPanel/LoginForm.vue';
import PasswordForm from '@/features/session/authPanel/PasswordForm.vue';
import ScrollArea from '@/components/ui/scroll/ScrollArea.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'serviceUnavailable.error': {
        en: 'The Hanko authentication service is currently unavailable. An error has been logged and we will follow up with the service provider.',
        es: 'El servicio de autenticación de Hanko no está disponible actualmente. Se ha registrado un error y haremos seguimiento con el proveedor del servicio.'
    }
};

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const { closeDialog } = useDialogs();
const containerElement = useTemplateRef<HTMLDivElement>('container');
const flowConstructed = ref(false);
const flowIsReturning = ref(false); // True from Back on the password step until Hanko reaches the first step again, so the busy bar shows in between.
const signInFailure = shallowRef<AppFailure | undefined>();
const handleIdEntered = ref<((identifier: string) => Promise<void>) | undefined>(undefined);
const handlePasswordBack = ref<(() => Promise<void>) | undefined>(undefined);
const handlePasswordEntered = ref<((identifier: string) => Promise<void>) | undefined>(undefined);
const uiStateId = ref<'enterId' | 'selectSignInMethod' | 'enterPasscode' | 'enterPassword' | undefined>(undefined);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

onMounted(async () => {
    try {
        await constructFlow('login', ({ state }: { state: AnyState }) => {
            void safeHandleLoginFlowStateChange(state);
        });
        flowConstructed.value = true;
    } catch (error) {
        signInFailure.value = raiseFailure(new AppError('Failed to initialise sign in flow.', 'dpuse-app.SessionAuthPanel', { data: { typeId: 'handled' }, cause: error }));
    }
});

onUnmounted(() => {
    destroyFlow();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// The flow is rebuilt from scratch: whatever state it reached is what failed, so resuming it is not an option.
function handleRetrySignIn(): void {
    signInFailure.value = undefined;
    flowConstructed.value = false;
    destroyFlow();
    void constructFlow('login', ({ state }: { state: AnyState }) => {
        void safeHandleLoginFlowStateChange(state);
    })
        .then(() => (flowConstructed.value = true))
        .catch((error: unknown) => {
            signInFailure.value = raiseFailure(
                new AppError('Failed to initialise sign in flow.', 'dpuse-app.SessionAuthPanel.handleRetrySignIn', { data: { typeId: 'handled' }, cause: error })
            );
        });
}

// ── Login flow helpers ───────────────────────────────────────────────────────────────────────────────────────────────

async function safeHandleLoginFlowStateChange(state: AnyState): Promise<void> {
    try {
        await handleLoginFlowStateChange(state);
    } catch (error) {
        signInFailure.value = raiseFailure(
            new AppError('Failed to handle sign in flow state change.', 'dpuse-app.SessionAuthPanel.safeHandleLoginFlowStateChange', { data: { typeId: 'handled' }, cause: error })
        );
    }
}

async function handleLoginFlowStateChange(state: AnyState): Promise<void> {
    switch (state.name) {
        case 'preflight':
            return;
        case 'login_init':
            handleLoginFlowInitState(state);
            return;
        case 'login_method_chooser':
            return handleLoginFlowMethodChooserState(state);
        case 'passcode_confirmation':
            handleLoginFlowPasscodeState(state);
            return;
        case 'login_password':
            handleLoginFlowPasswordState(state);
            return;
        case 'onboarding_create_passkey':
            return handleLoginFlowOnboardingCreatePasskeyState(state);
        case 'success':
            // The form stays on screen while the dialog closes. Clearing it here would show the 'serviceUnavailable'
            // text until the URL changes and the dialog has gone.
            destroyFlow();
            closeDialog(); // Signed in, so the dialog has finished its job and takes itself off the URL.
            return;
        case 'error':
            throw new Error('Sign in flow reached its error state.', { cause: state.error });
        default:
            throw new Error(`Sign in flow reached unexpected state '${state.name}'.`);
    }
}

function handleLoginFlowInitState(state: State<'login_init'>): void {
    const action = state.actions.continue_with_login_identifier as Action<ContinueWithLoginIdentifierInputs>;
    const input = action.inputs.email ?? action.inputs.identifier;
    if (!input) throw new Error('No sign in identifier or email.');
    uiStateId.value = 'enterId';
    flowIsReturning.value = false;
    handleIdEntered.value = async (identifier: string): Promise<void> => {
        const result = await action.run({ [input.name]: identifier });
        if (result.error) console.log(result.error, result);
        emailAddress.value = identifier;
    };
}

async function handleLoginFlowMethodChooserState(state: State<'login_method_chooser'>): Promise<void> {
    const action = uiStateId.value === undefined ? state.actions.back : state.actions.continue_to_password_login;
    if (!action) throw new Error('No password sign in action.');
    const result = await action.run();
    if (result.error) console.log(result.error, result);
}

function handleLoginFlowPasscodeState(_state: State<'passcode_confirmation'>): void {
    uiStateId.value = 'enterPasscode';
    // eslint-disable-next-line @typescript-eslint/require-await -- Code pending...
    handlePasswordEntered.value = async (parameter: unknown): Promise<void> => {
        console.log('PASSCODE', parameter);
    };
}

function handleLoginFlowPasswordState(state: State<'login_password'>): void {
    uiStateId.value = 'enterPassword';
    handlePasswordEntered.value = async (password: string): Promise<void> => {
        const action = state.actions.password_login;
        const result = await action.run({ password });
        if (result.error) console.log(result.error, result);
    };
    handlePasswordBack.value = async (): Promise<void> => {
        uiStateId.value = undefined;
        flowIsReturning.value = true;
        const action = state.actions.back;
        const result = await action.run();
        if (!result.error) return;
        console.log(result.error, result);
        flowIsReturning.value = false;
    };
}

async function handleLoginFlowOnboardingCreatePasskeyState(state: State<'onboarding_create_passkey'>): Promise<void> {
    const action = state.actions.skip;
    if (!action) throw new Error('No create passkey skip action.');
    const result = await action.run();
    if (result.error) console.log(result.error, result);
}

// ── Transition helpers ───────────────────────────────────────────────────────────────────────────────────────────────

// Pins the container at the height it currently occupies. 'onEnter' animates from that to the incoming form's height,
// and a transition needs a real value to start from — left at 'auto' it does not interpolate and the form snaps in.
// Used before entering as well as before leaving, because the first form has nothing leaving ahead of it: the flow it
// belongs to is constructed asynchronously, so it arrives seconds after the dialog opened, into an empty container.
function pinContainerHeight(): void {
    const container = containerElement.value;
    if (!container) return;
    container.style.height = `${String(container.offsetHeight)}px`;
    container.style.overflow = 'hidden';
}

function onEnter(element: Element): void {
    const container = containerElement.value;
    if (!container) return;
    const newHeight = (element as HTMLElement).offsetHeight;
    container.style.transition = 'height 0.25s ease-in-out';
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- Reading the height forces a layout, so the transition starts from the current height.
    container.offsetHeight;
    container.style.height = `${String(newHeight)}px`;
}

function onAfterEnter(): void {
    const container = containerElement.value;
    if (!container) return;
    container.style.height = '';
    container.style.overflow = '';
    container.style.transition = '';
}
</script>

<template>
    <!-- Covers the region when the sign-in flow never started or stopped part way: the form below leads nowhere, so
         there is nothing here left to keep. The logo is laid over it rather than above it, so the dialog still reads as
         the sign-in dialog; the close button belongs to the frame and is already over everything here. -->
    <div v-if="signInFailure" class="relative flex min-h-0 flex-1">
        <ErrorNotice :failures="[signInFailure]" @retry="handleRetrySignIn" />
        <DPUseLogo class="absolute top-8 left-8 size-12" />
    </div>

    <ScrollArea v-else scroll-area-padding-bottom="var(--dialog-foot-inset)">
        <div class="flex flex-col gap-y-3 py-8 pr-4 pl-8">
            <DPUseLogo class="size-12" />

            <div ref="container" :aria-busy="!flowConstructed">
                <Transition name="dpuse-action-fade" mode="out-in" @before-enter="pinContainerHeight" @before-leave="pinContainerHeight" @enter="onEnter" @after-enter="onAfterEnter">
                    <LoginForm v-if="uiStateId === 'enterId' && handleIdEntered" :on-trigger="handleIdEntered" />

                    <PasswordForm
                        v-else-if="uiStateId === 'enterPassword' && handlePasswordEntered && handlePasswordBack"
                        :email-address="emailAddress"
                        @back="handlePasswordBack"
                        @submit="handlePasswordEntered"
                    />

                    <!-- Busy Bar ─ Hanko sets up the sign-in flow, and goes back to its first step, over the network, so
                         no form can show until it answers. -->
                    <BusyBar v-else-if="!flowConstructed || flowIsReturning" />

                    <div v-else>{{ t(TEXT, 'serviceUnavailable.error') }}</div>
                </Transition>
            </div>
        </div>
    </ScrollArea>
</template>
