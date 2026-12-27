<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChartLine from '~icons/mdi/chart-line';
import IconFire from '~icons/mdi/fire';
import Airbase from '@/classes/airbase/airbase';
import Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import { usePlaneDetail, type PlaneDetailTarget } from '@/composables/usePlaneDetail';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import AirStatusResultBar from '@/components/airbase/AirStatusResultBar.vue';
import SlotHistogramChart from '@/components/airbase/SlotHistogramChart.vue';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiButton, UiDialog } from '@/components/ui';
import AirstrikeCalculatorPanel from './AirstrikeCalculatorPanel.vue';

interface Props {
  open: boolean;
  target: PlaneDetailTarget | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'commit-ship': [payload: { fleetIndex: number; shipIndex: number; items: Item[] }];
  'commit-airbase': [payload: { airbaseIndex: number; items: Item[] }];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const detail = usePlaneDetail();

const mobileView = ref<'slot' | 'fire'>('slot');
const selectedSlot = ref(0);
const pickerOpen = ref(false);
const pickerSlot = ref(0);
const pickerUsedItems = shallowRef<Item[]>([]);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const editableParent = detail.editableParent;
const isAirbase = computed(() => editableParent.value instanceof Airbase);
const isShip = computed(() => editableParent.value instanceof Ship);
const isEnemy = computed(() => editableParent.value instanceof Enemy);
const selectedItem = computed(() => editableParent.value?.items[selectedSlot.value] ?? null);

const headerName = computed(() => {
  const parent = editableParent.value;
  if (!parent || parent instanceof Airbase) return '';
  if (needTrans.value) {
    if (parent.data instanceof ShipMaster) {
      return ShipMaster.getSuffix(parent.data).map((v) => (v ? t(v) : '')).join('');
    }
    if (parent.data.name) {
      return EnemyMaster.getSuffix(parent.data.name).map((v) => (v ? t(v) : '')).join('');
    }
  }
  return parent.data.name || '';
});

watch(
  () => [props.open, props.target] as const,
  ([open, target]) => {
    if (!open || !target) return;
    detail.open(target);
    mobileView.value = 'slot';
    const items = target.kind === 'ship'
      ? target.ship.items
      : target.kind === 'airbase'
        ? target.airbase.items
        : target.enemy.items;
    const attackerIndex = items.findIndex((v) => v.data.isAttacker);
    const planeIndex = items.findIndex((v) => v.data.isPlane);
    selectedSlot.value = Math.max(0, attackerIndex >= 0 ? attackerIndex : planeIndex);
  },
  { immediate: true },
);

function getMaxSlot(item: Item, slotIdx: number): number {
  const parent = editableParent.value;
  if (parent instanceof Airbase) return item.data.airbaseMaxSlot;
  if (parent instanceof Ship) return 99;
  return parent?.data.slots[slotIdx] ?? item.fullSlot;
}

function getInitSlot(item: Item, slotIdx: number): number {
  const parent = editableParent.value;
  if (parent instanceof Airbase) return item.data.airbaseMaxSlot;
  return parent?.data.slots[slotIdx] ?? item.fullSlot;
}

function getBonusStatus(slotIdx: number) {
  const parent = editableParent.value;
  return parent instanceof Ship ? parent.getItemBonusDiff(slotIdx) : undefined;
}

function openPicker(slotIdx: number): void {
  if (isEnemy.value) return;
  pickerSlot.value = slotIdx;
  pickerUsedItems.value = detail.collectUsedItems();
  pickerOpen.value = true;
}

function handleEquipFromPicker(item: Item): void {
  const parent = editableParent.value;
  if (!parent || parent instanceof Enemy) return;
  if (parent instanceof Airbase) {
    detail.updateItem(pickerSlot.value, new Item({ item, slot: item.data.airbaseMaxSlot }));
    return;
  }
  // 搭載数の例外（日進の大型飛行艇は 1 機）を編成画面と揃えるため putItem を通す
  const equipped = parent.putItem(item, pickerSlot.value, settingStore.setting.planeInitialLevels);
  const next = equipped?.items[pickerSlot.value];
  if (next) detail.updateItem(pickerSlot.value, next);
}

function handleClose(): void {
  const target = props.target;
  if (detail.isDirty.value && target) {
    if (target.kind === 'ship') {
      emit('commit-ship', {
        fleetIndex: target.fleetIndex,
        shipIndex: target.shipIndex,
        items: detail.getCommittedItems(),
      });
    } else if (target.kind === 'airbase') {
      emit('commit-airbase', {
        airbaseIndex: target.airbaseIndex,
        items: detail.getCommittedItems(),
      });
    }
  }
  detail.close();
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Result.詳細計算')"
    class="w-[min(96vw,74rem)]"
    @update:open="(val) => { if (!val) handleClose(); }"
  >
    <div v-if="editableParent" class="flex flex-col gap-3">
      <!-- Mobile view switcher -->
      <div class="grid grid-cols-2 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5 lg:hidden">
        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
          :class="mobileView === 'slot' ? 'bg-accent text-accent-foreground' : 'text-text-secondary hover:text-text-primary'"
          @click="mobileView = 'slot'"
        >
          <IconChartLine class="h-3.5 w-3.5" />
          <span>{{ t('Result.残機数詳細') }}</span>
        </button>
        <button
          type="button"
          class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
          :class="mobileView === 'fire' ? 'bg-status-danger text-white' : 'text-text-secondary hover:text-text-primary'"
          @click="mobileView = 'fire'"
        >
          <IconFire class="h-3.5 w-3.5" />
          <span>{{ t('Result.火力計算') }}</span>
        </button>
      </div>

      <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
        <!-- Left pane: unit items & histogram -->
        <div
          class="min-w-0 flex-col gap-3"
          :class="mobileView === 'slot' ? 'flex' : 'hidden lg:flex'"
        >
          <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
            <div class="flex items-center gap-2">
              <template v-if="!(editableParent instanceof Airbase)">
                <img
                  :src="assetUrl(`img/ship/banner/${editableParent.data.id}.png`)"
                  :alt="headerName"
                  class="h-[30px] w-[120px] shrink-0 object-contain"
                />
                <div class="min-w-0">
                  <div v-if="editableParent.data.id > 1500" class="text-[10px] leading-tight text-accent tabular-nums">
                    id {{ editableParent.data.id }}
                  </div>
                  <div class="truncate text-xs font-semibold text-text-primary">{{ headerName }}</div>
                </div>
              </template>
              <template v-else-if="props.target?.kind === 'airbase'">
                <span class="text-xs font-semibold text-text-primary">
                  {{ t('Airbase.第x基地航空隊', { number: props.target.airbaseIndex + 1 }) }}
                </span>
                <span class="text-[11px] text-text-muted tabular-nums">
                  ({{ t('Common.半径') }} {{ editableParent.radius }})
                </span>
              </template>
            </div>

            <div class="flex flex-col gap-0.5">
              <div v-for="(item, sIdx) in editableParent.items" :key="sIdx" class="flex items-center gap-1.5">
                <input
                  type="radio"
                  name="plane-detail-slot"
                  class="accent-accent"
                  :checked="selectedSlot === sIdx"
                  :disabled="!item.data.isPlane"
                  @change="selectedSlot = sIdx"
                />
                <div class="min-w-0 flex-1">
                  <ItemSlotRow
                    :item="item"
                    :index="sIdx"
                    :max-slot="getMaxSlot(item, sIdx)"
                    :init-slot="getInitSlot(item, sIdx)"
                    :is-airbase="isAirbase"
                    :is-enemy="isEnemy"
                    :readonly="isEnemy"
                    :bonus-status="getBonusStatus(sIdx)"
                    :item-parent="editableParent"
                    :drag-slot="isAirbase"
                    :drag-source-id="`plane-detail-${sIdx}`"
                    @select="openPicker(sIdx)"
                    @remove="detail.updateItem(sIdx, new Item())"
                    @update:item="(next) => detail.updateItem(sIdx, next)"
                  />
                </div>
                <span
                  v-if="isEnemy && (item.data.isTorpedoAttacker || item.data.isAttacker)"
                  class="flex w-14 shrink-0 items-center justify-end gap-1 text-[10px] text-text-secondary tabular-nums"
                >
                  <span>{{ item.data.isTorpedoAttacker ? t('Common.雷装') : t('Common.爆装') }}</span>
                  <strong class="text-text-primary">{{ item.data.isTorpedoAttacker ? item.data.torpedo : item.data.bomber }}</strong>
                </span>
              </div>
            </div>

            <div
              v-if="editableParent instanceof Airbase"
              class="mt-1 flex flex-col gap-2 border-t border-border-subtle pt-2 transition-opacity"
              :class="detail.isCalculating.value ? 'opacity-50' : ''"
            >
              <AirStatusResultBar :result="editableParent.resultWave1" dense />
              <AirStatusResultBar :result="editableParent.resultWave2" dense />
            </div>
            <div
              v-else-if="isShip && detail.fleetResult.value"
              class="mt-1 border-t border-border-subtle pt-2 transition-opacity"
              :class="detail.isCalculating.value ? 'opacity-50' : ''"
            >
              <AirStatusResultBar :result="detail.fleetResult.value" />
            </div>
          </div>

          <SlotHistogramChart
            :item="selectedItem"
            class="transition-opacity"
            :class="detail.isCalculating.value ? 'opacity-50' : ''"
          />
        </div>

        <!-- Right pane: firepower calculator -->
        <div
          class="min-w-0"
          :class="mobileView === 'fire' ? 'block' : 'hidden lg:block'"
        >
          <AirstrikeCalculatorPanel
            :attacker="editableParent"
            :item="selectedItem"
            :battle-fleets="detail.battleInfo.value.fleets"
            :fleet-info="detail.fleetInfo.value"
            :defense-index="isShip ? detail.defenseIndex.value : undefined"
            @update:defense-index="(idx) => detail.setDefenseIndex(idx)"
          />
        </div>
      </div>
    </div>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="handleClose">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>

    <ItemPickerDialog
      v-if="editableParent && !(editableParent instanceof Enemy)"
      v-model:open="pickerOpen"
      :parent="editableParent"
      :slot-index="pickerSlot"
      :used-items="pickerUsedItems"
      @equip="handleEquipFromPicker"
    />
  </UiDialog>
</template>
