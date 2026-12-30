<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconPlus from '~icons/mdi/plus';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { ViewShip } from '@/composables/shipPickerFilter';
import {
  buildCompareBoard,
  packCompareShips,
  type CompareCell,
} from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import ShipPickerDialog from '@/components/fleet/ShipPickerDialog.vue';
import { UiButton, UiNumberInput, UiSwitch } from '@/components/ui';

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+'];
const MAX_COMPARE_SHIPS = 6;

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const ships = shallowRef<Ship[]>(packCompareShips([], MAX_COMPARE_SHIPS));
const isDiffMode = ref(false);
const pickerOpen = ref(false);
const targetIndex = ref(0);
const isMobile = ref(false);

function updateViewport(): void {
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
});

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function getShipTypeName(ship: Ship): string {
  const found = Const.SHIP_TYPES_ALT3.find((v) => v.type === ship.data.type);
  return found ? t(`SType.${found.text}`) : '';
}

const enabledCount = computed(() => ships.value.filter((v) => !v.isEmpty).length);
const emptyIndex = computed(() => ships.value.findIndex((v) => v.isEmpty));

const columns = computed(() => {
  const cols = ships.value
    .map((ship, index) => ({ index, isAdd: ship.isEmpty }))
    .filter((c) => !c.isAdd);
  if (emptyIndex.value >= 0 && !isMobile.value) {
    cols.push({ index: emptyIndex.value, isAdd: true });
  }
  return cols;
});

const board = computed(() => buildCompareBoard(ships.value, isDiffMode.value, t, RANGE_TEXT));

function openPicker(index: number): void {
  targetIndex.value = index;
  pickerOpen.value = true;
}

function handleSelectShip(viewShip: ViewShip): void {
  const newShip = new Ship({
    master: viewShip.ship,
    slots: viewShip.slots,
    hp: viewShip.hp,
    level: viewShip.level,
    luck: viewShip.luck,
    asw: viewShip.asw + Ship.getStatusFromLevel(viewShip.level, viewShip.ship.maxAsw, viewShip.ship.minAsw),
  });
  const next = ships.value.slice();
  if (targetIndex.value < next.length) {
    next[targetIndex.value] = newShip;
  } else {
    next.push(newShip);
  }
  ships.value = packCompareShips(next, MAX_COMPARE_SHIPS);
}

function removeShip(index: number): void {
  const next = ships.value.slice();
  next[index] = new Ship();
  ships.value = packCompareShips(next, MAX_COMPARE_SHIPS);
  if (enabledCount.value < 2) {
    isDiffMode.value = false;
  }
}

function resetShips(): void {
  isDiffMode.value = false;
  ships.value = packCompareShips([], MAX_COMPARE_SHIPS);
}

function updateLevel(index: number, rawLevel: number): void {
  const level = Math.max(Math.min(Math.round(rawLevel), Const.MAX_LEVEL), 1);
  const next = ships.value.slice();
  const ship = next[index];
  if (!ship || ship.isEmpty) return;
  const asw = Ship.getStatusFromLevel(level, ship.data.maxAsw, ship.data.minAsw);
  next[index] = new Ship({ ship, level, asw: asw + ship.improveAsw });
  ships.value = next;
}

function valueColorClass(cell: CompareCell): string {
  if (cell.tone === 'up') return 'font-semibold text-status-success';
  if (cell.tone === 'down') return 'font-semibold text-status-danger';
  if (cell.tone === 'flat') return 'text-text-muted/60';
  if (cell.best) return 'font-semibold text-status-success';
  if (cell.worst) return 'text-status-danger';
  return 'text-text-primary';
}

function barColorClass(cell: CompareCell): string {
  if (cell.best) return 'bg-status-success';
  if (cell.worst) return 'bg-status-danger/80';
  if (cell.mid) return 'bg-text-muted/60';
  return 'bg-status-success/55';
}
</script>

<template>
  <div class="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-surface p-3">
    <div class="flex flex-wrap items-center gap-2">
      <UiSwitch
        v-model="isDiffMode"
        :disabled="enabledCount < 2"
        :label="t('Extra.差分表示')"
      />
      <div class="ml-auto flex items-center gap-1.5">
        <UiButton
          v-if="emptyIndex >= 0"
          variant="secondary"
          size="sm"
          class="sm:hidden"
          @click="openPicker(emptyIndex)"
        >
          <IconPlus class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦娘選択') }}</span>
        </UiButton>
        <UiButton variant="ghost" size="sm" @click="resetShips">
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.リセット') }}</span>
        </UiButton>
      </div>
    </div>

    <div class="overflow-x-auto rounded-lg border border-border-subtle">
      <table class="w-full min-w-[420px] table-fixed border-collapse text-xs">
        <colgroup>
          <col class="w-20 sm:w-24" />
          <col
            v-for="col in columns"
            :key="`col-${col.index}`"
            :class="col.isAdd ? 'w-36' : 'w-40 sm:w-52'"
          />
        </colgroup>
        <thead>
          <tr class="border-b border-border-subtle bg-surface">
            <th class="sticky left-0 z-20 bg-surface"></th>
            <th
              v-for="col in columns"
              :key="`head-${col.index}`"
              class="p-2 align-top font-normal"
              :class="isDiffMode && col.index === 0 && !col.isAdd ? 'border-b-2 border-status-success' : ''"
            >
              <button
                v-if="col.isAdd"
                type="button"
                class="flex min-h-[82px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong/70 text-xs font-medium text-text-secondary transition-colors hover:border-status-success/60 hover:bg-status-success-soft/30 hover:text-text-primary"
                @click="openPicker(col.index)"
              >
                <IconPlus class="h-4 w-4" />
                <span>{{ t('Fleet.艦娘選択') }}</span>
              </button>

              <div v-else class="flex flex-col gap-1">
                <button
                  type="button"
                  class="w-full max-w-[120px] cursor-pointer overflow-hidden rounded-xs transition-opacity hover:opacity-85"
                  @click="openPicker(col.index)"
                >
                  <img
                    :src="assetUrl(`img/ship/banner/${ships[col.index].data.id}.png`)"
                    :alt="getShipName(ships[col.index].data)"
                    class="block aspect-[4/1] w-full object-contain"
                  />
                </button>
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    class="min-w-0 flex-1 cursor-pointer truncate text-left text-xs font-medium text-text-primary hover:text-accent"
                    :title="getShipName(ships[col.index].data)"
                    @click="openPicker(col.index)"
                  >
                    {{ getShipName(ships[col.index].data) }}
                  </button>
                  <button
                    type="button"
                    class="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
                    @click="removeShip(col.index)"
                  >
                    <IconClose class="h-3.5 w-3.5" />
                  </button>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="hidden truncate text-[10.5px] text-text-muted sm:inline">
                    {{ getShipTypeName(ships[col.index]) }}
                  </span>
                  <span class="text-[10.5px] text-text-muted sm:ml-auto">Lv</span>
                  <UiNumberInput
                    :model-value="ships[col.index].level"
                    :min="1"
                    :max="Const.MAX_LEVEL"
                    class="h-6 w-16 px-1.5 text-right text-xs tabular-nums"
                    @update:model-value="(val) => updateLevel(col.index, val)"
                  />
                </div>
              </div>
            </th>
          </tr>
        </thead>

        <tbody v-if="enabledCount >= 2">
          <template v-for="section in board" :key="section.label">
            <tr class="border-b border-border-subtle bg-subtle/40">
              <th :colspan="columns.length + 1" class="px-2.5 py-1.5 text-left text-[11px] font-semibold text-text-secondary">
                <span class="sticky left-2.5">{{ section.label }}</span>
              </th>
            </tr>
            <tr
              v-for="row in section.rows"
              :key="row.key"
              class="group/row border-b border-border-subtle/60 transition-colors hover:bg-row-hover"
            >
              <th class="sticky left-0 z-10 whitespace-nowrap bg-surface px-2.5 py-1.5 text-left text-[11px] font-semibold text-text-secondary transition-colors group-hover/row:bg-row-hover">
                {{ row.label }}
              </th>
              <td
                v-for="col in columns"
                :key="`${row.key}-${col.index}`"
                class="px-2 py-1.5"
              >
                <div v-if="!col.isAdd" class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <span
                    class="shrink-0 text-left tabular-nums sm:text-right"
                    :class="[
                      row.kind === 'number' ? 'sm:w-10' : 'whitespace-nowrap',
                      valueColorClass(row.cells[col.index]),
                    ]"
                  >
                    {{ row.cells[col.index].text }}
                  </span>
                  <div v-if="row.kind === 'number'" class="h-1 flex-1 overflow-hidden rounded-full bg-border-subtle">
                    <div
                      class="h-full rounded-full transition-all"
                      :class="barColorClass(row.cells[col.index])"
                      :style="{ width: `${Math.min(100, row.cells[col.index].bar)}%` }"
                    ></div>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>

      <p v-if="enabledCount < 2" class="px-4 py-8 text-center text-xs text-text-muted">
        {{ t('Extra.比較には2隻以上選んでください') }}
      </p>
    </div>

    <ShipPickerDialog
      v-model:open="pickerOpen"
      :enabled-user-ship="false"
      @select="handleSelectShip"
    />
  </div>
</template>
