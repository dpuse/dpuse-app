<script setup lang="ts">
// ── External Dependencies & Registrations
import { UploadIcon } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue';
import { useConfirmDialog, useDropZone, useFileDialog } from '@vueuse/core';

// ── DPUse Framework
import { AppError, findNodeErrorId } from '@dpuse/dpuse-shared';

// ── Local Framework
import { isValidNodeName } from './_fileActions';
import { raiseAppFailure } from '@/state/errors';
import { TEXT } from './AddFilesDialog_.json';
import { formatLocaleId, t } from '@/state/locale';

// ── Static Components
import ConfirmDialog from '@/components/ui/dialog/ConfirmDialog.vue';
import Dialog from '@/components/ui/dialog/Dialog.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import TextInput from '@/components/ui/text/TextInput.vue';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Upload {
    file: File;
    id: string; // Also names the file's write, so closing the dialog stops that write alone.
    stateId: UploadStateId;
    writtenByteCount: number;
}

type UploadStateId = 'added' | 'failed' | 'skipped' | 'stopped' | 'waiting' | 'writing';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Adds the files the user chooses or drops to the folder the list shows, one at a time, and makes new folders there.
// The writes go through the props, so the dialog does not know which connection it writes to. Mounted only while open.
const { abortWrite, canCreateFolder, createFolder, folderLabel, writeFile } = defineProps<{
    abortWrite: (requestId: string) => Promise<void>;
    canCreateFolder: boolean;
    createFolder: (name: string) => Promise<void>;
    folderLabel: string; // The folder the files go into, as the trail names it.
    writeFile: (file: File, canReplace: boolean, requestId: string, onProgress: (byteCount: number) => void) => Promise<void>;
}>();
const emit = defineEmits<{ change: []; close: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const dropZoneElement = useTemplateRef<HTMLDivElement>('dropZone');
const folderFormElement = useTemplateRef<HTMLFormElement>('folderForm');

// ── Uploads ─ Written one at a time, in the order they were added, so the files arrive in a predictable order and one
// large file does not slow the others down.
const uploads = ref<Upload[]>([]);
const uploadsAreRunning = ref(false);
const dialogIsClosed = ref(false); // Stops the uploads still waiting once the dialog has gone.

// ── Replace ─ A file with the same name is only replaced once the user says so.
const replacingFileName = ref('');
const { cancel: cancelReplace, confirm: confirmReplace, isRevealed: replaceConfirmIsOpen, reveal: revealReplaceConfirm } = useConfirmDialog();

// ── New Folder
const folderFormIsOpen = ref(false);
const folderName = ref('');
const folderNameError = ref<string>();
const folderIsBeingCreated = ref(false);

// ── Composables ──────────────────────────────────────────────────────────────────────────────────────────────────────

const { isOverDropZone } = useDropZone(dropZoneElement, { onDrop: handleDropFiles });
const { onChange: onChooseFiles, open: openFileChooser } = useFileDialog({ multiple: true, reset: true });
onChooseFiles((fileList) => {
    addUploads([...(fileList ?? [])]);
});

// ── Derived State ────────────────────────────────────────────────────────────────────────────────────────────────────

const percentFormat = computed(() => new Intl.NumberFormat(formatLocaleId.value, { maximumFractionDigits: 0, style: 'percent' }));

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// Closing the dialog stops the file being written, which the connector then leaves as it was.
onBeforeUnmount(() => {
    dialogIsClosed.value = true;
    if (replaceConfirmIsOpen.value) cancelReplace();
    const writingUpload = uploads.value.find((upload) => upload.stateId === 'writing');
    if (writingUpload == null) return;
    void abortWrite(writingUpload.id).catch((error: unknown) => {
        raiseAppFailure(new AppError('Failed to stop adding the file.', 'dpuse-app.AddFilesDialog', { data: { typeId: 'handled' }, cause: error }));
    });
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

function handleChooseFiles(): void {
    openFileChooser();
}

function handleDropFiles(files: File[] | null): void {
    addUploads(files ?? []);
}

// The name field takes focus, because the user opened the form to type in it.
async function handleOpenFolderForm(): Promise<void> {
    folderName.value = '';
    folderNameError.value = undefined;
    folderFormIsOpen.value = true;
    await nextTick();
    folderFormElement.value?.querySelector('input')?.focus();
}

function handleCloseFolderForm(): void {
    folderFormIsOpen.value = false;
}

async function handleCreateFolder(): Promise<void> {
    const name = folderName.value.trim();
    if (!isValidNodeName(name)) {
        folderNameError.value = t(TEXT, 'name.invalid.error');
        return;
    }

    folderIsBeingCreated.value = true;
    try {
        await createFolder(name);
        folderFormIsOpen.value = false;
        emit('change');
    } catch (error) {
        if (findNodeErrorId(error) === 'nameTaken') {
            folderNameError.value = t(TEXT, 'name.taken.error', { name });
            return;
        }
        raiseAppFailure(new AppError('Failed to create the folder.', 'dpuse-app.AddFilesDialog.handleCreateFolder', { data: { typeId: 'handled' }, cause: error }));
    } finally {
        folderIsBeingCreated.value = false;
    }
}

function handleClose(): void {
    emit('close');
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function addUploads(files: File[]): void {
    if (files.length === 0) return;
    uploads.value = [...uploads.value, ...files.map((file) => ({ file, id: crypto.randomUUID(), stateId: 'waiting' as const, writtenByteCount: 0 }))];
    void runUploads();
}

async function runUploads(): Promise<void> {
    if (uploadsAreRunning.value) return; // The running loop picks up the new uploads.
    uploadsAreRunning.value = true;
    try {
        for (let upload = findWaitingUpload(); upload != null && !dialogIsClosed.value; upload = findWaitingUpload()) await runUpload(upload, false);
    } finally {
        uploadsAreRunning.value = false;
    }
}

async function runUpload(upload: Upload, canReplace: boolean): Promise<void> {
    upload.stateId = 'writing';
    upload.writtenByteCount = 0;
    try {
        await writeFile(upload.file, canReplace, upload.id, (byteCount) => {
            upload.writtenByteCount = byteCount;
        });
        upload.stateId = 'added';
        emit('change');
    } catch (error) {
        if (dialogIsClosed.value) {
            upload.stateId = 'stopped';
        } else if (!canReplace && findNodeErrorId(error) === 'nameTaken') {
            await askToReplace(upload);
        } else {
            upload.stateId = 'failed';
            raiseAppFailure(new AppError('Failed to add the file.', 'dpuse-app.AddFilesDialog.runUpload', { data: { typeId: 'handled' }, cause: error }));
        }
    }
}

async function askToReplace(upload: Upload): Promise<void> {
    replacingFileName.value = upload.file.name;
    const { isCanceled } = await revealReplaceConfirm();
    if (isCanceled || dialogIsClosed.value) {
        upload.stateId = 'skipped';
        return;
    }
    await runUpload(upload, true);
}

function findWaitingUpload(): Upload | undefined {
    return uploads.value.find((upload) => upload.stateId === 'waiting');
}

function constructUploadStatus(upload: Upload): string {
    return upload.stateId === 'writing'
        ? t(TEXT, 'upload.writing.text', { percent: percentFormat.value.format(constructUploadShare(upload)) })
        : t(TEXT, `upload.${upload.stateId}.text`);
}

// An empty file is whole as soon as its write starts.
function constructUploadShare(upload: Upload): number {
    return upload.file.size === 0 ? 1 : Math.min(upload.writtenByteCount / upload.file.size, 1);
}
</script>

<template>
    <Dialog is-centred is-open max-width="32rem" sizing="full" :title="t(TEXT, 'add.title')" @close="handleClose">
        <div class="flex min-h-0 flex-1 flex-col gap-y-4 overflow-y-auto overscroll-y-none p-4 pb-[calc(1rem+var(--dialog-foot-inset))]">
            <p>{{ t(TEXT, 'destination.text', { folder: folderLabel }) }}</p>

            <!-- Drop Zone ─ The whole area takes dropped files, and its buttons do the same for a keyboard or a touch screen.
                 It takes the selected tint while files are dragged over it, to show they will land here. -->
            <div
                ref="dropZone"
                class="flex flex-col items-center gap-y-3 rounded-lg border-2 border-dashed border-separator px-4 py-8 text-center"
                :class="{ 'state-selected': isOverDropZone }"
                data-region="AddFilesDropZone"
            >
                <UploadIcon aria-hidden="true" class="size-5 text-muted" :stroke-width="1.5" />
                <p class="text-sm text-muted">{{ t(TEXT, 'drop.text') }}</p>
                <div class="flex flex-wrap justify-center gap-2">
                    <RectangleButton variant="primary" @click="handleChooseFiles">{{ t(TEXT, 'choose.label') }}</RectangleButton>
                    <RectangleButton v-if="canCreateFolder" variant="outline" @click="handleOpenFolderForm">{{ t(TEXT, 'newFolder.label') }}</RectangleButton>
                </div>
            </div>

            <!-- New Folder ─ In place under the drop zone, so the files already added stay in view. -->
            <form v-if="folderFormIsOpen" ref="folderForm" class="flex items-end gap-x-2" @submit.prevent="handleCreateFolder">
                <TextInput v-model="folderName" class="flex-1" :errors="folderNameError == null ? [] : [folderNameError]" :label="t(TEXT, 'folderName.label')" />
                <RectangleButton :disabled="folderIsBeingCreated" type="submit" variant="primary">{{ t(TEXT, 'create.label') }}</RectangleButton>
                <RectangleButton variant="outline" @click="handleCloseFolderForm">{{ t(TEXT, 'cancel.label') }}</RectangleButton>
            </form>

            <!-- Uploads ─ Each file's state in words, with a bar while it is written. -->
            <ul v-if="uploads.length > 0" :aria-label="t(TEXT, 'uploads.aria')" class="flex flex-col gap-y-3">
                <li v-for="upload in uploads" :key="upload.id" class="flex flex-col gap-y-1">
                    <div class="flex items-baseline gap-x-3 text-sm">
                        <span class="min-w-0 flex-1 truncate">{{ upload.file.name }}</span>
                        <span class="flex-none text-xs" :class="upload.stateId === 'failed' ? 'text-danger-text' : 'text-muted'" aria-live="polite">{{
                            constructUploadStatus(upload)
                        }}</span>
                    </div>
                    <div
                        v-if="upload.stateId === 'writing'"
                        :aria-label="upload.file.name"
                        aria-valuemax="100"
                        aria-valuemin="0"
                        :aria-valuenow="Math.round(constructUploadShare(upload) * 100)"
                        class="h-1 overflow-hidden rounded-full bg-surface-muted"
                        role="progressbar"
                    >
                        <div class="h-full bg-accent transition-[width]" :style="{ width: `${String(constructUploadShare(upload) * 100)}%` }" />
                    </div>
                </li>
            </ul>
        </div>
    </Dialog>

    <ConfirmDialog
        :cancel-label="t(TEXT, 'skip.label')"
        :confirm-label="t(TEXT, 'replace.label')"
        :is-open="replaceConfirmIsOpen"
        :message="t(TEXT, 'replace.text', { folder: folderLabel, name: replacingFileName })"
        :title="t(TEXT, 'replace.title')"
        @cancel="cancelReplace"
        @confirm="confirmReplace"
    />
</template>
