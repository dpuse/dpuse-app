<script setup lang="ts">
// ── External Dependencies & Registrations
import { computed, onMounted, onUnmounted, useId, useTemplateRef } from 'vue';
import { ExpandIcon, HardDriveIcon, InfoIcon, PuzzleIcon, ShrinkIcon, UserCogIcon } from '@lucide/vue';
import { useConfirmDialog, useEventListener, useFullscreen } from '@vueuse/core';

// ── DPUse Framework
import { formatNumberAsDuration } from '@dpuse/dpuse-shared';

// ── Local Framework
import { showModalDialog } from '@/utilities/index.ts';
import { signOut } from '@/services/auth';
import { unsavedWorkIsPresent } from '@/state/unsavedWork';
import { useDialogs } from '@/state/dialogs';
import { expiresIn, lifetime, sessionIsAuthenticated, setSessionExpiryTimer } from '@/state/session';
import { formatLocaleId, t } from '@/state/locale';
import { isPWA, viewportIsWide } from '@/state/device';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import AppearanceChooser from './_settings/AppearanceChooser.vue';
import CloseButton from '@/components/ui/action/CloseButton.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import LanguageSelect from './_settings/LanguageSelect.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import RegionSelect from './_settings/RegionSelect.vue';
import ScrollAreaFit from '@/components/ui/scroll/ScrollArea.vue';
import Separator from '@/components/ui/Separator.vue';
import WorkspaceLogo from '@/components/branding/WorkspaceLogo.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'about.label': { en: 'About DPUse', es: 'Acerca de DPUse' },
    'appearance.label': { en: 'Appearance', es: 'Apariencia' },
    'collapse.label': { en: 'Collapse', es: 'Contraer' },
    'expand.label': { en: 'Expand', es: 'Expandir' },
    'fullScreen.label': { en: 'Screen', es: 'Pantalla' },
    'language.label': { en: 'Language', es: 'Idioma' },
    'manageAccount.label': { en: 'Manage your account', es: 'Administrar tu cuenta' },
    'manageData.label': { en: 'Manage your data', es: 'Administrar tus datos' },
    'managePlugins.label': { en: 'Manage your plugins', es: 'Gestionar tus complementos' },
    'region.label': { en: 'Region', es: 'Región' },
    'reload.label': { en: 'Reload', es: 'Recargar' },
    'signInRegister.label': { en: 'Sign in / Register', es: 'Iniciar sesión / Registrarse' },
    'signOut.confirm.text': {
        en: 'Unsaved changes to a data view that uses a connection from your account will be lost.',
        es: 'Se perderán los cambios sin guardar en una vista de datos que use una conexión de tu cuenta.'
    },
    'signOut.confirm.title': { en: 'Sign Out?', es: '¿Desconectar?' },
    'signOut.label': { en: 'Sign out', es: 'Desconectar' },
    'workspace.title': { en: 'Workspace', es: 'Espacio de trabajo' }
};

// A Workspace row has the look of a row in the Workspace dialog's sidebar.
const ROW_CLASSES = 'flex w-full flex-none items-center gap-x-2 rounded-md px-2 py-1 text-left text-sm/6 focus-visible:-outline-offset-2';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const emit = defineEmits<{ continue: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogElement = useTemplateRef<HTMLDialogElement>('dialogReference');
const titleId = useId(); // Names the menu after its title, so a screen reader announces the title as the menu opens.
const isFullScreenSupported = document.fullscreenEnabled; // Stricter than 'useFullscreen', which only checks the API exists: this is also false where the page may not go fullscreen.
const { openDialog } = useDialogs();
const { isFullscreen: screenIsFullscreen, toggle: toggleFullscreen } = useFullscreen();

// ── Sign Out Confirmation ─ Signing out removes the account's connections, so a draft that uses one is discarded.
const { cancel: cancelSignOut, confirm: confirmSignOut, isRevealed: signOutConfirmIsOpen, reveal: revealSignOutConfirm } = useConfirmDialog();

const elapsed = computed(() => {
    return lifetime.value == null || lifetime.value === 0 ? 0 : ((lifetime.value - (expiresIn.value ?? 0)) / lifetime.value) * 100;
});

const formattedExpiresIn = computed(() => formatNumberAsDuration(expiresIn.value, 'second', formatLocaleId.value));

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

// Safari draws a page that fills the screen over a dialog that was already open, which hides the menu and leaves the page
// blocked. Opening the menu again puts it back on top. Focus is put back where it was, with a ring only if it had one,
// because opening moves it.
async function handleToggleWindowExpansion(): Promise<void> {
    const focusedElement = document.activeElement;
    const focusIsVisible = focusedElement?.matches(':focus-visible') ?? false;
    await toggleFullscreen();
    if (!screenIsFullscreen.value || !dialogElement.value) return;
    dialogElement.value.close();
    showModalDialog(dialogElement.value);
    if (focusedElement instanceof HTMLElement) focusedElement.focus({ focusVisible: focusIsVisible });
}
</script>
<template>
    <dialog
        ref="dialogReference"
        :aria-labelledby="titleId"
        class="hidden size-auto flex-col overflow-hidden bg-surface p-0 text-content backdrop:transition-colors backdrop:duration-200 backdrop:ease-[ease] open:flex motion-reduce:backdrop:transition-none starting:open:backdrop:bg-transparent"
        :class="
            viewportIsWide
                ? 'fixed top-auto right-auto bottom-[calc(var(--safe-bottom-offset)+2.5rem+0.5rem)] left-4 m-0 max-h-[calc(100vh-var(--safe-bottom-offset)-2.5rem-0.5rem-1rem)] w-sm max-w-[calc(100vw-2rem)] rounded-md border border-separator shadow-md backdrop:bg-transparent'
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
        <!-- Header ─ 55px high over its line, with a medium-weight title, as every dialog's header is. The Workspace logo
             leads the title, as it does in the dialog the menu's rows open. -->
        <div class="flex h-14 flex-none items-center justify-between border-b border-b-separator bg-card pr-3 pl-4">
            <div class="flex min-w-0 items-center gap-x-2 text-lg font-medium">
                <WorkspaceLogo aria-hidden="true" class="size-5 flex-none" />
                <span :id="titleId" class="min-w-0 truncate">{{ t(TEXT, 'workspace.title') }}</span>
            </div>
            <CloseButton @click="emit('continue')" />
        </div>

        <ScrollAreaFit class="flex-1" :scroll-area-padding-right="0">
            <!-- The rows are inset 8px. Everything else, the lines included, is inset 8px more, so it starts where the
                 rows' icons do, under the title. A line as wide as a row's fill would stick out past the
                 boxes and buttons beside it. A sheet's foot also clears the iPhone's home indicator. -->
            <div class="flex flex-col px-2 pt-2" :class="viewportIsWide ? 'pb-4' : 'pb-[calc(1rem+env(safe-area-inset-bottom))]'">
                <!-- Display ─ The menu stays open after a setting changes, so the user sees its effect and can change
                     another. Only what leads somewhere else closes it. Its labels take the look of the group labels,
                     because in this menu they head groups too. -->
                <div class="flex gap-x-6 px-2">
                    <div class="flex flex-1 flex-col">
                        <div class="flex flex-col">
                            <!-- <div class="border-boundary h-px flex-1 border-t" /> -->
                            <div class="mb-1 group-label">{{ t(TEXT, 'appearance.label') }}</div>
                            <!-- <div class="border-boundary h-px flex-1 border-t" /> -->
                        </div>
                        <AppearanceChooser />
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

                <!-- Language ─ A select, so the menu keeps its height however many languages there are. The label is 8px
                     under the line and 4px above the select. The line has 12px above it, not 8px, because a box's
                     border looks closer to a line than a row's text does. The label shown is hidden from screen readers,
                     because the select has a label of its own. -->
                <Separator class="mx-2 mt-3" />
                <div aria-hidden="true" class="px-2 pt-2 pb-1 group-label">{{ t(TEXT, 'language.label') }}</div>
                <LanguageSelect class="mx-2" label-hidden />

                <!-- Region ─ Spaced as the language is, and with no line between them, because the two are set together. -->
                <div aria-hidden="true" class="px-2 pt-3 pb-1 group-label">{{ t(TEXT, 'region.label') }}</div>
                <RegionSelect class="mx-2" label-hidden />

                <!-- Expiry Timer -->
                <!-- <template v-if="sessionIsAuthenticated">
                    <div class="text-muted text-xs">Expires in {{ formattedExpiresIn }}</div>
                    <div class="mb-1 flex h-1.5 w-full flex-none overflow-hidden rounded-full">
                        <div class="bg-green-500 transition-[width] duration-1000 ease-linear" :style="{ width: `${100 - elapsed}%` }" />
                        <div class="bg-amber-500 transition-[width] duration-1000 ease-linear" :style="{ width: `${elapsed}%` }" />
                    </div>
                </template> -->

                <!-- Workspace ─ A group with no label, because each row says what it manages. Its line has 12px above it,
                     after a box, and 8px under it, before a row. -->
                <Separator class="mx-2 mt-3 mb-2" />

                <!-- Manage Account ─ Disabled while signed out, as it is in the dialog's sidebar, because a guest has no account. -->
                <ActionWrapper
                    class="not-disabled:hover:state-hover-row not-disabled:active:state-press"
                    :class="ROW_CLASSES"
                    :disabled="sessionIsAuthenticated !== true"
                    @click="handleManageAccount"
                >
                    <UserCogIcon aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'manageAccount.label') }}
                </ActionWrapper>

                <!-- Manage Data ─ Shown signed out too, because use without an account keeps data in this browser as well. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleManageData">
                    <HardDriveIcon aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'manageData.label') }}
                </ActionWrapper>

                <!-- Manage Plugins ─ Shown signed out too, because plugins need no account. Its icon is the one the dialog's
                     sidebar shows, so the two read as the same thing. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleManagePlugins">
                    <PuzzleIcon aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
                    {{ t(TEXT, 'managePlugins.label') }}
                </ActionWrapper>

                <!-- About ─ Shown signed out too. Last, because it is read, not managed. -->
                <ActionWrapper class="hover:state-hover-row active:state-press" :class="ROW_CLASSES" @click="handleOpenAbout">
                    <InfoIcon aria-hidden="true" class="size-4.5 flex-none text-muted" :stroke-width="1.6" />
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
    </dialog>
</template>
