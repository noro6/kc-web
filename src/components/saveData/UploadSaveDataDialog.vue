<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import LZString from 'lz-string';
import Const, { DIFFICULTY_LEVEL } from '@/classes/const';
import type CalcManager from '@/classes/calcManager';
import PresetShare from '@/classes/saveData/presetShare';
import {
  serializeCalcManagerToString,
  type DeckRecord,
} from '@/classes/saveData/saveDataRecord';
import { buildWorldAreaGroups, isEventArea } from '@/composables/worldPickerLogic';
import {
  presetDifficultyToApiLevel,
  validatePresetUploadForm,
} from '@/lib/shareHelper';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiInput, UiSelect } from '@/components/ui';

interface Props {
  open: boolean;
  deck: DeckRecord;
  calcManager: CalcManager;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const editedName = ref('');
const editedRemarks = ref('');
const area = ref(11);
const level = ref<number>(DIFFICULTY_LEVEL.HARD);
const uploadUserName = ref('');
const submitted = ref(false);
const confirmOpen = ref(false);
const uploading = ref(false);

const areaGroups = computed(() =>
  buildWorldAreaGroups(masterStore.worlds, masterStore.maps),
);

const areaModel = computed({
  get: () => String(area.value),
  set: (val: string) => {
    const parsed = Number(val);
    if (Number.isFinite(parsed) && parsed > 0) {
      area.value = parsed;
    }
  },
});

const levelOptions = computed(() =>
  Const.DIFFICULTY_LEVELS.map((item) => ({
    value: String(item.value),
    label: locale.value !== 'ja' ? t(`Difficulty.${item.text}`) : item.text,
  })),
);

const levelModel = computed({
  get: () => String(level.value),
  set: (val: string) => {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) {
      level.value = parsed;
    }
  },
});

const isEvent = computed(() => isEventArea(area.value));

const validation = computed(() =>
  validatePresetUploadForm({
    name: editedName.value.trim(),
    memo: editedRemarks.value.trim(),
    user: uploadUserName.value.trim(),
  }),
);

const nameLength = computed(() => Array.from(editedName.value.trim()).length);
const userLength = computed(() => Array.from(uploadUserName.value.trim()).length);

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) {
      confirmOpen.value = false;
      return;
    }
    editedName.value = props.deck.name.trim();
    editedRemarks.value = props.deck.remarks ? props.deck.remarks.trim() : '';
    uploadUserName.value = settingStore.setting.userName ?? '';
    submitted.value = false;
    uploading.value = false;

    const fleets = props.calcManager.battleInfo.fleets;
    const lastArea = fleets.length > 0 ? fleets[fleets.length - 1].area : 0;
    area.value = lastArea > 0 ? lastArea : 11;
    level.value = DIFFICULTY_LEVEL.HARD;
  },
  { immediate: true },
);

function handleValidateAndConfirm(): void {
  submitted.value = true;
  if (!validation.value.valid) return;
  confirmOpen.value = true;
}

async function handleUpload(): Promise<void> {
  if (uploading.value) return;
  uploading.value = true;

  try {
    const serialized = serializeCalcManagerToString(props.calcManager);
    const trimmedName = editedName.value.trim();
    const trimmedMemo = editedRemarks.value.trim();
    const trimmedUser = uploadUserName.value.trim();

    const result = await PresetShare.create({
      name: trimmedName,
      data: LZString.compressToBase64(serialized),
      memo: trimmedMemo,
      map: area.value,
      level: presetDifficultyToApiLevel(area.value, level.value),
      user: trimmedUser,
      ver: 2,
    });

    if (result.ok) {
      ui.notify(t('Home.アップロードが完了しました。'), 'success');
      if (trimmedUser) {
        await settingStore.patchSetting({ userName: trimmedUser });
      }
      confirmOpen.value = false;
      emit('update:open', false);
      return;
    }

    if (result.status === 413) {
      ui.notify(t('Home.補足情報が長すぎるため共有できません。'), 'error');
    } else if (result.status === 429) {
      ui.notify(t('Home.しばらく待ってから再度お試しください。'), 'warning');
    } else {
      ui.notify(t('Home.アップロードに失敗しました。'), 'error');
    }
  } catch (error) {
    console.error(error);
    ui.notify(t('Home.アップロードに失敗しました。'), 'error');
  } finally {
    uploading.value = false;
    confirmOpen.value = false;
  }
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.編成アップロード')"
    class="w-[min(94vw,46rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <p class="text-xs leading-relaxed text-text-secondary">
        {{ t('SaveData.『トップページ > みんなの編成』ページにて公開される編成をアップロードできます。') }}
      </p>

      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs text-text-secondary">
          <label for="upload-preset-name">{{ t('SaveData.編成データ名') }}</label>
          <span class="text-[11px] text-text-muted tabular-nums">{{ nameLength }} / {{ PresetShare.MAX_NAME_LENGTH }}</span>
        </div>
        <UiInput id="upload-preset-name" v-model="editedName" />
        <p v-if="submitted && validation.nameErrorKey" class="text-[11px] text-status-danger">
          {{ t(validation.nameErrorKey) }}
        </p>
      </div>

      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs text-text-secondary">
          <label for="upload-preset-memo">{{ t('SaveData.補足情報') }}</label>
          <span class="text-[11px] text-text-muted tabular-nums">
            {{ editedRemarks.trim().length }} / {{ PresetShare.MAX_MEMO_LENGTH }}
          </span>
        </div>
        <textarea
          id="upload-preset-memo"
          v-model="editedRemarks"
          rows="7"
          class="min-h-32 w-full resize-y rounded-md border border-border-subtle bg-elevated px-2.5 py-2 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
        ></textarea>
        <p v-if="submitted && validation.memoErrorKey" class="text-[11px] text-status-danger">
          {{ t(validation.memoErrorKey) }}
        </p>
      </div>

      <div class="flex flex-wrap items-end gap-2">
        <div class="flex min-w-52 flex-1 flex-col gap-1">
          <label class="text-xs text-text-secondary">{{ t('Enemies.海域') }}</label>
          <UiSelect
            v-model="areaModel"
            :groups="areaGroups"
            :aria-label="t('Enemies.海域')"
            content-class="max-h-72"
          />
        </div>
        <div v-if="isEvent" class="flex w-32 flex-col gap-1">
          <label class="text-xs text-text-secondary">{{ t('Difficulty.難易度') }}</label>
          <UiSelect
            v-model="levelModel"
            :options="levelOptions"
            :aria-label="t('Difficulty.難易度')"
          />
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <div class="flex items-center justify-between text-xs text-text-secondary">
          <label for="upload-preset-user">{{ t('SaveData.投稿者') }}</label>
          <span class="text-[11px] text-text-muted tabular-nums">{{ userLength }} / {{ PresetShare.MAX_USER_LENGTH }}</span>
        </div>
        <UiInput id="upload-preset-user" v-model="uploadUserName" />
        <p v-if="submitted && validation.userErrorKey" class="text-[11px] text-status-danger">
          {{ t(validation.userErrorKey) }}
        </p>
      </div>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="handleValidateAndConfirm">
        {{ t('Common.編成アップロード') }}
      </UiButton>
    </template>
  </UiDialog>

  <UiDialog
    v-model:open="confirmOpen"
    :title="t('Common.確認')"
    class="w-[min(92vw,36rem)]"
  >
    <div class="flex flex-col gap-3 text-xs leading-relaxed text-text-secondary">
      <p class="font-medium text-text-primary">
        {{ t('SaveData.編成のアップロードを行います。よろしいですか？') }}
      </p>
      <div class="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-elevated/60 p-3 text-[11px]">
        <p>{{ t('SaveData.海域、難易度の指定が正しいか、アップロード前に今一度確認してください。') }}</p>
        <p>{{ t('SaveData.原則、アップロードした編成をあとから編集・削除することはできません。') }}</p>
        <p>{{ t('SaveData.どうしても削除したい場合、編成名や投稿者、出撃海域、更新日時や編成の特徴など、削除対象が特定できる情報を添えてご連絡ください。') }}</p>
      </div>
    </div>
    <template #footer>
      <UiButton variant="ghost" size="sm" :disabled="uploading" @click="confirmOpen = false">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton variant="primary" size="sm" :disabled="uploading" @click="handleUpload">
        {{ t('Common.OK') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
