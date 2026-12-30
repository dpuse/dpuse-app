<script setup lang="ts">
// ── External Dependencies & Registrations
import auFlagURL from 'flag-icons/flags/4x3/au.svg';
import caFlagURL from 'flag-icons/flags/4x3/ca.svg';
import esFlagURL from 'flag-icons/flags/4x3/es.svg';
import gbFlagURL from 'flag-icons/flags/4x3/gb.svg';
import inFlagURL from 'flag-icons/flags/4x3/in.svg';
import usFlagURL from 'flag-icons/flags/4x3/us.svg';
import { type Component, computed, onMounted, onUnmounted, useId, useTemplateRef } from 'vue';
import { ExpandIcon, HardDriveIcon, InfoIcon, MonitorIcon, MoonIcon, PuzzleIcon, ShrinkIcon, SunIcon, UserCogIcon } from '@lucide/vue';
import { useConfirmDialog, useEventListener, useFullscreen } from '@vueuse/core';

// ── DPUse Framework
import { formatNumberAsDuration, SUPPORTED_LANGUAGES } from '@dpuse/dpuse-shared';

// ── Local Framework
import { appearance } from '@/state/appearance';
import type { SelectOption } from '@/components/ui/SelectInput.vue';
import { showModalDialog } from '@/utilities/index.ts';
import { signOut } from '@/services/auth';
import { unsavedWorkIsPresent } from '@/state/unsavedWork';
import { useDialogs } from '@/state/dialogs';
import { AUTOMATIC_ID, automaticLocaleId, automaticRegionId, formatLocaleId, localeId } from '@/state/locale';
import { constructRegionOptions, getRegionLabel } from '@/state/regions';
import { expiresIn, lifetime, sessionIsAuthenticated, setSessionExpiryTimer } from '@/state/session';
import { isPWA, viewportIsWide } from '@/state/device';
import { n, selectedLanguageId, selectedRegionId, t } from '@/state/locale';

// ── Static Components
import ActionWrapper from '@/components/ui/action/ActionWrapper.vue';
import CloseButton from '@/components/ui/action/CloseButton.vue';
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import ScrollAreaFit from '@/components/ui/scroll/ScrollArea.vue';
import SelectInput from '@/components/ui/SelectInput.vue';
import Separator from '@/components/ui/Separator.vue';
import WorkspaceLogo from '@/components/branding/WorkspaceLogo.vue';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TEXT = {
    'about.label': { en: 'About DPUse', es: 'Acerca de DPUse' },
    'appearance.label': { en: 'Appearance', es: 'Apariencia' },
    'collapse.label': { en: 'Collapse', es: 'Contraer' },
    'dark.label': { en: 'Dark', es: 'Oscura' },
    'expand.label': { en: 'Expand', es: 'Expandir' },
    'fullScreen.label': { en: 'Screen', es: 'Pantalla' },
    'language.automatic.label': { en: 'Automatic: {language}', es: 'Automático: {language}' },
    'language.label': { en: 'Language', es: 'Idioma' },
    'light.label': { en: 'Light', es: 'Clara' },
    'manageAccount.label': { en: 'Manage your account', es: 'Administrar tu cuenta' },
    'manageData.label': { en: 'Manage your data', es: 'Administrar tus datos' },
    'managePlugins.label': { en: 'Manage your plugins', es: 'Gestionar tus complementos' },
    'region.automatic.label': { en: 'Automatic: {region}', es: 'Automática: {region}' },
    'region.automatic.unknown.label': { en: 'Automatic', es: 'Automática' },
    'region.label': { en: 'Region', es: 'Región' },
    'reload.label': { en: 'Reload', es: 'Recargar' },
    'signInRegister.label': { en: 'Sign in / Register', es: 'Iniciar sesión / Registrarse' },
    'signOut.confirm.text': {
        en: 'Unsaved changes to a data view that uses a connection from your account will be lost.',
        es: 'Se perderán los cambios sin guardar en una vista de datos que use una conexión de tu cuenta.'
    },
    'signOut.confirm.title': { en: 'Sign Out?', es: '¿Desconectar?' },
    'signOut.label': { en: 'Sign out', es: 'Desconectar' },
    'system.label': { en: 'System', es: 'Sistema' },
    'workspace.title': { en: 'Workspace', es: 'Espacio de trabajo' }
};

// The appearance choices, in the order the chooser shows them.
const APPEARANCE_OPTIONS: { icon: Component; id: 'auto' | 'dark' | 'light'; textKey: keyof typeof TEXT }[] = [
    { icon: MonitorIcon, id: 'auto', textKey: 'system.label' },
    { icon: SunIcon, id: 'light', textKey: 'light.label' },
    { icon: MoonIcon, id: 'dark', textKey: 'dark.label' }
];

// Each flag is imported by name, so the build ships only these from 'flag-icons' and not all of its flags.
const FLAG_URLS: Record<(typeof SUPPORTED_LANGUAGES)[number]['flag'], string> = { au: auFlagURL, ca: caFlagURL, es: esFlagURL, gb: gbFlagURL, in: inFlagURL, us: usFlagURL };
const LANGUAGE_FLAG_URLS: Record<string, string> = Object.fromEntries(SUPPORTED_LANGUAGES.map((language) => [language.id, FLAG_URLS[language.flag]]));

// What the region's example shows. The day is over 12, the time is in the evening and the number is over a million, so
// that every difference between regions shows: the order of the date, the 24 hour clock and how digits are grouped.
const EXAMPLE_DATE = new Date(2026, 11, 31, 18, 56);
const EXAMPLE_NUMBER = 1_234_567.89;

// A Workspace row has the look of a row in the Workspace dialog's sidebar.
const ROW_CLASSES = 'flex w-full flex-none items-center gap-x-2 rounded-md px-2 py-1 text-left text-sm/6 focus-visible:-outline-offset-2';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

const emit = defineEmits<{ continue: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dialogElement = useTemplateRef<HTMLDialogElement>('dialogReference');
const titleId = useId(); // Names the menu after its title, so a screen reader announces the title as the menu opens.
const isFullScreenSupported = document.fullscreenEnabled; // Stricter than 'useFullscreen', which only checks the API exists: this is also false where the page may not go fullscreen.
const { openDialog } = useDialogs();
const { store: currentAppearance } = appearance;
const { isFullscreen: screenIsFullscreen, toggle: toggleFullscreen } = useFullscreen();

// ── Language & Region ─ The automatic option names what it stands for, so the user need not guess.
const languageOptions = computed<SelectOption[]>(() => {
    const language = SUPPORTED_LANGUAGES.find(({ id }) => id === automaticLocaleId)?.label ?? automaticLocaleId;
    return [{ hasSeparatorAfter: true, id: AUTOMATIC_ID, label: t(TEXT, 'language.automatic.label', { language }) }, ...SUPPORTED_LANGUAGES];
});
const regionOptions = computed<SelectOption[]>(() => {
    const label =
        automaticRegionId.value == null
            ? t(TEXT, 'region.automatic.unknown.label')
            : t(TEXT, 'region.automatic.label', { region: getRegionLabel(automaticRegionId.value, localeId.value) });
    return [{ hasSeparatorAfter: true, id: AUTOMATIC_ID, label }, ...constructRegionOptions(localeId.value)];
});

// ── Region Example ─ The chosen region's date, time and number, because a region's name does not say how it writes them.
const regionExample = computed(() => {
    const date = new Intl.DateTimeFormat(formatLocaleId.value, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(EXAMPLE_DATE);
    const time = new Intl.DateTimeFormat(formatLocaleId.value, { timeStyle: 'short' }).format(EXAMPLE_DATE);
    return [date, time, n(EXAMPLE_NUMBER)].join(' · ');
});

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

// The menu stays open after a setting changes, so the user sees its effect and can change another. Only what leads
// somewhere else closes it.
function handleSetAppearance(mode: 'dark' | 'light' | 'auto'): void {
    appearance.value = mode;
}

function handleSetLanguage(id: string): void {
    selectedLanguageId.value = id;
}

function handleSetRegion(id: string): void {
    selectedRegionId.value = id;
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
                             colours, as the selected view in a toolbar does. Each is a toggle button, not a radio button, so
                             arrow keys do not change the whole app's look on the way to a choice. -->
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

                <!-- Language ─ A select, so the menu keeps its height however many languages there are. The label is 8px
                     under the line and 4px above the select. The line has 12px above it, not 8px, because a box's
                     border looks closer to a line than a row's text does. The label shown is hidden from screen readers,
                     because the select has a label of its own. Each flag has no text, because the name is beside it. -->
                <Separator class="mx-2 mt-3" />
                <div aria-hidden="true" class="px-2 pt-2 pb-1 group-label">{{ t(TEXT, 'language.label') }}</div>
                <SelectInput
                    class="mx-2"
                    :label="t(TEXT, 'language.label')"
                    label-hidden
                    :model-value="selectedLanguageId"
                    :options="languageOptions"
                    @update:model-value="handleSetLanguage"
                >
                    <!-- See https://github.com/lipis/flag-icons. -->
                    <template #icon><img alt="" class="h-4 w-5.5 object-fill ring-1 ring-black/10 dark:ring-white/10" :src="LANGUAGE_FLAG_URLS[localeId]" /></template>
                    <template #option-icon="{ option }">
                        <img
                            alt=""
                            class="mt-[calc((1lh-1rem)/2)] h-4 w-5.5 flex-none object-fill ring-1 ring-black/10 dark:ring-white/10"
                            :src="LANGUAGE_FLAG_URLS[option.id] ?? LANGUAGE_FLAG_URLS[automaticLocaleId]"
                        />
                    </template>
                </SelectInput>

                <!-- Region ─ Spaced as the language is, and with no line between them, because the two are set together. -->
                <div aria-hidden="true" class="px-2 pt-3 pb-1 group-label">{{ t(TEXT, 'region.label') }}</div>
                <SelectInput
                    class="mx-2"
                    :description="regionExample"
                    :label="t(TEXT, 'region.label')"
                    label-hidden
                    :model-value="selectedRegionId"
                    :options="regionOptions"
                    @update:model-value="handleSetRegion"
                />

                <!-- Region Example ─ Hidden from screen readers, because the select reads it out as its description. -->
                <div aria-hidden="true" class="px-[calc(--spacing(4.5)+1px)] pt-1 text-xs text-muted" data-region="RegionExample">{{ regionExample }}</div>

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
