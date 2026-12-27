<script setup lang="ts">
import cloneDeep from 'lodash/cloneDeep';
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconPencilBoxOutline from '~icons/mdi/pencil-box-outline';
import Enemy from '@/classes/enemy/enemy';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import Item from '@/classes/item/item';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import { UiBadge, UiButton, UiCard, UiDialog } from '@/components/ui';
import EnemyDetailCard from './EnemyDetailCard.vue';
import EnemyPickerDialog from './EnemyPickerDialog.vue';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const airCalcStore = useAirCalcStore();

const expanded = ref(false);
const enemyPickerOpen = ref(false);
const editDialogOpen = ref(false);
const editingEnemy = shallowRef<Enemy | null>(null);
const itemPickerOpen = ref(false);
const editingSlotIndex = ref(0);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const manualEnemyRows = computed(() => (
  stockStore.manualEnemies.map((master) => Enemy.createEnemyFromMaster(master, false, masterStore.items))
));

// 変更済み敵艦が存在するなら自動で開いて視認性を確保
watch(
  () => stockStore.manualEnemies.length,
  (len) => {
    if (len > 0) expanded.value = true;
  },
  { immediate: true },
);

const disabledDelete = computed(() => {
  const current = editingEnemy.value;
  if (!current) return true;
  return !stockStore.manualEnemies.some((v) => v.id === current.data.id);
});

function getEnemyName(name: string): string {
  return formatEnemyDisplayName(name, needTrans.value, t);
}

function handlePickEnemy(master: EnemyMaster): void {
  if (!master.id) return;
  const manual = stockStore.manualEnemies.find((v) => v.id === master.id);
  editingEnemy.value = Enemy.createEnemyFromMaster(cloneDeep(manual ?? master), false, masterStore.items);
  editDialogOpen.value = true;
}

function openEditedEnemy(index: number): void {
  const master = stockStore.manualEnemies[index];
  if (!master) return;
  editingEnemy.value = Enemy.createEnemyFromMaster(cloneDeep(master), false, masterStore.items);
  editDialogOpen.value = true;
}

function openItemPicker(slotIndex: number): void {
  if (!editingEnemy.value) return;
  editingSlotIndex.value = slotIndex;
  itemPickerOpen.value = true;
}

function handleEquipItem(item: Item): void {
  const current = editingEnemy.value;
  if (!current) return;
  const nextItems = current.items.slice();
  nextItems[editingSlotIndex.value] = new Item({ item, level: 0 });
  editingEnemy.value = new Enemy(current.data, nextItems, current.isEscort);
}

function resetEditingEnemy(): void {
  const current = editingEnemy.value;
  if (!current) return;
  const master = masterStore.defaultEnemies.find((v) => v.id === current.data.id);
  if (master) {
    editingEnemy.value = Enemy.createEnemyFromMaster(cloneDeep(master), false, masterStore.items);
  }
}

async function applyEnemyMasterChanges(updatedMaster: EnemyMaster): Promise<void> {
  saveDataStore.updateEnemyMasterInHistories(updatedMaster, masterStore.items);
  await airCalcStore.applyEnemyMasterUpdate(updatedMaster, masterStore.items);
}

async function commitManualEnemy(): Promise<void> {
  const current = editingEnemy.value;
  if (!current) return;

  const updatedMaster = cloneDeep(current.data);
  updatedMaster.slots = current.items.map((v) => v.fullSlot);
  updatedMaster.items = current.items.map((v) => v.data.id);

  const nextList = stockStore.manualEnemies.slice();
  const idx = nextList.findIndex((v) => v.id === updatedMaster.id);
  if (idx >= 0) nextList[idx] = updatedMaster;
  else nextList.push(updatedMaster);

  await stockStore.updateManualEnemies(nextList);
  await applyEnemyMasterChanges(updatedMaster);
  editDialogOpen.value = false;
}

async function deleteManualEnemy(): Promise<void> {
  const current = editingEnemy.value;
  if (!current) return;
  const { id } = current.data;
  const nextList = stockStore.manualEnemies.filter((v) => v.id !== id);
  await stockStore.updateManualEnemies(nextList);

  const defaultMaster = masterStore.defaultEnemies.find((v) => v.id === id);
  if (defaultMaster) {
    await applyEnemyMasterChanges(defaultMaster);
  }
  editDialogOpen.value = false;
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <button
        type="button"
        class="flex cursor-pointer items-center gap-1.5 text-left"
        @click="expanded = !expanded"
      >
        <IconChevronDown v-if="expanded" class="h-4 w-4 text-text-muted" />
        <IconChevronRight v-else class="h-4 w-4 text-text-muted" />
        <IconPencilBoxOutline class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('EnemyEdit.敵艦編集') }}</h3>
        <UiBadge v-if="manualEnemyRows.length > 0" variant="warning" size="xs">
          {{ manualEnemyRows.length }}
        </UiBadge>
      </button>
    </template>

    <div v-if="expanded" class="flex flex-col gap-2.5 text-xs">
      <div class="rounded-md border border-status-danger/50 bg-status-danger-soft px-2.5 py-1.5 text-[11px] text-status-danger">
        {{ t('EnemyEdit.本機能は計算結果に大きな影響を及ぼすため、理解できる方のみ利用してください。') }}
      </div>

      <div class="flex flex-col gap-0.5 text-[11px] text-text-secondary">
        <p>{{ t('EnemyEdit.指定した敵艦の装備や搭載数を自由に変更できます。') }}</p>
        <p>{{ t('EnemyEdit.設定内容はお使いのブラウザでのみ有効で、各種共有機能等による共有は行いません。') }}</p>
      </div>

      <div>
        <UiButton variant="secondary" size="sm" @click="enemyPickerOpen = true">
          {{ t('EnemyEdit.編集する敵艦を選択') }}
        </UiButton>
      </div>

      <template v-if="manualEnemyRows.length > 0">
        <div class="flex items-center gap-2 pt-1 text-[11px] font-medium text-text-secondary">
          <span>{{ t('EnemyEdit.変更済み敵艦一覧') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>

        <div class="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <button
            v-for="(enemy, i) in manualEnemyRows"
            :key="enemy.data.id"
            type="button"
            class="flex cursor-pointer flex-col gap-2 rounded-md border border-border-subtle bg-elevated p-2 text-left transition-colors hover:border-border-strong sm:flex-row sm:items-center"
            @click="openEditedEnemy(i)"
          >
            <div class="flex w-44 shrink-0 flex-col gap-0.5">
              <span class="text-[10px] font-semibold text-accent tabular-nums">id {{ enemy.data.id }}</span>
              <span class="truncate text-xs font-medium text-text-primary">{{ getEnemyName(enemy.data.name) }}</span>
              <img
                :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                :alt="getEnemyName(enemy.data.name)"
                class="h-[30px] w-[120px] rounded-xs object-contain"
              />
              <div class="flex items-center gap-2 text-[10px] text-text-secondary tabular-nums">
                <span>{{ t('Common.制空') }} <strong class="text-text-primary">{{ enemy.fullAirPower }}</strong></span>
                <span>{{ t('Common.基地制空') }} <strong class="text-text-primary">{{ enemy.fullLBAirPower }}</strong></span>
              </div>
            </div>

            <div class="flex min-w-0 flex-1 flex-col gap-0.5 text-[11px]">
              <div v-for="(item, j) in enemy.items" :key="j" class="flex items-center gap-1.5">
                <span class="w-6 shrink-0 text-right text-[10px] text-text-secondary tabular-nums">
                  {{ item.fullSlot >= 0 ? item.fullSlot : '-' }}
                </span>
                <img
                  v-if="item.data.iconTypeId"
                  :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                  alt=""
                  class="h-4 w-4 shrink-0 object-contain"
                />
                <span class="min-w-0 flex-1 truncate text-text-primary">
                  {{ needTrans && item.data.name ? t(item.data.name) : item.data.name }}
                </span>
              </div>
            </div>
          </button>
        </div>
      </template>
    </div>

    <!-- Edit dialog -->
    <UiDialog
      v-model:open="editDialogOpen"
      :title="t('EnemyEdit.敵艦編集')"
      class="w-[min(94vw,27rem)]"
    >
      <div v-if="editingEnemy && editingEnemy.data.id" class="flex flex-col gap-2">
        <p class="text-xs text-text-secondary">{{ t('EnemyEdit.装備、搭載数を設定してください。') }}</p>
        <EnemyDetailCard
          :enemy="editingEnemy"
          :readonly="false"
          @select-slot="openItemPicker"
          @update:enemy="(next) => { editingEnemy = next; }"
        />
      </div>
      <template #footer>
        <UiButton variant="primary" size="sm" @click="commitManualEnemy">
          {{ t('Common.適用') }}
        </UiButton>
        <UiButton variant="secondary" size="sm" :disabled="disabledDelete" @click="deleteManualEnemy">
          {{ t('Common.削除') }}
        </UiButton>
        <UiButton variant="secondary" size="sm" @click="resetEditingEnemy">
          {{ t('Common.既定値') }}
        </UiButton>
      </template>
    </UiDialog>

    <EnemyPickerDialog v-model:open="enemyPickerOpen" @select="handlePickEnemy" />

    <ItemPickerDialog
      v-model:open="itemPickerOpen"
      :parent="editingEnemy"
      :slot-index="editingSlotIndex"
      @equip="handleEquipItem"
    />
  </UiCard>
</template>
