// A screen can hand a question to the Assistant, as a help guide does. The question waits here until the chat takes
// it, because the chat may not be loaded yet. A screen in a dialog has to close to show the Assistant, so the way back
// is kept here too, for the Assistant's link back.

// ── External Dependencies & Registrations
import type { Router } from 'vue-router';
import { type ShallowRef, shallowRef } from 'vue';

// ── Local Framework
import { replaceRouteQuery } from '@/router';
import { type AppPaneId, assistantPaneIsOpen, currentAppPaneId, setPaneOpenState } from '@/state/appPanes';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface AssistantReturn {
    assistantPaneWasOpen: boolean;
    dialogId: string;
    label: string; // The screen's name as it was when the question was asked. The screen has closed, so it cannot be translated again.
    paneId: AppPaneId; // The pane in front before the Assistant was shown.
    selectionId: string | undefined; // What the dialog showed, kept by the dialog itself as it closes.
}

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const assistantReturn: ShallowRef<AssistantReturn | undefined> = shallowRef();
export const pendingAssistantQuestion: ShallowRef<string | undefined> = shallowRef();
export const restoredSelectionId: ShallowRef<string | undefined> = shallowRef(); // Set while a dialog opens on a chosen item, from the Assistant's link back or the notice that an issue is fixed, and taken by the dialog as it opens.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Shows the Assistant with the question in its input, not sent, so the user can change it first. An open dialog covers
// the Assistant, so it is closed and remembered for the link back.
export function askAssistant(router: Router, questionText: string, screenLabel: string): void {
    const dialogId = router.currentRoute.value.query.dlg;
    assistantReturn.value =
        typeof dialogId === 'string'
            ? { assistantPaneWasOpen: assistantPaneIsOpen.value, dialogId, label: screenLabel, paneId: currentAppPaneId.value, selectionId: undefined }
            : undefined;
    pendingAssistantQuestion.value = questionText;
    setPaneOpenState('assistant', true);
    if (typeof dialogId === 'string') void replaceRouteQuery(router, { dlg: undefined });
}

// Called by a dialog as it closes, with what it showed, so the link back reopens it there. Only the first call after a
// question counts, because a dialog opened later is not the one the question came from.
export function keepAssistantReturnSelection(selectionId: string): void {
    if (assistantReturn.value?.selectionId !== undefined) return;
    if (assistantReturn.value) assistantReturn.value = { ...assistantReturn.value, selectionId };
}

// Reopens the dialog the question came from and puts the panes back as they were.
export function returnFromAssistant(router: Router): void {
    const { assistantPaneWasOpen, dialogId, paneId, selectionId } = assistantReturn.value ?? {};
    assistantReturn.value = undefined;
    if (dialogId === undefined) return;

    restoredSelectionId.value = selectionId;
    if (assistantPaneWasOpen === false) setPaneOpenState('assistant', false);
    if (paneId !== undefined) currentAppPaneId.value = paneId;
    void replaceRouteQuery(router, { dlg: dialogId });
}

// Hands the selection to the dialog opening on it, once.
export function takeRestoredSelectionId(): string | undefined {
    const selectionId = restoredSelectionId.value;
    restoredSelectionId.value = undefined;
    return selectionId;
}

export function clearAssistantReturn(): void {
    assistantReturn.value = undefined;
}
