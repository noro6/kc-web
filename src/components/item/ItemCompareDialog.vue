<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronRight from '~icons/mdi/chevron-right';
import Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import { ITEM_PICKER_RANGE_TEXT } from '@/composables/itemPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiSwitch } from '@/components/ui';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  open: boolean;
  targetItem: Item | null;
  itemParent: Ship | Airbase | Enemy | null;
  slotIndex: number;
  isBatchMode?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isBatchMode: false,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  equip: [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const isAirbaseMode = computed(() => props.itemParent instanceof Airbase);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

interface DiffRow {
  text: string;
  before: string | number;
  after: string | number;
  diff: number;
  hideDiff?: boolean;
  lowerIsBetter?: boolean;
}

function formatVal(v: string | number): string {
  return typeof v === 'number' ? String(Math.floor(10 * v) / 10) : v;
}

function formatDiff(diff: number): string {
  const abs = Math.floor(10 * Math.abs(diff)) / 10;
  return diff > 0 ? `+${abs}` : `-${abs}`;
}

function rowTone(row: DiffRow): string {
  const up = row.lowerIsBetter ? row.diff < 0 : row.diff > 0;
  const down = row.lowerIsBetter ? row.diff > 0 : row.diff < 0;
  if (up) return 'bg-accent-soft/70 text-text-primary';
  if (down) return 'bg-status-danger-soft/70 text-text-primary';
  return 'opacity-50';
}

function speedLabel(speed: number): string {
  if (speed <= 5) return t('Fleet.低速');
  if (speed <= 10) return t('Fleet.高速');
  if (speed <= 15) return t('Fleet.高速+');
  return t('Fleet.最速');
}

function getShipName(ship: ShipMaster): string {
  if (needTrans.value && locale.value === 'en') {
    return ShipMaster.getSuffix(ship).map((v) => (v ? t(v) : '')).join('');
  }
  return ship.name || '';
}

const comparison = computed(() => {
  const parent = props.itemParent;
  const target = props.targetItem;
  if (!parent || !target) {
    return {
      originalItem: new Item(),
      originalBonus: undefined,
      targetBonus: undefined,
      exchangeShip: null as Ship | null,
      primaryRows: [] as DiffRow[],
      secondaryRows: [] as DiffRow[],
    };
  }

  const originalItem = (parent instanceof Ship && props.slotIndex === Const.EXPAND_SLOT_INDEX)
    ? parent.exItem
    : (parent.items[props.slotIndex] ?? new Item());

  const newItems = parent.items.map((it, idx) => {
    if (idx !== props.slotIndex) return new Item({ item: it });
    return parent instanceof Airbase
      ? new Item({ item: target, slot: target.data.airbaseMaxSlot })
      : new Item({ item: target });
  });

  const primaryRows: DiffRow[] = [];
  const secondaryRows: DiffRow[] = [];

  if (parent instanceof Ship) {
    const exItem = props.slotIndex === Const.EXPAND_SLOT_INDEX
      ? new Item({ item: target })
      : new Item({ item: parent.exItem });
    const exchangeShip = new Ship({ ship: parent, items: newItems, exItem });

    const pushStatus = (label: string, before: number, after: number) => {
      primaryRows.push({ text: label, before, after, diff: after - before });
    };
    pushStatus(t('Common.火力'), parent.displayStatus.firePower, exchangeShip.displayStatus.firePower);
    pushStatus(t('Common.雷装'), parent.displayStatus.torpedo, exchangeShip.displayStatus.torpedo);
    pushStatus(t('Common.装甲'), parent.displayStatus.armor, exchangeShip.displayStatus.armor);
    pushStatus(t('Common.対空'), parent.displayStatus.antiAir, exchangeShip.displayStatus.antiAir);
    pushStatus(t('Common.対潜'), parent.displayStatus.asw, exchangeShip.displayStatus.asw);
    pushStatus(t('Common.索敵'), parent.displayStatus.LoS, exchangeShip.displayStatus.LoS);
    pushStatus(t('Common.回避'), parent.displayStatus.avoid, exchangeShip.displayStatus.avoid);
    primaryRows.push({
      text: t('Common.射程'),
      before: t(`Common.${ITEM_PICKER_RANGE_TEXT[parent.displayStatus.range] || '短'}`),
      after: t(`Common.${ITEM_PICKER_RANGE_TEXT[exchangeShip.displayStatus.range] || '短'}`),
      diff: exchangeShip.displayStatus.range - parent.displayStatus.range,
      hideDiff: true,
    });
    primaryRows.push({
      text: t('Common.速力'),
      before: speedLabel(parent.speed),
      after: speedLabel(exchangeShip.speed),
      diff: exchangeShip.speed - parent.speed,
      hideDiff: true,
    });

    secondaryRows.push({
      text: t('Common.砲戦火力'),
      before: parent.baseDayBattleFirePower,
      after: exchangeShip.baseDayBattleFirePower,
      diff: exchangeShip.baseDayBattleFirePower - parent.baseDayBattleFirePower,
    });
    if (!exchangeShip.data.isCV) {
      secondaryRows.push({
        text: t('Common.夜戦火力'),
        before: parent.nightBattleFirePower,
        after: exchangeShip.nightBattleFirePower,
        diff: exchangeShip.nightBattleFirePower - parent.nightBattleFirePower,
      });
    }
    secondaryRows.push({
      text: t('Common.命中'),
      before: parent.accuracy,
      after: exchangeShip.accuracy,
      diff: exchangeShip.accuracy - parent.accuracy,
    });
    if (exchangeShip.fullAirPower || parent.fullAirPower) {
      secondaryRows.push({
        text: t('Common.制空値'),
        before: parent.fullAirPower,
        after: exchangeShip.fullAirPower,
        diff: exchangeShip.fullAirPower - parent.fullAirPower,
      });
    }
    secondaryRows.push({
      text: t('Common.支援火力'),
      before: parent.supportFirePower,
      after: exchangeShip.supportFirePower,
      diff: exchangeShip.supportFirePower - parent.supportFirePower,
    });
    secondaryRows.push({
      text: t('Common.支援命中'),
      before: parent.supportAccuracy,
      after: exchangeShip.supportAccuracy,
      diff: exchangeShip.supportAccuracy - parent.supportAccuracy,
    });

    return {
      originalItem,
      originalBonus: parent.getItemBonusDiff(props.slotIndex),
      targetBonus: exchangeShip.getItemBonusDiff(props.slotIndex),
      exchangeShip,
      primaryRows,
      secondaryRows,
    };
  }

  if (parent instanceof Airbase) {
    primaryRows.push({ text: t('Common.雷装'), before: originalItem.actualTorpedo, after: target.actualTorpedo, diff: target.actualTorpedo - originalItem.actualTorpedo });
    primaryRows.push({ text: t('Common.爆装'), before: originalItem.actualBomber, after: target.actualBomber, diff: target.actualBomber - originalItem.actualBomber });
    primaryRows.push({ text: t('Common.対空'), before: originalItem.actualAntiAir, after: target.actualAntiAir, diff: target.actualAntiAir - originalItem.actualAntiAir });
    primaryRows.push({ text: t('Common.対潜'), before: originalItem.data.asw, after: target.data.asw, diff: target.data.asw - originalItem.data.asw });
    if (originalItem.data.accuracy || target.data.accuracy) {
      primaryRows.push({ text: t('Common.命中'), before: originalItem.data.accuracy, after: target.data.accuracy, diff: target.data.accuracy - originalItem.data.accuracy });
    }
    primaryRows.push({ text: t('Common.索敵'), before: originalItem.data.scout, after: target.data.scout, diff: target.data.scout - originalItem.data.scout });
    if (originalItem.data.antiBomber || target.data.antiBomber) {
      primaryRows.push({ text: t('Common.対爆'), before: originalItem.data.antiBomber, after: target.data.antiBomber, diff: target.data.antiBomber - originalItem.data.antiBomber });
    }
    if (originalItem.data.interception || target.data.interception) {
      primaryRows.push({ text: t('Common.迎撃'), before: originalItem.data.interception, after: target.data.interception, diff: target.data.interception - originalItem.data.interception });
    }
    primaryRows.push({ text: t('Common.半径'), before: originalItem.data.radius, after: target.data.radius, diff: target.data.radius - originalItem.data.radius });
    primaryRows.push({
      text: t('Common.コスト'),
      before: originalItem.data.cost,
      after: target.data.cost,
      diff: target.data.cost - originalItem.data.cost,
      lowerIsBetter: true,
    });
    if (originalItem.data.avoidId !== target.data.avoidId) {
      const avoidName = (id: number) => (id ? t(`Common.回避性能.${Const.AVOID_TYPE[id]?.text ?? ''}`) : '-');
      primaryRows.push({
        text: t('Common.射撃回避'),
        before: avoidName(originalItem.data.avoidId),
        after: avoidName(target.data.avoidId),
        diff: target.data.avoidId - originalItem.data.avoidId,
        hideDiff: true,
      });
    }

    const newBase = new Airbase({ airbase: parent, items: newItems });
    secondaryRows.push({ text: t('Common.制空'), before: parent.fullAirPower, after: newBase.fullAirPower, diff: newBase.fullAirPower - parent.fullAirPower });
    secondaryRows.push({ text: t('Common.防空制空'), before: parent.defenseAirPower, after: newBase.defenseAirPower, diff: newBase.defenseAirPower - parent.defenseAirPower });
    secondaryRows.push({ text: t('Common.半径'), before: parent.radius, after: newBase.radius, diff: newBase.radius - parent.radius });
  }

  return {
    originalItem,
    originalBonus: undefined,
    targetBonus: undefined,
    exchangeShip: null as Ship | null,
    primaryRows,
    secondaryRows,
  };
});
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('ItemList.装備比較')"
    class="w-[min(96vw,58rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div v-if="props.targetItem && props.itemParent" class="grid grid-cols-1 gap-2.5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1.15fr)]">
      <!-- Current -->
      <div class="hidden flex-col gap-1 lg:flex">
        <span class="text-[10px] font-medium text-text-muted">{{ t('ItemList.装備中') }}</span>
        <div class="flex-1 rounded-lg border border-border-subtle bg-elevated/50 p-2.5">
          <ItemTooltip :item="comparison.originalItem" :bonus-status="comparison.originalBonus" :is-airbase="isAirbaseMode" class="w-full" />
        </div>
      </div>

      <div class="hidden items-center justify-center text-accent lg:flex">
        <IconChevronRight class="h-5 w-5" />
      </div>

      <!-- Candidate -->
      <div class="hidden flex-col gap-1 lg:flex">
        <span class="text-[10px] font-semibold text-accent">{{ t('ItemList.変更後') }}</span>
        <div class="flex-1 rounded-lg border border-accent/60 bg-accent-soft/30 p-2.5">
          <ItemTooltip :item="props.targetItem" :bonus-status="comparison.targetBonus" :is-airbase="isAirbaseMode" class="w-full" />
        </div>
      </div>

      <!-- Diff -->
      <div class="flex flex-col gap-1">
        <span class="text-[10px] font-medium text-text-muted">{{ t('ItemList.変化') }}</span>
        <div class="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-elevated/50 p-2.5">
          <div v-if="!isAirbaseMode && comparison.exchangeShip && comparison.exchangeShip.data.id" class="flex items-center gap-2 border-b border-border-subtle pb-1.5">
            <img
              :src="assetUrl(`img/ship/banner/${comparison.exchangeShip.data.id}.png`)"
              alt=""
              class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
            />
            <div class="min-w-0">
              <div class="truncate text-xs font-semibold text-text-primary">{{ getShipName(comparison.exchangeShip.data) }}</div>
              <div class="text-[10px] text-accent tabular-nums">Lv.{{ comparison.exchangeShip.level }}</div>
            </div>
          </div>

          <div class="text-[10px] text-text-muted">
            {{ !isAirbaseMode ? t('Common.表示ステータス') : t('Common.基本装備性能') }}
          </div>
          <div class="flex flex-col gap-0.5 tabular-nums">
            <div
              v-for="row in comparison.primaryRows"
              :key="row.text"
              class="grid grid-cols-[minmax(0,1fr)_auto_auto_auto_3.5rem] items-center gap-1 rounded px-1.5 py-0.5 text-[11px]"
              :class="rowTone(row)"
            >
              <span class="truncate">{{ row.text }}</span>
              <span class="text-right text-text-secondary">{{ formatVal(row.before) }}</span>
              <span class="text-text-muted">→</span>
              <span class="text-right font-semibold">{{ formatVal(row.after) }}</span>
              <span class="text-right text-[10px] font-semibold">
                {{ row.diff && !row.hideDiff ? formatDiff(row.diff) : '' }}
              </span>
            </div>
          </div>

          <template v-if="comparison.secondaryRows.length > 0">
            <div class="mt-1 text-[10px] text-text-muted">
              {{ isAirbaseMode ? t('Common.航空隊ステータス') : t('Common.実性能') }}
            </div>
            <div class="flex flex-col gap-0.5 tabular-nums">
              <div
                v-for="row in comparison.secondaryRows"
                :key="row.text"
                class="grid grid-cols-[minmax(0,1fr)_auto_auto_auto_3.5rem] items-center gap-1 rounded px-1.5 py-0.5 text-[11px]"
                :class="rowTone(row)"
              >
                <span class="truncate">{{ row.text }}</span>
                <span class="text-right text-text-secondary">{{ formatVal(row.before) }}</span>
                <span class="text-text-muted">→</span>
                <span class="text-right font-semibold">{{ formatVal(row.after) }}</span>
                <span class="text-right text-[10px] font-semibold">
                  {{ row.diff ? formatDiff(row.diff) : '' }}
                </span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <UiSwitch
          :model-value="settingStore.setting.showItemCompareDialog"
          :label="t('ItemList.装備選択時は常に表示する')"
          @update:model-value="(val) => settingStore.patchSetting({ showItemCompareDialog: val })"
        />
        <div class="flex items-center gap-2">
          <UiButton v-if="!props.isBatchMode" variant="primary" size="sm" @click="emit('equip')">
            {{ t('Common.配備') }}
          </UiButton>
          <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">
            {{ t('Common.閉じる') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiDialog>
</template>
