<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconCheckboxBlankOutline from '~icons/mdi/checkbox-blank-outline';
import IconCheckboxOutline from '~icons/mdi/checkbox-outline';
import { useExternalImport } from '@/composables/useExternalImport';
import {
  extractSelectableFleets,
  filterCalcManagerBySelectedFleets,
} from '@/lib/shareHelper';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiSwitch } from '@/components/ui';

const { t } = useI18n();
const router = useRouter();
const settingStore = useSettingStore();
const ui = useUiStore();
const externalImport = useExternalImport(router);

const selectedIndices = ref<number[]>([]);

const isOpen = computed({
  get: () => ui.pendingFleetSelectManager !== null,
  set: (val: boolean) => {
    if (!val) {
      ui.pendingFleetSelectManager = null;
    }
  },
});

const selectableFleets = computed(() => {
  const manager = ui.pendingFleetSelectManager;
  if (!manager) return [];
  return extractSelectableFleets(manager);
});

watch(
  () => ui.pendingFleetSelectManager,
  (manager) => {
    if (!manager) {
      selectedIndices.value = [];
      return;
    }
    const entries = extractSelectableFleets(manager);
    selectedIndices.value = entries.length > 0 ? [entries[0].index] : [];
  },
  { immediate: true },
);

const importFleetNameModel = computed({
  get: () => settingStore.setting.importFleetName,
  set: (val: boolean) => {
    void settingStore.patchSetting({ importFleetName: val });
  },
});

const importAllDeckModel = computed({
  get: () => settingStore.setting.importAllDeck,
  set: (val: boolean) => {
    void settingStore.patchSetting({ importAllDeck: val });
  },
});

function toggleFleet(index: number): void {
  if (selectedIndices.value.includes(index)) {
    selectedIndices.value = selectedIndices.value.filter((v) => v !== index);
  } else {
    selectedIndices.value = [...selectedIndices.value, index].sort((a, b) => a - b);
  }
}

async function handleImport(): Promise<void> {
  const manager = ui.pendingFleetSelectManager;
  if (!manager || selectedIndices.value.length === 0) return;

  filterCalcManagerBySelectedFleets(manager, selectedIndices.value);
  ui.pendingFleetSelectManager = null;
  await externalImport.expandCalcManager(manager);
  ui.notify(t('Home.デッキビルダー形式編成データを読み込みました。'), 'success');
}
</script>

<template>
  <UiDialog
    v-model:open="isOpen"
    :title="t('Home.艦隊選択')"
    class="w-[min(94vw,46rem)]"
  >
    <div class="flex flex-col gap-3">
      <p class="text-xs leading-relaxed text-text-secondary">
        {{ t('Home.取り込む艦隊を選択し、取り込みボタンを押してください。') }}
      </p>

      <div class="flex flex-col gap-2">
        <button
          v-for="(row, i) in selectableFleets"
          :key="`select-fleet-${row.index}`"
          type="button"
          :class="[
            'flex w-full cursor-pointer flex-col gap-1.5 rounded-lg border-2 p-2 text-left transition-all',
            selectedIndices.includes(row.index)
              ? 'border-accent bg-accent-soft/30 opacity-100'
              : 'border-border-subtle bg-elevated/40 opacity-70 hover:border-border-strong hover:opacity-100',
          ]"
          @click="toggleFleet(row.index)"
        >
          <div class="flex items-center gap-2">
            <IconCheckboxOutline
              v-if="selectedIndices.includes(row.index)"
              class="h-4 w-4 shrink-0 text-accent"
            />
            <IconCheckboxBlankOutline
              v-else
              class="h-4 w-4 shrink-0 text-text-muted"
            />
            <span class="truncate text-xs font-medium text-text-primary">
              {{ row.name || t('Fleet.第x艦隊', { number: i + 1 }) }}
            </span>
            <span class="ml-auto shrink-0 text-[11px] text-text-secondary">
              {{ t('Common.支援') }}
              {{ row.supportTypeNames.map((v) => t(`Result.${v}`)).join(' / ') }}
            </span>
          </div>

          <div class="flex flex-wrap gap-1">
            <template v-for="(ship, j) in row.fleet.ships" :key="`ship-${row.index}-${j}`">
              <img
                v-if="ship.data.id > 0"
                :src="`./img/ship/banner/${ship.data.id}.png`"
                :alt="ship.data.name"
                class="h-[25px] w-[100px] rounded-xs object-cover"
                loading="lazy"
              />
            </template>
          </div>
        </button>
      </div>

      <div class="flex flex-col gap-2 border-t border-border-subtle pt-3">
        <UiSwitch v-model="importFleetNameModel" :label="t('Home.艦隊名も取り込む')" />
        <UiSwitch v-model="importAllDeckModel" :label="t('Home.常に全艦隊取り込む')" />
        <p class="text-[11px] text-text-muted">
          {{ t('Home.チェックすると、次回以降、常に全ての艦隊を取り込むようになります。') }}
          {{ t('Home.この設定は、設定からいつでも変更できます。') }}
        </p>
      </div>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" @click="isOpen = false">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton
        variant="primary"
        size="sm"
        :disabled="selectedIndices.length === 0"
        @click="handleImport"
      >
        {{ t('Common.取込') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
