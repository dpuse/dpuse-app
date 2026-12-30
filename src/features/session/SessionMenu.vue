<script setup lang="ts">
// ── External Dependencies & Registrations
import esFlagURL from 'flag-icons/flags/4x3/es.svg';
import gbFlagURL from 'flag-icons/flags/4x3/gb.svg';
import { CableIcon, ExpandIcon, HardDriveIcon, InfoIcon, MonitorIcon, MoonIcon, ShrinkIcon, SunIcon, UserCogIcon } from '@lucide/vue';
import { type Component, computed, nextTick, onMounted, onUnmounted, useTemplateRef } from 'vue';
import { useConfirmDialog, useEventListener, useFullscreen } from '@vueuse/core';

// ── DPUse Framework
import { AppError, formatNumberAsDuration, type LocaleId, SUPPORTED_LANGUAGES } from '@dpuse/dpuse-shared';

// ── Local Framework
import { appearance } from '@/state/appearance';
import { raiseAppFailure } from '@/state/errors';
import { removeAccountWorkspaceStoreRecords } from '@/services/workspaceStore';
import { showModalDialog } from '@/utilities/index.ts';
import { signOut } from '@/services/auth';
import { unsavedWorkIsPresent } from '@/state/unsavedWork';
import { useDialogs } from '@/state/dialogs';
import { emailAddress, expiresIn, lifetime, sessionIsAuthenticated, setSessionExpiryTimer } from '@/state/session';
import { isPWA, viewportIsWide } from '@/state/device';
import { localeId, t } from '@/state/locale';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import CloseButton from '@/components/ui/action/CloseButton.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import ScrollAreaFit from '@/components/ui/scroll/ScrollArea.vue';
import Separator from '@/components/ui/Separator.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'about.label': { en: 'About DPUse', es: 'Acerca de DPUse' },
    'appearance.label': { en: 'Appearance', es: 'Apariencia' },
    'collapse.label': { en: 'Collapse', es: 'Contraer' },
    'dark.label': { en: 'Dark', es: 'Oscura' },
    'expand.label': { en: 'Expand', es: 'Expandir' },
    'fullScreen.label': { en: 'Screen', es: 'Pantalla' },
    'language.label': { en: 'Language', es: 'Idioma' },
    'light.label': { en: 'Light', es: 'Clara' },
    'manageAccount.label': { en: 'Manage your account', es: 'Administrar tu cuenta' },
    'manageData.label': { en: 'Manage your data', es: 'Administrar tus datos' },
    'managePlugins.label': { en: 'Manage your plugins', es: 'Gestionar tus complementos' },
    'reload.label': { en: 'Reload', es: 'Recargar' },
    'signedIn.label': { en: 'Signed in', es: 'Sesión iniciada' },
    'signedOut.label': { en: 'Not signed in', es: 'Sin iniciar sesión' },
    'signInRegister.label': { en: 'Sign in / Register', es: 'Iniciar sesión / Registrarse' },
    'signOut.confirm.text': { en: 'Your unsaved changes will be lost.', es: 'Tus cambios sin guardar se perderán.' },
    'signOut.confirm.title': { en: 'Sign Out?', es: '¿Desconectar?' },
    'signOut.label': { en: 'Sign out', es: 'Desconectar' },
    'signOutAndRemove.confirm.label': { en: 'Remove and sign out', es: 'Eliminar y desconectar' },
    'signOutAndRemove.confirm.text': {
        en: 'Your data views will be removed from this browser. They cannot be brought back, because they are not saved anywhere else.',
        es: 'Tus vistas de datos se eliminarán de este navegador. No se pueden recuperar, porque no se guardan en ningún otro lugar.'
    },
    'signOutAndRemove.confirm.title': { en: 'Remove Your Data?', es: '¿Eliminar tus datos?' },
    'signOutAndRemove.label': { en: 'Sign out and remove my data', es: 'Desconectar y eliminar mis datos' },
    'system.label': { en: 'System', es: 'Sistema' },
    'workspace.label': { en: 'Workspace', es: 'Espacio de trabajo' }
};

// The appearance choices, in the order the chooser shows them.
const APPEARANCE_OPTIONS: { icon: Component; id: 'auto' | 'dark' | 'light'; textKey: keyof typeof TEXT }[] = [
    { icon: MonitorIcon, id: 'auto', textKey: 'system.label' },
    { icon: SunIcon, id: 'light', textKey: 'light.label' },
    { icon: MoonIcon, id: 'dark', textKey: 'dark.label' }
];

// Each flag is imported by name, so the build ships only these from 'flag-icons' and not all of its flags.
const FLAG_URLS: Record<(typeof SUPPORTED_LANGUAGES)[number]['flag'], string> = { es: esFlagURL, gb: gbFlagURL };

// A language or Workspace row has the look of a row in the Workspace dialog's sidebar.
const ROW_CLASSES = 'flex w-full flex-none items-center gap-x-2 rounded-md px-2 py-1 text-left text-sm/6 focus-visible:-outline-offset-2';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const emit = defineEmits<{ continue: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogElement = useTemplateRef<HTMLDialogElement>('dialogReference');
const isFullScreenSupported = document.fullscreenEnabled; // Stricter than 'useFullscreen', which only checks the API exists: this is also false where the page may not go fullscreen.
const { openDialog } = useDialogs();
const { store: currentAppearance } = appearance;
const { isFullscreen: screenIsFullscreen, toggle: toggleFullscreen } = useFullscreen();

// ── Heading ─ Whose account the menu is for. A session's claims need not carry an email address.
const headingText = computed(() => (sessionIsAuthenticated.value === true ? (emailAddress.value ?? t(TEXT, 'signedIn.label')) : t(TEXT, 'signedOut.label')));

// ── Sign Out Confirmation ─ Signing out moves to another store, so unsaved work cannot come along.
const { cancel: cancelSignOut, confirm: confirmSignOut, isRevealed: signOutConfirmIsOpen, reveal: revealSignOutConfirm } = useConfirmDialog();

// ── Sign Out and Remove Confirmation
const { cancel: cancelSignOutAndRemove, confirm: confirmSignOutAndRemove, isRevealed: signOutAndRemoveConfirmIsOpen, reveal: revealSignOutAndRemoveConfirm } = useConfirmDialog();

const elapsed = computed(() => {
    return lifetime.value == null || lifetime.value === 0 ? 0 : ((lifetime.value - (expiresIn.value ?? 0)) / lifetime.value) * 100;
});

const formattedExpiresIn = computed(() => formatNumberAsDuration(expiresIn.value, 'second', localeId.value));

// ── Initialisation ───────────────────────────────────────────────────────────────────────────────────────────────────

setSessionExpiryTimer(true);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The menu is mounted only while open, so it opens itself. 'showModal' is what promotes it to the top layer, and with
// it comes the scrim (its own '::backdrop'), Escape, focus containment, focus returned to the avatar button, and the
// rest of the document marked inert — none of which is reimplemented here.
onMounted(() => {
    if (dialogElement.value) showModalDialog(dialogElement.value);
});

// Bound here rather than in the template because a click on the backdrop reports the dialog itself as its target, and
// the accessibility lint reads a click handler on a 'dialog' as one put on a static element. Dismissal by pointer
// belongs beside dismissal by Escape in any case.
useEventListener(dialogElement, 'click', handleClick);

onUnmounted(() => {
    setSessionExpiryTimer();
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

// Escape is stopped from closing the element itself: the parent owns whether the menu exists, and letting the browser
// close it would leave the node mounted but hidden, with no leave animation and nothing to reopen it.
function handleCancel(event: Event): void {
    event.preventDefault();
    emit('continue');
}

// Only a click that lands on the dialog itself is a backdrop click: anything inside the menu reports that child as the
// target. The avatar button is covered by the backdrop while the menu is open, so clicking it arrives here and closes.
function handleClick(event: MouseEvent): void {
    if (event.target !== dialogElement.value) return;
    emit('continue');
}

async function handleOpenAbout(): Promise<void> {
    await openDialog('about'); // Awaited so the menu closes only once the URL carries the dialog.
    emit('continue');
}

async function handleManageAccount(): Promise<void> {
    await openDialog('account'); // Awaited so the menu closes only once the URL carries the dialog.
    emit('continue');
}

async function handleManageData(): Promise<void> {
    await openDialog('data'); // Awaited so the menu closes only once the URL carries the dialog.
    emit('continue');
}

async function handleManagePlugins(): Promise<void> {
    await openDialog('plugins'); // Awaited so the menu closes only once the URL carries the dialog.
    emit('continue');
}

function handleReloadApp(): void {
    location.reload();
}

async function handleSetAppearance(mode: 'dark' | 'light' | 'auto'): Promise<void> {
    appearance.value = mode;
    await nextTick();
    emit('continue');
}

function handleSetLanguage(id: LocaleId): void {
    localeId.value = id;
    emit('continue');
}

async function handleSignInRegister(): Promise<void> {
    await openDialog('auth'); // Awaited so the menu closes only once the URL carries the dialog.
    emit('continue');
}

async function handleSignOut(): Promise<void> {
    if (unsavedWorkIsPresent.value) {
        const { isCanceled } = await revealSignOutConfirm();
        if (isCanceled) return;
    }
    await signOut();
    emit('continue');
}

// For a user leaving a shared computer. The data is removed first, so a failure leaves them signed in and able to try
// again, rather than signed out with their data still in the browser.
async function handleSignOutAndRemove(): Promise<void> {
    const { isCanceled } = await revealSignOutAndRemoveConfirm();
    if (isCanceled) return;

    try {
        await removeAccountWorkspaceStoreRecords();
    } catch (error) {
        raiseAppFailure(new AppError('Failed to remove data from this browser.', 'dpuse-app.SessionMenu.handleSignOutAndRemove', { data: { typeId: 'handled' }, cause: error }));
        return;
    }
    await handleSignOut();
}

async function handleToggleWindowExpansion(): Promise<void> {
    await toggleFullscreen();
    emit('continue');
}
</script>
<template>
    <dialog
        ref="dialogReference"
        class="hidden size-auto flex-col overflow-hidden bg-surface p-0 text-content backdrop:transition-colors backdrop:duration-200 backdrop:ease-[ease] open:flex motion-reduce:backdrop:transition-none starting:open:backdrop:bg-transparent"
        :class="
            viewportIsWide
                ? 'fixed top-auto right-auto bottom-[calc(var(--safe-bottom-offset)+2.5rem+0.5rem)] left-3 m-0 max-h-[calc(100vh-var(--safe-bottom-offset)-2.5rem-0.5rem-1rem)] w-sm max-w-[calc(100vw-1.5rem)] rounded-md border border-separator shadow-md backdrop:bg-transparent'
                : 'fixed inset-x-0 top-auto bottom-0 m-0 max-h-[calc(100dvh-env(safe-area-inset-top)-8px)] max-w-none rounded-t-3xl border border-b-0 sheet-edge shadow-sheet backdrop:bg-overlay'
        "
        data-dialog-surface
        @cancel="handleCancel"
    >
        <!-- The class list is mostly a reply to the UA's dialog stylesheet.
             'hidden ... open:flex' rather than a bare 'flex': the UA hides a dialog that is not open, and any author
             'display' would defeat that and leave the menu on screen permanently.
             'top-auto'/'right-auto' undo the UA's 'inset: 0' on a modal dialog, which would otherwise stretch the menu
             to fill the viewport rather than sit where the offsets above put it.
             'size-auto' undoes the UA's 'fit-content' on both axes. They are not the same thing here: with 'top'
             auto, 'height: auto' already shrink-wraps, while WebKit sizing a 'fit-content' column flex container drops
             the body — 'flex-1' against a zero basis — to nothing and leaves the header alone on screen. Width matters
             for the same reason in reverse: the sheet spans 'inset-x-0' and is meant to fill it, which 'fit-content'
             would shrink to the content instead. 'max-w-none' undoes the UA's maximum width, which would keep the
             sheet clear of the screen's sides.
             The sheet has the look of 'Dialog' shown as a sheet: edge to edge, with its rounded top, fading line
             ('sheet-edge') and shadow.
             'data-dialog-surface' gives the menu a dialog's lighter greys in the dark appearance, so its edge shows
             against the near-black page. The wide menu's border is 'border-separator', as a dialog's is.
             'border-b-0' because the UA's 'border: solid' leaves a medium bottom border the old div never had.
             The scrim: wide, the menu is a small popover anchored to the avatar button and the backdrop only has to
             swallow the click that dismisses it, so it stays clear. Narrow, the menu is a sheet over most of the
             screen, so it dims. 'starting:' fades it in, because the backdrop has no state before the dialog is shown.
             The comments stay inside the root: above it they would be sibling root nodes, making this multi-root and
             costing the transition classes the parent applies here. -->
        <!-- Header ─ 55px high over its line, with a medium-weight title, as every dialog's header is. -->
        <div class="flex h-14 flex-none items-center justify-between border-b border-b-separator bg-card pr-3 pl-4">
            <span class="min-w-0 truncate text-lg font-medium">{{ headingText }}</span>
            <CloseButton @click="emit('continue')" />
        </div>

        <ScrollAreaFit class="flex-1" :scroll-area-padding-right="0">
            <!-- The rows are inset 8px. Everything else, the lines included, is inset 8px more, so it starts where the
                 rows' flags and icons do, under the title. A line as wide as a row's fill would stick out past the
                 boxes and buttons beside it. A sheet's foot also clears the iPhone's home indicator. -->
            <div class="flex flex-col px-2 pt-2" :class="viewportIsWide ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom))]'">
                <!-- Display ─ Its labels take the look of the group labels, because in this menu they head groups too. -->
                <div class="flex gap-x-6 px-2">
                    <div class="flex flex-1 flex-col">
                        <div class="flex flex-col">
                            <!-- <div class="border-boundary h-px flex-1 border-t" /> -->
                            <div class="mb-1 group-label">{{ t(TEXT, 'appearance.label') }}</div>
                            <!-- <div class="border-boundary h-px flex-1 border-t" /> -->
                        </div>
                        <!-- Appearance Choices ─ One bordered group with a line between its segments, as the website's appearance
                             switch is, so the three read as one choice. The chosen segment takes the floating pill's
                             colours, as the selected view in a toolbar does. Each is a toggle button, not a radio button,
                             because choosing one closes the menu, which arrow keys in a radio group must not do. -->
                        <div :aria-label="t(TEXT, 'appearance.label')" class="flex overflow-hidden rounded-md border border-separator" role="group">
                            <ActionWrapper
                                v-for="option in APPEARANCE_OPTIONS"
                                :key="option.id"
                                :aria-pressed="currentAppearance === option.id"
                                class="flex flex-1 flex-col items-center justify-center p-1.75 not-first:border-l not-first:border-separator focus-visible:-outline-offset-2"
                                :class="
                                    currentAppearance === option.id ? 'bg-pill text-selected-text hover:bg-pill-hover' : 'hover:state-hover active:state-press dark:text-content'
                                "
                                @click="handleSetAppearance(option.id)"
                            >
                                <component :is="option.icon" aria-hidden="true" class="size-4.5" :stroke-width="1.6" />
                                <span class="mt-0.5 max-w-full truncate text-xs">{{ t(TEXT, option.textKey) }}</span>
                            </ActionWrapper>
                        </div>
                    </div>

                    <div v-if="isFullScreenSupported" class="flex flex-none flex-col">
                        <div class="mb-1 group-label">{{ t(TEXT, 'fullScreen.label') }}</div>
                        <!-- Full Screen ─ Bordered as the appearance choices are, so the two controls on the row match. -->
                        <ActionWrapper
                            class="flex flex-col items-center justify-center rounded-md border border-separator px-3 py-1.75 hover:state-hover active:state-press dark:text-content"
                            @click="handleToggleWindowExpansion"
                        >
                            <ShrinkIcon v-if="screenIsFullscreen" aria-hidden="true" class="size-4.5" :stroke-width="1.6" />
                            <ExpandIcon v-else aria-hidden="true" class="size-4.5" :stroke-width="1.6" />
                            <span class="mt-0.5 text-xs">{{ t(TEXT, screenIsFullscreen ? 'collapse.label' : 'expand.label') }}</span>
                        </ActionWrapper>
                    </div>
                </div>

                <!-- Languages ─ A group, spaced as a group in a list is: the label is 8px under the line and 4px above its
                     first row. Its line has 12px above it, not 8px, because a box's border looks closer to a line than
                     a row's text does. -->
                <Separator class="mx-2 mt-3" />
                <div class="px-2 pt-2 pb-1 group-label">{{ t(TEXT, 'language.label') }}</div>
                <ActionWrapper
                    v-for="lang in SUPPORTED_LANGUAGES"
                    :key="lang.id"
                    :aria-pressed="localeId === lang.id"
                    :class="[ROW_CLASSES, localeId === lang.id ? 'pointer-events-none state-selected' : 'hover:state-hover-row active:state-press']"
                    @click="handleSetLanguage(lang.id)"
                >
                    <!-- See https://github.com/lipis/flag-icons. -->
                    <img :src="FLAG_URLS[lang.flag]" class="h-4 w-5.5 object-fill ring-1 ring-black/10 dark:ring-white/10" :alt="lang.label" />
                    <div>{{ lang.label }}</div>
                </ActionWrapper>

                <!-- Expiry Timer -->
                <!-- <template v-if="sessionIsAuthenticated">
                    <div class="text-muted text-xs">Expires in {{ formattedExpiresIn }}</div>
                    <div class="mb-1 flex h-1.5 w-full flex-none overflow-hidden rounded-full">
                        <div class="bg-green-500 transition-[width] duration-1000 ease-linear" :style="{ width: `${100 - elapsed}%` }" />
                        <div class="bg-amber-500 transition-[width] duration-1000 ease-linear" :style="{ width: `${elapsed}%` }" />
                    </div>
                </template> -->

                <!-- Workspace ─ A group, spaced as the languages are, with 8px between their last row and its
                     line. Each icon has 4px more after it than a flag has, because it is that much narrower, so the
                     names in both groups line up. -->
                <Separator class="mx-2 mt-2" />
                <div class="px-2 pt-2 pb-1 group-label">{{ t(TEXT, 'workspace.label') }}</div>

                <!-- Manage Account -->
                <ActionWrapper v-if="sessionIsAuthenticated" class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleManageAccount">
                    <UserCogIcon aria-hidden="true" class="mr-1 size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'manageAccount.label') }}
                </ActionWrapper>

                <!-- Manage Data ─ Shown signed out too, because use without an account keeps data in this browser as well. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleManageData">
                    <HardDriveIcon aria-hidden="true" class="mr-1 size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'manageData.label') }}
                </ActionWrapper>

                <!-- Manage Plugins ─ Shown signed out too, because plugins need no account. Its icon is the one the dialog's
                     sidebar shows, so the two read as the same thing. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleManagePlugins">
                    <CableIcon aria-hidden="true" class="mr-1 size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'managePlugins.label') }}
                </ActionWrapper>

                <!-- About ─ Shown signed out too. Last, because it is read, not managed. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleOpenAbout">
                    <InfoIcon aria-hidden="true" class="mr-1 size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'about.label') }}
                </ActionWrapper>

                <!-- Session ─ A group with no label. Its line has 8px above it, after a row, and with the first button's
                     margin 12px under it, before a box. -->
                <Separator class="mx-2 mt-2 mb-1" />

                <!-- Reload -->
                <RectangleButton v-if="isPWA" class="mx-2 mt-2 min-w-50 justify-start" variant="guarded" @click="handleReloadApp">{{ t(TEXT, 'reload.label') }}</RectangleButton>

                <!-- Sign In / Sign Out -->
                <RectangleButton v-if="sessionIsAuthenticated" class="mx-2 mt-2 min-w-50 justify-start" variant="guarded" @click="handleSignOut">{{
                    t(TEXT, 'signOut.label')
                }}</RectangleButton>
                <RectangleButton v-if="sessionIsAuthenticated" class="mx-2 mt-2 min-w-50 justify-start" variant="guarded" @click="handleSignOutAndRemove">{{
                    t(TEXT, 'signOutAndRemove.label')
                }}</RectangleButton>
                <RectangleButton v-else class="mx-2 mt-2 min-w-50 justify-start" variant="primary" @click="handleSignInRegister">{{
                    t(TEXT, 'signInRegister.label')
                }}</RectangleButton>
            </div>
        </ScrollAreaFit>

        <ConfirmDialog
            :confirm-label="t(TEXT, 'signOut.label')"
            :is-open="signOutConfirmIsOpen"
            :message="t(TEXT, 'signOut.confirm.text')"
            :title="t(TEXT, 'signOut.confirm.title')"
            @cancel="cancelSignOut"
            @confirm="confirmSignOut"
        />
        <ConfirmDialog
            :confirm-label="t(TEXT, 'signOutAndRemove.confirm.label')"
            :is-open="signOutAndRemoveConfirmIsOpen"
            :message="t(TEXT, 'signOutAndRemove.confirm.text')"
            :title="t(TEXT, 'signOutAndRemove.confirm.title')"
            @cancel="cancelSignOutAndRemove"
            @confirm="confirmSignOutAndRemove"
        />
    </dialog>
</template>
