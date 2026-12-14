<script setup lang="ts">
// ── External Dependencies & Registrations
import { onMounted, ref, useTemplateRef } from 'vue';

// ── DPUse Framework
import { AppError, findNodeErrorId } from '@dpuse/dpuse-shared';

// ── Local Framework
import { isValidNodeName } from './_fileActions';
import { raiseAppFailure } from '@/state/errors';
import { t } from '@/state/locale';
import { TEXT } from './RenameNodeDialog_.json';

// ── Static Components
import Dialog from '@/components/ui/dialog/Dialog.vue';
import RectangleButton from '@/components/ui/action/RectangleButton.vue';
import TextInput from '@/components/ui/text/TextInput.vue';

// ── Options, Props, Slots & Emits ────────────────────────────────────────────────────────────────────────────────────

// Renames a file or folder in its folder. The rename goes through 'rename', so the dialog does not know which connection
// it changes. Mounted only while open.
const { currentName, isFolder, rename } = defineProps<{
    currentName: string; // A file's name with its extension, as the user sees it in the folder.
    isFolder: boolean;
    rename: (name: string) => Promise<void>;
}>();
const emit = defineEmits<{ close: []; rename: [] }>();

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const formElement = useTemplateRef<HTMLFormElement>('form');
const name = ref(currentName);
const nameError = ref<string>();
const renameIsRunning = ref(false);

// ── Side Effects ─────────────────────────────────────────────────────────────────────────────────────────────────────

// The name takes focus with the part before a file's extension selected, so typing replaces the name and keeps the
// extension, as a file manager does.
onMounted(() => {
    const input = formElement.value?.querySelector('input');
    if (input == null) return;
    const extensionIndex = isFolder ? -1 : currentName.lastIndexOf('.');
    input.focus();
    input.setSelectionRange(0, extensionIndex > 0 ? extensionIndex : currentName.length);
});

// ── Event Handlers ───────────────────────────────────────────────────────────────────────────────────────────────────

async function handleRename(): Promise<void> {
    const newName = name.value.trim();
    if (newName === currentName) {
        emit('close');
        return;
    }
    if (!isValidNodeName(newName)) {
        nameError.value = t(TEXT, 'name.invalid.error');
        return;
    }

    renameIsRunning.value = true;
    try {
        await rename(newName);
        emit('rename');
    } catch (error) {
        if (findNodeErrorId(error) === 'nameTaken') {
            nameError.value = t(TEXT, 'name.taken.error', { name: newName });
            return;
        }
        raiseAppFailure(new AppError('Failed to rename.', 'dpuse-app.RenameNodeDialog.handleRename', { data: { typeId: 'handled' }, cause: error }));
    } finally {
        renameIsRunning.value = false;
    }
}

function handleClose(): void {
    emit('close');
}
</script>

<template>
    <Dialog is-centred is-open max-width="28rem" sizing="reserved" :title="t(TEXT, isFolder ? 'folder.title' : 'file.title')" @close="handleClose">
        <form ref="form" class="flex flex-col" @submit.prevent="handleRename">
            <TextInput v-model="name" class="p-4" :errors="nameError == null ? [] : [nameError]" :label="t(TEXT, 'name.label')" />

            <!-- Actions ─ The dialog edits a name, so it has its own button to keep it. The ✕ and Cancel leave it as it was. -->
            <div class="flex flex-none justify-end gap-x-2 border-t border-separator p-4">
                <RectangleButton variant="outline" @click="handleClose">{{ t(TEXT, 'cancel.label') }}</RectangleButton>
                <RectangleButton :disabled="renameIsRunning" type="submit" variant="primary">{{ t(TEXT, 'rename.label') }}</RectangleButton>
            </div>
        </form>
    </Dialog>
</template>
