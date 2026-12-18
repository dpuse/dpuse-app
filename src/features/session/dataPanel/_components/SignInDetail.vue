<script setup lang="ts">
// ── Local Framework
import { emailAddress } from '@/state/session';
import { t } from '@/state/locale';
import { TEXT } from './SignInDetail_.json';
</script>

<template>
    <div class="flex flex-col gap-y-5" data-region="SignInDetail">
        <p class="text-sm text-muted">{{ t(TEXT, 'intro.text') }}</p>
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
            <dt class="text-muted">{{ t(TEXT, 'emailAddress.label') }}</dt>
            <dd class="break-all">{{ emailAddress ?? t(TEXT, 'unknown.text') }}</dd>
        </dl>
    </div>
</template>
