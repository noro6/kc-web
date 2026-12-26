<script setup lang="ts">
import cloneDeep from 'lodash/cloneDeep';
import { computed, ref, watch } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconDragVertical from '~icons/mdi/drag-vertical';
import IconStar from '~icons/mdi/star';
import Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Optimizer from '@/classes/fleet/optimizer';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import ItemPreset, { type OldItemPreset } from '@/classes/item/itemPreset';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiInput } from '@/components/ui';

type UniquePreset = ItemPreset & { isLack: boolean; spec1: string; spec2: string };

interface Props {
  open: boolean;
  target: Ship | Airbase | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  expand: [preset: ItemPreset, force: boolean];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();
const airCalcStore = useAirCalcStore();
const ui = useUiStore();

const presets = ref<ItemPreset[]>([]);
const uniquePresets = ref<UniquePreset[]>([]);
const isAACIMode = ref(false);
const selectedIndex = ref(-1);
const selectedPreset = ref<ItemPreset>(new ItemPreset());

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const disabledCommit = computed(() => {
  if (!props.target) return true;
  if (props.target instanceof Airbase) {
    return !props.target.items.some((v) => v.data.id > 0);
  }
  return !props.target.items.concat(props.target.exItem).some((v) => v.data.id > 0);
});

const isPresetEmpty = computed(() => (
  !selectedPreset.value.items.some((v) => v.id || v.assumedId)
  && !selectedPreset.value.exItem.id
  && !selectedPreset.value.exItem.assumedId
));

const itemViews = computed(() => {
  const result: { data: ItemMaster; remodel: number; isLack?: boolean }[] = [];
  for (let i = 0; i < selectedPreset.value.items.length; i += 1) {
    const slot = selectedPreset.value.items[i];
    const master = masterStore.items.find((v) => v.id === slot.id);
    if (master) {
      result.push({ data: master, remodel: slot.remodel });
    } else if (slot.assumedId) {
      const assumed = masterStore.items.find((v) => v.id === slot.assumedId);
      result.push(assumed ? { data: assumed, remodel: 0, isLack: true } : { data: new ItemMaster(), remodel: 0 });
    } else {
      result.push({ data: new ItemMaster(), remodel: 0 });
    }
  }
  return result;
});

const exItemView = computed(() => {
  const ex = selectedPreset.value.exItem;
  const master = masterStore.items.find((v) => v.id === ex.id);
  if (master) return { data: master, remodel: ex.remodel, isLack: false };
  const assumed = ex.assumedId ? masterStore.items.find((v) => v.id === ex.assumedId) : undefined;
  return assumed ? { data: assumed, remodel: 0, isLack: true } : { data: new ItemMaster(), remodel: 0, isLack: false };
});

function buildAACIPresets(): void {
  uniquePresets.value = [];
  const parent = props.target;
  if (!(parent instanceof Ship)) return;

  const allItemMasters = masterStore.items.filter((v) => !v.isEnemyItem);
  const allItems = allItemMasters.map((v) => new Item({ master: v }));
  const stocks = stockStore.itemStock;
  const isStockMode = stocks.length > 0 && stocks.some((v) => v.num.some((n) => Boolean(n)));

  let items: Item[] = [];
  if (isStockMode) {
    const usedItems: { id: number; remodel: number; isChecked: boolean }[] = [];
    const manager = airCalcStore.calcManager;
    for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
      const { ships } = manager.fleetInfo.fleets[i];
      for (let j = 0; j < ships.length; j += 1) {
        const ship = ships[j];
        if (!ship.isActive) continue;
        ship.items.filter((v) => v.data.id).forEach((v) => usedItems.push({ id: v.data.id, remodel: v.remodel, isChecked: false }));
        if (ship.exItem.data.id > 0) usedItems.push({ id: ship.exItem.data.id, remodel: ship.exItem.remodel, isChecked: false });
      }
    }
    manager.airbaseInfo.airbases.forEach((ab) => {
      ab.items.filter((v) => v.data.id).forEach((v) => usedItems.push({ id: v.data.id, remodel: v.remodel, isChecked: false }));
    });
    parent.items.concat(parent.exItem).filter((v) => v.data.id).forEach((it) => {
      const idx = usedItems.findIndex((u) => u.id === it.data.id && u.remodel === it.remodel);
      if (idx >= 0) usedItems.splice(idx, 1);
    });

    for (let i = 0; i < stocks.length; i += 1) {
      const stock = stocks[i];
      const master = allItemMasters.find((v) => v.id === stock.id);
      if (!master) continue;
      for (let remodel = 10; remodel >= 0; remodel -= 1) {
        for (let j = 0; j < stock.num[remodel]; j += 1) {
          const used = usedItems.find((v) => v.id === master.id && v.remodel === remodel && !v.isChecked);
          if (used) {
            used.isChecked = true;
            continue;
          }
          items.push(new Item({ master, remodel }));
        }
      }
    }
  } else {
    items = allItems.slice();
  }

  const aaciItems = Optimizer.getShipAACITriggerItems(parent, items, isStockMode);
  const assumedItems = Optimizer.getShipAACITriggerItems(parent, allItems);
  const next: UniquePreset[] = [];

  for (let i = 0; i < assumedItems.length; i += 1) {
    const assumedRow = assumedItems[i];
    const cutIn = Const.ANTI_AIR_CUTIN.find((v) => v.id === assumedRow.id);
    if (!cutIn) continue;
    const row = aaciItems[i] ?? { id: assumedRow.id, items: [] };
    const preset = new ItemPreset();
    preset.id = cutIn.id;
    preset.name = `${preset.id}種`;
    preset.items = assumedRow.items.map((v, j) => {
      const r = row.items[j];
      return r?.data.id ? { id: r.data.id, remodel: r.remodel } : { id: 0, remodel: 0, assumedId: v.data.id };
    });
    const isLack = preset.items.some((v) => !v.id);

    const lastItem = assumedRow.items[assumedRow.items.length - 1];
    if (ShipValidation.isValidItem(parent.data, lastItem.data, Const.EXPAND_SLOT_INDEX, lastItem.remodel)) {
      const rowEx = row.items[assumedRow.items.length - 1];
      if (rowEx?.data.id) {
        preset.exItem = { id: rowEx.data.id, remodel: rowEx.remodel };
      } else {
        preset.exItem = { id: 0, remodel: lastItem.remodel, assumedId: lastItem.data.id };
      }
      preset.items.splice(-1);
    }

    if (preset.items.length <= parent.data.slotCount) {
      next.push(Object.assign(preset, {
        isLack,
        spec1: `${cutIn.c1 + cutIn.c2}`,
        spec2: `x${cutIn.rateBonus.toFixed(2)}`,
      }));
    }
  }
  uniquePresets.value = next;
}

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const saved = stockStore.itemPresets as (ItemPreset | OldItemPreset)[];
    const converted = ItemPreset.convertOldItemPresets(saved);
    if (converted.some((v) => v.id === 0)) {
      converted.forEach((p, idx) => { p.id = idx + 1; });
    }
    presets.value = converted;
    selectedIndex.value = -1;
    selectedPreset.value = new ItemPreset();
    isAACIMode.value = false;
    buildAACIPresets();
  },
  { immediate: true },
);

function selectPreset(idx: number): void {
  isAACIMode.value = false;
  selectedIndex.value = idx;
  selectedPreset.value = cloneDeep(presets.value[idx]);
}

function selectUniquePreset(idx: number): void {
  isAACIMode.value = true;
  selectedIndex.value = idx;
  selectedPreset.value = cloneDeep(uniquePresets.value[idx]);
}

function readyNewPreset(): void {
  if (!props.target) return;
  isAACIMode.value = false;
  const next = new ItemPreset();
  const maxId = presets.value.reduce((m, p) => Math.max(m, p.id), 0);
  next.id = maxId + 1;
  next.name = locale.value !== 'ja' ? `${t('ItemList.プリセット')} ${next.id}` : `装備プリセット${next.id}`;
  next.items = props.target.items.map((it) => ({ id: it.data.id, remodel: it.remodel }));
  if (props.target instanceof Ship) {
    next.exItem = { id: props.target.exItem.data.id, remodel: props.target.exItem.remodel };
  }
  selectedIndex.value = -1;
  selectedPreset.value = next;
}

function overwritePreset(): void {
  if (!props.target || selectedIndex.value < 0 || isAACIMode.value) return;
  const next = new ItemPreset();
  next.id = selectedPreset.value.id;
  next.name = selectedPreset.value.name;
  next.items = props.target.items.map((it) => ({ id: it.data.id, remodel: it.remodel }));
  if (props.target instanceof Ship) {
    next.exItem = { id: props.target.exItem.data.id, remodel: props.target.exItem.remodel };
  }
  selectedPreset.value = next;
}

async function savePreset(): Promise<void> {
  if (!selectedPreset.value.name.trim() || isAACIMode.value) return;
  const nextList = presets.value.slice();
  if (selectedIndex.value >= 0) {
    nextList[selectedIndex.value] = cloneDeep(selectedPreset.value);
  } else {
    nextList.push(cloneDeep(selectedPreset.value));
  }
  presets.value = nextList;
  await stockStore.updateItemPresets(nextList);
  ui.notify(t('ItemList.保存しました。'), 'success');
  selectedIndex.value = -1;
  selectedPreset.value = new ItemPreset();
}

async function deletePreset(): Promise<void> {
  if (selectedIndex.value < 0 || isAACIMode.value) return;
  const nextList = presets.value.filter((_, idx) => idx !== selectedIndex.value);
  presets.value = nextList;
  await stockStore.updateItemPresets(nextList);
  ui.notify(t('ItemList.削除しました。'), 'success');
  selectedIndex.value = -1;
  selectedPreset.value = new ItemPreset();
}

async function onSortEnd(): Promise<void> {
  const renumbered = presets.value.map((p, idx) => {
    p.id = idx + 1;
    return p;
  });
  presets.value = renumbered;
  await stockStore.updateItemPresets(renumbered);
}

function expandPreset(force = false): void {
  if (selectedIndex.value < 0 || isPresetEmpty.value) return;
  emit('expand', cloneDeep(selectedPreset.value), force);
  emit('update:open', false);
}

function itemLabel(name: string): string {
  return needTrans.value && name ? t(name) : name;
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('ItemList.装備プリセット')"
    class="w-[min(95vw,42rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-2.5">
      <div class="flex flex-wrap gap-2">
        <UiButton variant="primary" size="sm" :disabled="disabledCommit" @click="readyNewPreset">
          {{ t('ItemList.現在の装備構成で新規登録') }}
        </UiButton>
        <UiButton
          variant="secondary"
          size="sm"
          :disabled="disabledCommit || isPresetEmpty || isAACIMode || selectedIndex < 0"
          @click="overwritePreset"
        >
          {{ t('ItemList.現在の装備構成で上書き') }}
        </UiButton>
      </div>

      <div class="grid min-h-[16rem] grid-cols-1 gap-3 sm:grid-cols-2">
        <!-- Preset list -->
        <div class="max-h-[52vh] overflow-y-auto rounded-md border border-border-subtle bg-elevated/40 p-1">
          <VueDraggable v-model="presets" handle=".preset-drag" :animation="150" @end="onSortEnd">
            <div
              v-for="(preset, idx) in presets"
              :key="`p-${preset.id}-${idx}`"
              class="flex cursor-pointer items-center gap-1 rounded px-1.5 py-1.5 text-xs transition-colors"
              :class="!isAACIMode && selectedIndex === idx ? 'bg-accent-soft text-text-primary' : 'hover:bg-subtle'"
              @click="selectPreset(idx)"
              @dblclick="expandPreset(false)"
            >
              <IconDragVertical class="preset-drag h-3.5 w-3.5 shrink-0 cursor-move text-text-muted" />
              <span class="w-5 shrink-0 text-right text-[10px] font-medium text-accent tabular-nums">{{ preset.id }}.</span>
              <span class="min-w-0 flex-1 truncate">{{ preset.name }}</span>
            </div>
          </VueDraggable>

          <template v-if="uniquePresets.length > 0">
            <div class="mt-2 flex items-center gap-2 px-1.5 py-1 text-[10px] text-text-muted">
              <span>{{ t('ItemList.固有プリセット') }}</span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
            <div
              v-for="(preset, idx) in uniquePresets"
              :key="`u-${preset.id}-${idx}`"
              class="flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-1.5 text-xs transition-colors"
              :class="isAACIMode && selectedIndex === idx ? 'bg-accent-soft text-text-primary' : 'hover:bg-subtle'"
              @click="selectUniquePreset(idx)"
              @dblclick="expandPreset(false)"
            >
              <span class="w-8 shrink-0 text-right text-[10px] font-semibold text-status-success">AACI</span>
              <span class="min-w-0 flex-1 truncate">{{ preset.name }}</span>
              <span class="text-[10px] text-text-muted tabular-nums">({{ preset.spec1 }}, {{ preset.spec2 }})</span>
              <IconAlertOutline v-if="preset.isLack" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
            </div>
          </template>
        </div>

        <!-- Detail / editor -->
        <div class="flex flex-col gap-2">
          <template v-if="!isPresetEmpty">
            <div class="flex items-center gap-1.5">
              <UiInput
                v-model="selectedPreset.name"
                :placeholder="t('ItemList.名称')"
                class="h-8 flex-1 text-xs"
                maxlength="100"
              />
              <UiButton
                variant="primary"
                size="sm"
                :disabled="!selectedPreset.name.trim() || isAACIMode"
                @click="savePreset"
              >
                {{ selectedIndex >= 0 ? t('Common.更新') : t('Common.保存') }}
              </UiButton>
            </div>

            <div class="flex flex-col gap-1 rounded-md border border-border-subtle bg-elevated/50 p-2">
              <div v-for="(it, idx) in itemViews" :key="idx" class="flex items-center gap-1.5 py-0.5 text-xs">
                <img v-if="it.data.iconTypeId" :src="assetUrl(`img/type/icon${it.data.iconTypeId}.png`)" alt="" class="h-5 w-5 shrink-0 object-contain" />
                <span class="min-w-0 flex-1 truncate" :class="it.isLack ? 'text-status-warning' : 'text-text-primary'">
                  {{ itemLabel(it.data.name) }}
                </span>
                <span v-if="it.remodel > 0" class="inline-flex items-center text-[10px] text-remodel tabular-nums">
                  <IconStar class="h-2.5 w-2.5" />{{ it.remodel }}
                </span>
                <IconAlertOutline v-if="it.isLack" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
              </div>

              <template v-if="exItemView.data.id">
                <div class="mt-1 flex items-center gap-2 text-[10px] text-text-muted">
                  <span>{{ t('ItemList.補強増設') }}</span>
                  <span class="h-px flex-1 bg-border-subtle"></span>
                </div>
                <div class="flex items-center gap-1.5 py-0.5 text-xs">
                  <img v-if="exItemView.data.iconTypeId" :src="assetUrl(`img/type/icon${exItemView.data.iconTypeId}.png`)" alt="" class="h-5 w-5 shrink-0 object-contain" />
                  <span class="min-w-0 flex-1 truncate" :class="exItemView.isLack ? 'text-status-warning' : 'text-text-primary'">
                    {{ itemLabel(exItemView.data.name) }}
                  </span>
                  <span v-if="exItemView.remodel > 0" class="inline-flex items-center text-[10px] text-remodel tabular-nums">
                    <IconStar class="h-2.5 w-2.5" />{{ exItemView.remodel }}
                  </span>
                  <IconAlertOutline v-if="exItemView.isLack" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
                </div>
              </template>
            </div>

            <div class="mt-auto flex flex-wrap justify-end gap-1.5">
              <UiButton v-if="selectedIndex >= 0" variant="primary" size="sm" @click="expandPreset(false)">
                {{ t('Common.展開') }}
              </UiButton>
              <UiButton
                v-if="selectedIndex >= 0 && (selectedPreset as UniquePreset).isLack"
                variant="secondary"
                size="sm"
                @click="expandPreset(true)"
              >
                {{ t('ItemList.在庫がなくても展開') }}
              </UiButton>
              <UiButton
                v-if="!isAACIMode && selectedIndex >= 0"
                variant="danger"
                size="sm"
                @click="deletePreset"
              >
                {{ t('Common.削除') }}
              </UiButton>
            </div>
          </template>
        </div>
      </div>
    </div>
  </UiDialog>
</template>
