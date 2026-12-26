<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import FleetInfo from '@/classes/fleet/fleetInfo';
import { UiButton, UiDialog, UiInput } from '@/components/ui';

interface Props {
  open: boolean;
  initialName: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  commit: [name: string];
}>();

const { t } = useI18n();
const draft = ref('');

watch(
  () => props.open,
  (open) => {
    if (open) draft.value = props.initialName;
  },
  { immediate: true },
);

function submit(): void {
  emit('commit', FleetInfo.normalizeFleetName(draft.value));
  emit('update:open', false);
}
function handleEnter(event: KeyboardEvent): void {
  // 日本語入力の変換確定では閉じない
  if (event.isComposing) return;
  event.preventDefault();
  submit();
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦隊名')"
    class="w-[min(92vw,24rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-1.5 text-xs">
      <UiInput
        v-model="draft"
        :maxlength="FleetInfo.FLEET_NAME_MAX_LENGTH"
        :placeholder="t('Fleet.艦隊名')"
        class="h-8 text-xs"
        @keydown.enter="handleEnter"
      />
      <p class="text-[11px] text-text-muted">{{ t('Fleet.空欄にすると「第n艦隊」に戻ります。') }}</p>
    </div>

    <template #footer>
      <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="submit">
        {{ t('Common.OK') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
