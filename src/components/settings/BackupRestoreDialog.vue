<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Convert from '@/classes/convert';
import type Quest from '@/classes/quest';
import {
  applyManualBackupMetaToItems,
  applyManualBackupMetaToShips,
  type ParsedBackupData,
} from '@/classes/saveData/backupHelper';
import type OutputHistory from '@/classes/saveData/outputHistory';
import SaveData from '@/classes/saveData/saveData';
import { flattenSaveDataTree } from '@/classes/saveData/saveDataRecord';
import { inspectBackupStocks } from '@/lib/backupActions';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiDialog, UiSwitch } from '@/components/ui';

interface Props {
  open: boolean;
  backupData: ParsedBackupData | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  restored: [];
}>();

const { t } = useI18n();
const saveDataStore = useSaveDataStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const importSaveData = ref(true);
const importShipStock = ref(false);
const importItemStock = ref(false);
const importHistories = ref(false);
const importQuests = ref(false);
const restoring = ref(false);

const displayBackupData = shallowRef<ParsedBackupData | null>(props.backupData);
const stockInfo = computed(() => inspectBackupStocks(displayBackupData.value));

watch(
  () => props.backupData,
  (data) => {
    if (!data) return;
    displayBackupData.value = data;
    const stocks = inspectBackupStocks(data);
    importSaveData.value = true;
    importShipStock.value = stocks.hasShips;
    importItemStock.value = stocks.hasItems;
    importHistories.value = Array.isArray(data.outputHistories) && data.outputHistories.length > 0;
    importQuests.value = Array.isArray(data.quests) && data.quests.length > 0;
  },
  { immediate: true },
);

const summary = computed(() => {
  const data = displayBackupData.value;
  if (!data) return null;
  const ver = data.ver ?? 1;
  const rootCandidate = ver >= 2 ? data.savedata : (data as unknown as SaveData);
  let folderCount = 0;
  let deckCount = 0;
  if (rootCandidate && SaveData.IsSaveData(rootCandidate)) {
    const converted = flattenSaveDataTree(SaveData.getInstance(rootCandidate));
    folderCount = converted.folders.length;
    deckCount = converted.decks.length;
  }
  return {
    ver,
    folderCount,
    deckCount,
    shipCount: stockInfo.value.shipCount,
    itemCount: stockInfo.value.itemCount,
    hasShips: stockInfo.value.hasShips,
    hasItems: stockInfo.value.hasItems,
    historyCount: Array.isArray(data.outputHistories) ? data.outputHistories.length : 0,
    questCount: Array.isArray(data.quests) ? data.quests.length : 0,
  };
});

async function handleRestore(): Promise<void> {
  const data = props.backupData;
  if (!data || restoring.value) return;
  restoring.value = true;

  try {
    const ver = data.ver ?? 1;
    const restoredLabels: string[] = [];

    if (importSaveData.value) {
      const rawRoot = ver >= 2 ? data.savedata : (data as unknown as SaveData);
      if (rawRoot && SaveData.IsSaveData(rawRoot)) {
        const res = await saveDataStore.importFromLegacySaveData(rawRoot);
        restoredLabels.push(`${t('Setting.編成データ')} ${res.deckCount}`);
      }
    }

    if (ver >= 2 && data.shipStock && importShipStock.value) {
      const ships = Convert.readShipStockJson(data.shipStock);
      if (ships.length > 0) {
        applyManualBackupMetaToShips(ships, {
          shipStockHasManual: data.shipStockHasManual,
          manualShipUniqueIds: data.manualShipUniqueIds,
        });
        await stockStore.updateShipStock(ships);
        if (!settingStore.setting.isStockOnlyForShipList) {
          await settingStore.patchSetting({ isStockOnlyForShipList: true });
        }
        restoredLabels.push(`${t('Setting.在籍艦娘データ')} ${ships.length}`);
      }
    }

    if (ver >= 2 && data.itemStock && importItemStock.value) {
      const items = Convert.readItemStockJson(data.itemStock);
      if (items.length > 0) {
        applyManualBackupMetaToItems(items, {
          itemStockHasManual: data.itemStockHasManual,
          manualItemIds: data.manualItemIds,
        });
        await stockStore.updateItemStock(items);
        if (!settingStore.setting.isStockOnlyForItemList) {
          await settingStore.patchSetting({ isStockOnlyForItemList: true });
        }
        restoredLabels.push(`${t('Setting.所持装備データ')} ${items.length}`);
      }
    }

    if (ver >= 2 && Array.isArray(data.outputHistories) && importHistories.value) {
      await stockStore.updateOutputHistories(data.outputHistories as OutputHistory[]);
      restoredLabels.push(`${t('Setting.艦隊URL出力履歴')} ${data.outputHistories.length}`);
    }

    if (ver >= 2 && Array.isArray(data.quests) && importQuests.value) {
      await stockStore.updateQuests(data.quests as Quest[]);
      restoredLabels.push(`${t('UI.任務進捗')} ${data.quests.length}`);
    }

    ui.notify(
      restoredLabels.length > 0
        ? `${t('Home.バックアップデータを復元しました。')}（${restoredLabels.join(' / ')}）`
        : t('Home.バックアップデータを復元しました。'),
      'success',
      4500,
    );
    emit('update:open', false);
    emit('restored');
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.バックアップの復元に失敗しました'), 'error');
  } finally {
    restoring.value = false;
  }
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Setting.復元するデータ選択')"
    :description="t('UI.選択した項目で現在のデータを上書き復元します')"
    @update:open="(val) => emit('update:open', val)"
  >
    <div v-if="summary" class="flex flex-col gap-3 text-xs">
      <div class="flex flex-wrap items-center gap-1.5 rounded-md border border-border-subtle bg-elevated p-2.5">
        <UiBadge variant="neutral" size="xs">{{ t('UI.フォルダー') }} {{ summary.folderCount }}</UiBadge>
        <UiBadge variant="neutral" size="xs">{{ t('UI.編成') }} {{ summary.deckCount }}</UiBadge>
        <UiBadge v-if="summary.hasShips" variant="info" size="xs">
          {{ t('Setting.在籍艦娘データ') }} {{ summary.shipCount }}
        </UiBadge>
        <UiBadge v-if="summary.hasItems" variant="info" size="xs">
          {{ t('Setting.所持装備データ') }} {{ summary.itemCount }}
        </UiBadge>
        <UiBadge v-if="summary.historyCount > 0" variant="neutral" size="xs">
          {{ t('Setting.艦隊URL出力履歴') }} {{ summary.historyCount }}
        </UiBadge>
        <UiBadge v-if="summary.questCount > 0" variant="neutral" size="xs">
          {{ t('UI.任務進捗') }} {{ summary.questCount }}
        </UiBadge>
      </div>

      <p class="text-[11px] leading-relaxed text-text-secondary">
        {{ t('UI.選択した項目は現在のデータへ上書きされます') }}
      </p>

      <div class="flex flex-col gap-2">
        <UiSwitch v-model="importSaveData" :label="`${t('Setting.編成データ')}（${summary.deckCount}）`" />
        <UiSwitch
          v-if="summary.hasShips"
          v-model="importShipStock"
          :label="`${t('Setting.在籍艦娘データ')}（${summary.shipCount}）`"
        />
        <UiSwitch
          v-if="summary.hasItems"
          v-model="importItemStock"
          :label="`${t('Setting.所持装備データ')}（${summary.itemCount}）`"
        />
        <UiSwitch
          v-if="summary.historyCount > 0"
          v-model="importHistories"
          :label="`${t('Setting.艦隊URL出力履歴')}（${summary.historyCount}）`"
        />
        <UiSwitch
          v-if="summary.questCount > 0"
          v-model="importQuests"
          :label="`${t('UI.任務進捗')}（${summary.questCount}）`"
        />
      </div>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" :disabled="restoring" @click="emit('update:open', false)">
        {{ t('Common.キャンセル') }}
      </UiButton>
      <UiButton variant="primary" size="sm" :disabled="restoring" @click="handleRestore">
        {{ restoring ? t('UI.復元中') : t('Setting.復元') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
