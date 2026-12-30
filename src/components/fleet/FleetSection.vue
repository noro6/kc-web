<script setup lang="ts">
import { cone, createEffect, fade, measureTarget, randomOrientation, range, scale } from 'party-js';
import { computed, nextTick, ref, shallowRef, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAnchor from '~icons/mdi/anchor';
import IconCamera from '~icons/mdi/camera';
import IconDatabaseSync from '~icons/mdi/database-sync';
import IconDotsHorizontal from '~icons/mdi/dots-horizontal';
import IconImageOutline from '~icons/mdi/image-outline';
import IconMinus from '~icons/mdi/minus';
import IconPencil from '~icons/mdi/pencil';
import IconPlus from '~icons/mdi/plus';
import IconRefreshAuto from '~icons/mdi/refresh-auto';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconWrench from '~icons/mdi/wrench';
import Const, { FLEET_TYPE } from '@/classes/const';
import Convert from '@/classes/convert';
import { syncFleetsAreaTag } from '@/classes/fleet/areaTagUpdater';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Optimizer from '@/classes/fleet/optimizer';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import Item from '@/classes/item/item';
import {
  createShipTray,
  replaceShipInFleet,
  swapFleetsInFleetInfo,
  swapShipsInFleetInfo,
  type ViewShip,
} from '@/composables/fleetMutations';
import { evaluateScoutWarnings, evaluateSpecialAttackWarnings } from '@/composables/fleetWarnings';
import { useItemPresetActions } from '@/composables/useItemPresetActions';
import { captureElement } from '@/lib/captureElement';
import { cloneShipForSlot } from '@/lib/shipClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useClipboardTrayStore } from '@/stores/clipboardTray';
import { useItemPresetTrayStore } from '@/stores/itemPresetTray';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import { UiButton, UiCard, UiNumberInput, UiPopover, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';
import AutoEquipDialog from './AutoEquipDialog.vue';
import FleetAreaTagDialog from './FleetAreaTagDialog.vue';
import FleetBulkUpdateDialog from './FleetBulkUpdateDialog.vue';
import type { FleetDetailTarget } from '@/composables/fleetFirepowerLogic';
import FleetDetailDialog from './FleetDetailDialog.vue';
import FleetImageExportPanel from './FleetImageExportPanel.vue';
import FleetInfoBar from './FleetInfoBar.vue';
import FleetNameDialog from './FleetNameDialog.vue';
import FleetUnitPanel from './FleetUnitPanel.vue';
import ShipPickerDialog from './ShipPickerDialog.vue';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), { showMinimize: false });
const emit = defineEmits<{ minimize: []; 'open-sync': [] }>();

const flowerImageUrl = assetUrl('img/util/flower.png');
let flowerImage: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  const img = new Image();
  img.src = flowerImageUrl;
  flowerImage = img;
}

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const clipboardTrayStore = useClipboardTrayStore();
const itemPresetTrayStore = useItemPresetTrayStore();
const itemPresetActions = useItemPresetActions();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const captureRef = ref<HTMLElement | null>(null);
const capturing = ref(false);
const isImageTab = ref(false);
// 一度開いた画像出力タブは破棄せず、選択内容と生成済み画像を保持する
const imageTabOpened = ref(false);
const mobileMenuOpen = ref(false);
const levelDraft = ref(120);
const levelPopoverOpen = ref(false);
const draggingTabIdx = ref(-1);

// Dialog states
const shipPickerOpen = ref(false);
const shipPickerBatchMax = ref(0);
const shipPickerTarget = ref<[number, number]>([0, 0]);
const shipPickerHint = shallowRef<{ flagshipMasterId: number; targetSlotIndex: number; fleetMasterIds: number[] } | undefined>(undefined);
let lastClickEvent: MouseEvent | undefined;

const itemPickerOpen = ref(false);
const itemPickerTarget = ref<[number, number, number]>([0, 0, 0]);
const itemPickerBatchMax = ref(0);

const autoEquipOpen = ref(false);
const autoEquipTarget = ref<[number, number]>([0, 0]);
const bulkDialogOpen = ref(false);
const areaTagOpen = ref(false);
const areaTagTarget = ref(0);
const nameDialogOpen = ref(false);
const nameTarget = ref(0);
const detailOpen = ref(false);
const detailTarget = ref<FleetDetailTarget | null>(null);

// 計算結果が書き戻されるインスタンスを確実に再評価するため getter toRef を使用
const fleetInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.fleetInfo;
});
const battleInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo;
});

const isNotJapanese = computed(() => locale.value !== 'ja');
const show12 = computed(() => settingStore.setting.isShow12Ships);
const isShipView2Line = computed(() => settingStore.setting.isShipView2Line);
const isShow12 = computed(() => show12.value && fleetInfo.value.isUnion);
// 12隻表示では随伴艦隊のタブを隠すため、主力艦隊のタブに寄せて表示する
const activeIndex = computed(() => (isShow12.value && fleetInfo.value.mainFleetIndex === 1 ? 0 : fleetInfo.value.mainFleetIndex));
const isUnionAllEmpty = computed(() => (
  (fleetInfo.value.unionFleet?.ships ?? []).every((v) => v.isEmpty || v.isTray)
));

const fleetTypeOptions = computed(() => [
  { value: String(FLEET_TYPE.SINGLE), label: t('Fleet.通常艦隊') },
  { value: String(FLEET_TYPE.CTF), label: t('Fleet.空母機動部隊') },
  { value: String(FLEET_TYPE.STF), label: t('Fleet.水上打撃部隊') },
  { value: String(FLEET_TYPE.TCF), label: t('Fleet.輸送護衛部隊') },
]);

const formationOptions = computed(() => Const.FORMATIONS.map((f) => ({
  value: String(f.value),
  label: isNotJapanese.value ? t(`Common.${f.text}`) : f.text,
})));

const scoutWarning = computed(() => evaluateScoutWarnings(fleetInfo.value, battleInfo.value));
const spWarnings = computed(() => evaluateSpecialAttackWarnings(fleetInfo.value.fleets));
const unionErrors = computed(() => {
  if (!fleetInfo.value.mainFleet.isUnion) return [];
  return FleetInfo.getUnionError(fleetInfo.value.fleetType, fleetInfo.value.mainFleet.ships)
    .map((group) => group.map((v) => t(`Fleet.${v.text}`, { name: t(`SType.${v.type}`), x: v.value })).join(' '));
});

const itemPickerParent = computed(() => fleetInfo.value.fleets[itemPickerTarget.value[0]]?.ships[itemPickerTarget.value[1]] ?? null);
const autoEquipShip = computed(() => fleetInfo.value.fleets[autoEquipTarget.value[0]]?.ships[autoEquipTarget.value[1]] ?? null);
const areaTagFleet = computed(() => fleetInfo.value.fleets[areaTagTarget.value] ?? null);

function fleetTabLabel(idx: number): string {
  if (fleetInfo.value.isUnion && idx === 0 && isShow12.value) return t('Fleet.連合艦隊');
  if (fleetInfo.value.isUnion && idx === 0) return t('Fleet.主力艦隊');
  if (fleetInfo.value.isUnion && idx === 1) return t('Fleet.随伴艦隊');
  return fleetInfo.value.fleetNames[idx] || t('Fleet.第x艦隊', { number: idx + 1 });
}

function canEditName(idx: number): boolean {
  if (isImageTab.value || idx !== activeIndex.value) return false;
  return !(fleetInfo.value.isUnion && (idx === 0 || idx === 1));
}

function spWarningText(kind: string): string {
  if (kind === 'sub4') return t('Fleet.潜水艦隊攻撃4隻配置警告');
  if (kind === 'sub') return t('Fleet.潜水艦隊攻撃配置警告');
  if (kind === 'bbSurface') return t('Fleet.戦艦特殊砲撃水上艦不足警告');
  return '';
}

function setViewLine(is2Line: boolean): void {
  void settingStore.patchSetting({ isShipView2Line: is2Line });
}

function commitFleetInfo(next: FleetInfo, recordHistory = true): void {
  void airCalcStore.updateFleet(next, { recordHistory });
}

function updateFleetAt(fleetIdx: number, nextFleet: Fleet): void {
  const current = airCalcStore.calcManager.fleetInfo;
  const fleets = current.fleets.slice();
  fleets[fleetIdx] = nextFleet;
  commitFleetInfo(new FleetInfo({ info: current, fleets }));
}

function updateShipAt(fleetIdx: number, shipIdx: number, updater: (s: Ship) => Ship): void {
  const current = airCalcStore.calcManager.fleetInfo;
  const fleet = current.fleets[fleetIdx];
  const ship = fleet?.ships[shipIdx];
  if (!fleet || !ship) return;
  const ships = fleet.ships.slice();
  ships[shipIdx] = updater(ship);
  const fleets = current.fleets.slice();
  fleets[fleetIdx] = new Fleet({ fleet, ships });
  commitFleetInfo(new FleetInfo({ info: current, fleets }));
}

function selectTab(idx: number): void {
  isImageTab.value = false;
  if (idx === fleetInfo.value.mainFleetIndex) return;
  commitFleetInfo(new FleetInfo({ info: fleetInfo.value, mainFleetIndex: idx }), false);
}

function openImageTab(): void {
  imageTabOpened.value = true;
  isImageTab.value = true;
}

function onFleetTypeChange(val: string): void {
  const fleetType = Number(val);
  const isUnion = fleetType !== FLEET_TYPE.SINGLE;
  const mainFleetIndex = show12.value && isUnion && activeIndex.value === 1 ? 0 : activeIndex.value;
  commitFleetInfo(new FleetInfo({ info: fleetInfo.value, fleetType, isUnion, mainFleetIndex }));
}

function onShow12Change(val: boolean): void {
  void settingStore.patchSetting({ isShow12Ships: val });
  if (val && fleetInfo.value.isUnion && activeIndex.value === 1) {
    commitFleetInfo(new FleetInfo({ info: fleetInfo.value, mainFleetIndex: 0 }), false);
  }
}

function onLevelMenuChange(open: boolean): void {
  levelPopoverOpen.value = open;
  if (open) {
    levelDraft.value = fleetInfo.value.admiralLevel;
  } else {
    const lv = levelDraft.value;
    if (lv !== fleetInfo.value.admiralLevel) {
      commitFleetInfo(new FleetInfo({ info: fleetInfo.value, admiralLevel: lv }));
    }
    void settingStore.patchSetting({ admiralLevel: lv });
  }
}

function addFleet(): void {
  const current = airCalcStore.calcManager.fleetInfo;
  commitFleetInfo(new FleetInfo({ info: current, fleets: [...current.fleets, new Fleet()] }));
}

function removeFleet(idx: number): void {
  const current = airCalcStore.calcManager.fleetInfo;
  const fleets = current.fleets.filter((_, i) => i !== idx);
  const fleetNames = current.fleetNames.filter((_, i) => i !== idx);
  commitFleetInfo(new FleetInfo({ info: current, fleets, fleetNames, mainFleetIndex: Math.max(0, idx - 1) }));
}

function optimizeFighters(): void {
  const current = airCalcStore.calcManager.fleetInfo;
  const fleet = current.fleets[current.mainFleetIndex];
  if (!fleet) return;
  const nextShips = Optimizer.getOptimizedFighterFleet(fleet.ships);
  updateFleetAt(current.mainFleetIndex, new Fleet({ fleet, ships: nextShips }));
}

function resetAllFleets(): void {
  isImageTab.value = false;
  commitFleetInfo(new FleetInfo());
}

// Ship / Item pickers
function openShipPicker(fleetIdx: number, shipIdx: number, event: MouseEvent): void {
  shipPickerTarget.value = [fleetIdx, shipIdx];
  shipPickerBatchMax.value = 0;
  lastClickEvent = event;
  const fleet = fleetInfo.value.fleets[fleetIdx];
  const flagship = fleet?.ships[0];
  shipPickerHint.value = fleet ? {
    flagshipMasterId: flagship && !flagship.isEmpty && flagship.data.id > 0 ? flagship.data.id : 0,
    targetSlotIndex: shipIdx,
    fleetMasterIds: fleet.ships.map((s) => (!s.isEmpty && s.data.id > 0 ? s.data.id : 0)),
  } : undefined;
  shipPickerOpen.value = true;
}

function openBatchShipPicker(fleetIdx: number): void {
  shipPickerTarget.value = [fleetIdx, 0];
  shipPickerBatchMax.value = fleetInfo.value.fleets[fleetIdx]?.ships.length ?? 6;
  shipPickerHint.value = undefined;
  shipPickerOpen.value = true;
}

async function triggerFlowerEffect(fleetIdx: number, shipIdx: number, fallbackEvent?: MouseEvent): Promise<void> {
  await nextTick();
  if (typeof requestAnimationFrame === 'function') {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
  const portraitEl = captureRef.value?.querySelector<HTMLElement>(`[data-ship-portrait="${fleetIdx}-${shipIdx}"]`);
  const rect = portraitEl?.getBoundingClientRect();
  const origin = portraitEl && rect && rect.width > 0 && rect.height > 0
    ? measureTarget(portraitEl).origin
    : fallbackEvent
      ? { x: window.scrollX + fallbackEvent.clientX, y: window.scrollY + fallbackEvent.clientY }
      : null;
  if (!origin) return;
  try {
    createEffect({
      origin,
      schedule: { bursts: [{ count: 14 }] },
      particleInit: {
        velocity: cone(0, 180, range(100, 200)),
        orientation: randomOrientation({ x: 0, y: 0, z: 1 }),
        angularVelocity: { x: 0, y: 0, z: 200 },
        size: range(16, 32),
        color: '#ffffff',
        shape: {
          type: 'image',
          image: flowerImage && flowerImage.naturalWidth > 0 ? flowerImage : flowerImageUrl,
        },
        lifetime: 1.2,
      },
      behaviors: [scale(0.36, 0.36), fade(0, 0.6)],
      lighting: null,
    });
  } catch { /* ignore */ }
}

function handleSelectShip(vs: ViewShip, event?: MouseEvent): void {
  const [fleetIdx, shipIdx] = shipPickerTarget.value;
  const fleet = airCalcStore.calcManager.fleetInfo.fleets[fleetIdx];
  if (!fleet) return;
  updateFleetAt(fleetIdx, replaceShipInFleet(fleet, shipIdx, vs));
  if (vs.ship.id === 975) {
    void triggerFlowerEffect(fleetIdx, shipIdx, event ?? lastClickEvent);
  }
  if (settingStore.setting.autoEquipOnPlace) {
    autoEquipTarget.value = [fleetIdx, shipIdx];
    autoEquipOpen.value = true;
  }
}

function handleBatchSelectShips(list: ViewShip[]): void {
  const [fleetIdx] = shipPickerTarget.value;
  let fleet = airCalcStore.calcManager.fleetInfo.fleets[fleetIdx];
  if (!fleet) return;
  const count = fleet.ships.length;
  const flowerIndices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const picked = list[i];
    if (picked?.ship.id) {
      fleet = replaceShipInFleet(fleet, i, picked);
      if (picked.ship.id === 975) flowerIndices.push(i);
    } else {
      const ships = fleet.ships.slice();
      ships[i] = new Ship();
      fleet = new Fleet({ fleet, ships });
    }
  }
  updateFleetAt(fleetIdx, fleet);
  for (const shipIdx of flowerIndices) {
    void triggerFlowerEffect(fleetIdx, shipIdx);
  }
}

function openSlotPicker(fleetIdx: number, shipIdx: number, slotIdx: number): void {
  itemPickerTarget.value = [fleetIdx, shipIdx, slotIdx];
  itemPickerBatchMax.value = 0;
  itemPickerOpen.value = true;
}

function openBatchItemPicker(fleetIdx: number, shipIdx: number): void {
  const ship = fleetInfo.value.fleets[fleetIdx]?.ships[shipIdx];
  if (!ship) return;
  itemPickerTarget.value = [fleetIdx, shipIdx, 0];
  itemPickerBatchMax.value = ship.data.slotCount + 1;
  itemPickerOpen.value = true;
}

function handleEquipItem(item: Item): void {
  const [fleetIdx, shipIdx, slotIdx] = itemPickerTarget.value;
  const init = settingStore.setting.planeInitialLevels;
  updateShipAt(fleetIdx, shipIdx, (s) => s.putItem(item, slotIdx, init));
}

function handleBatchEquipItems(items: Item[]): void {
  const [fleetIdx, shipIdx] = itemPickerTarget.value;
  const init = settingStore.setting.planeInitialLevels;
  updateShipAt(fleetIdx, shipIdx, (orig) => {
    let ship = orig;
    for (let slot = 0; slot < ship.items.length; slot += 1) {
      const picked = items[slot];
      ship = ship.putItem(
        picked && ShipValidation.isValidItem(ship.data, picked.data, slot) ? picked : new Item(),
        slot,
        init,
      );
    }
    const ex = items[ship.data.slotCount];
    ship = ship.putItem(
      ex && ShipValidation.isValidItem(ship.data, ex.data, Const.EXPAND_SLOT_INDEX, ex.remodel) ? ex : new Item(),
      Const.EXPAND_SLOT_INDEX,
      init,
    );
    return ship;
  });
}

function handleUpdateSlot(fleetIdx: number, shipIdx: number, slotIdx: number, item: Item): void {
  updateShipAt(fleetIdx, shipIdx, (ship) => {
    if (slotIdx === Const.EXPAND_SLOT_INDEX) return new Ship({ ship, exItem: item });
    const items = ship.items.slice();
    items[slotIdx] = item;
    return new Ship({ ship, items });
  });
}

function handleSwapShip(ff: number, fs: number, tf: number, ts: number): void {
  commitFleetInfo(swapShipsInFleetInfo(airCalcStore.calcManager.fleetInfo, ff, fs, tf, ts));
}

watch(() => clipboardTrayStore.fleetDeployedRevision, () => {
  isImageTab.value = false;
});

function handleOpenShipClipboard(fleetIdx: number, shipIdx: number): void {
  clipboardTrayStore.openShipTab({ fleetIndex: fleetIdx, shipIndex: shipIdx });
}

function handleRestoreShipFromClipboard(fleetIdx: number, shipIdx: number, source: Ship): void {
  updateShipAt(fleetIdx, shipIdx, (orig) => cloneShipForSlot(source, orig.isEscort));
}

function handleOpenFleetClipboard(fleetIdx: number): void {
  clipboardTrayStore.openFleetTab(fleetIdx);
}

function handleAreaTagUpdated(idx: number, updated: Fleet, fleetChanged: boolean, ids: number[]): void {
  const current = airCalcStore.calcManager.fleetInfo;
  const base = current.fleets.slice();
  if (fleetChanged) base[idx] = updated;
  const synced = syncFleetsAreaTag(base, stockStore.shipStock, ids, idx, masterStore.ships);
  if (!fleetChanged && !synced.changed) return;
  commitFleetInfo(new FleetInfo({ info: current, fleets: synced.fleets }));
}

function handleCommitName(nextName: string): void {
  const idx = nameTarget.value;
  const current = airCalcStore.calcManager.fleetInfo;
  if ((current.fleetNames[idx] ?? '') === nextName) return;
  const fleetNames = current.fleetNames.slice();
  while (fleetNames.length < current.fleets.length) fleetNames.push('');
  fleetNames[idx] = nextName;
  commitFleetInfo(new FleetInfo({ info: current, fleetNames }));
}

function onTabDrop(toIdx: number): void {
  const fromIdx = draggingTabIdx.value;
  draggingTabIdx.value = -1;
  if (fromIdx < 0 || fromIdx === toIdx) return;
  commitFleetInfo(swapFleetsInFleetInfo(airCalcStore.calcManager.fleetInfo, fromIdx, toIdx, isShow12.value));
}

async function captureFleet(): Promise<void> {
  if (!captureRef.value) return;
  capturing.value = true;
  await nextTick();
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  try {
    const canvas = await captureElement(captureRef.value);
    const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpg';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `fleet_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
    link.click();
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.エラーが発生しました。'), 'error');
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5">
        <div class="flex shrink-0 items-center gap-1.5">
          <IconAnchor class="h-3.5 w-3.5 text-accent" />
          <h3 class="text-xs font-semibold text-text-primary">{{ t('Fleet.自艦隊') }}</h3>
        </div>

        <div class="hidden h-3.5 w-px bg-border-subtle sm:block"></div>

        <div class="w-36">
          <UiSelect
            :model-value="String(fleetInfo.fleetType)"
            :options="fleetTypeOptions"
            class="h-7 text-[11px]"
            @update:model-value="onFleetTypeChange"
          />
        </div>

        <div class="hidden w-24 sm:block">
          <UiSelect
            :model-value="String(fleetInfo.mainFleet.formation)"
            :options="formationOptions"
            class="h-7 text-[11px]"
            @update:model-value="(v) => airCalcStore.changeFormation(Number(v))"
          />
        </div>

        <UiPopover :open="levelPopoverOpen" align="start" side="bottom" class="w-40 p-2.5" @update:open="onLevelMenuChange">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-elevated px-2 text-[11px] transition-colors hover:border-border-strong tabular-nums"
            >
              <span class="text-[10px] text-text-muted">{{ t('Fleet.司令部Lv') }}</span>
              <strong class="text-text-primary">{{ fleetInfo.admiralLevel }}</strong>
            </button>
          </template>
          <div class="flex flex-col gap-1.5 text-xs">
            <span class="text-[10px] text-text-muted">{{ t('Fleet.司令部Lv') }}</span>
            <UiNumberInput v-model="levelDraft" :min="1" :max="120" class="h-7 text-right text-xs tabular-nums" @keydown.enter="onLevelMenuChange(false)" />
          </div>
        </UiPopover>

        <div v-if="fleetInfo.isUnion" class="hidden sm:inline-flex">
          <UiSwitch :model-value="show12" :label="t('Fleet.12隻表示')" @update:model-value="onShow12Change" />
        </div>
      </div>
    </template>

    <template #actions>
      <div class="hidden items-center gap-0.5 sm:flex">
        <UiTooltip :text="t('Fleet.現在の登録情報に置き換え')" side="bottom"><UiButton variant="ghost" size="icon" @click="emit('open-sync')"><IconDatabaseSync class="h-4 w-4" /></UiButton></UiTooltip>
        <UiTooltip :text="t('Fleet.戦闘機スロットを最適化')" side="bottom"><UiButton variant="ghost" size="icon" @click="optimizeFighters"><IconRefreshAuto class="h-4 w-4" /></UiButton></UiTooltip>
        <UiTooltip :text="t('Common.一括設定')" side="bottom"><UiButton variant="ghost" size="icon" @click="bulkDialogOpen = true"><IconWrench class="h-4 w-4" /></UiButton></UiTooltip>
        <UiTooltip :text="t('Fleet.全艦隊リセット')" side="bottom"><UiButton variant="ghost" size="icon" @click="resetAllFleets"><IconTrashCanOutline class="h-4 w-4" /></UiButton></UiTooltip>
        <UiTooltip :text="t('Common.スクリーンショットを保存')" side="bottom"><UiButton variant="ghost" size="icon" :disabled="isImageTab" @click="captureFleet"><IconCamera class="h-4 w-4" /></UiButton></UiTooltip>
        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom"><UiButton variant="ghost" size="icon" @click="emit('minimize')"><IconMinus class="h-4 w-4" /></UiButton></UiTooltip>
      </div>
      <div class="flex items-center sm:hidden">
        <UiPopover v-model:open="mobileMenuOpen" align="end" side="bottom" class="w-48 p-1">
          <template #trigger><UiButton variant="ghost" size="icon"><IconDotsHorizontal class="h-4 w-4" /></UiButton></template>
          <div class="flex flex-col text-xs">
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; emit('open-sync')"><IconDatabaseSync class="h-4 w-4" />{{ t('Fleet.現在の登録情報に置き換え') }}</button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; optimizeFighters()"><IconRefreshAuto class="h-4 w-4" />{{ t('Fleet.戦闘機スロットを最適化') }}</button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; bulkDialogOpen = true"><IconWrench class="h-4 w-4" />{{ t('Common.一括設定') }}</button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; resetAllFleets()"><IconTrashCanOutline class="h-4 w-4" />{{ t('Fleet.全艦隊リセット') }}</button>
            <button v-if="!isImageTab" type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; captureFleet()"><IconCamera class="h-4 w-4" />{{ t('Common.スクリーンショットを保存') }}</button>
            <button v-if="props.showMinimize" type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-subtle" @click="mobileMenuOpen = false; emit('minimize')"><IconMinus class="h-4 w-4" />{{ t('Common.最小化') }}</button>
          </div>
        </UiPopover>
      </div>
    </template>

    <div class="@container/fleet-section">
      <!-- Fleet Tabs & View Switcher -->
      <div class="mb-2 flex flex-wrap items-center gap-1 border-b border-border-subtle pb-1.5">
        <template v-for="(_, idx) in fleetInfo.fleets" :key="idx">
          <div
            v-show="!isShow12 || idx !== 1"
            :draggable="!isImageTab && idx === activeIndex"
            class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors"
            :class="!isImageTab && idx === activeIndex ? 'border-accent/60 bg-accent-soft text-text-primary' : 'border-border-subtle bg-elevated/55 text-text-secondary hover:border-border-strong hover:bg-subtle hover:text-text-primary'"
            @click="selectTab(idx)"
            @dragstart="draggingTabIdx = idx"
            @dragover.prevent
            @drop.prevent="onTabDrop(idx)"
            @dragend="draggingTabIdx = -1"
          >
            <span class="max-w-28 truncate">{{ fleetTabLabel(idx) }}</span>
            <button v-if="canEditName(idx)" type="button" class="cursor-pointer opacity-60 hover:opacity-100" :title="t('Fleet.艦隊名を編集')" @click.stop="nameTarget = idx; nameDialogOpen = true">
              <IconPencil class="h-3 w-3" />
            </button>
          </div>
        </template>

        <UiButton v-if="fleetInfo.fleets.length < 28" variant="ghost" size="sm" class="h-7 px-2 text-[11px] text-text-muted" @click="addFleet">
          <IconPlus class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊追加') }}</span>
        </UiButton>

        <div class="ml-auto flex items-center gap-1.5">
          <div
            v-if="!isImageTab"
            class="hidden items-center rounded-md border border-border-subtle bg-subtle p-0.5 @[1050px]/fleet-section:inline-flex"
          >
            <button
              type="button"
              class="h-6 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors"
              :class="isShipView2Line ? 'bg-surface text-text-primary shadow-xs' : 'text-text-muted hover:text-text-primary'"
              @click="setViewLine(true)"
            >
              {{ t('Fleet.x列', { number: 2 }) }}
            </button>
            <button
              type="button"
              class="h-6 cursor-pointer rounded px-2 text-[11px] font-medium transition-colors"
              :class="!isShipView2Line ? 'bg-surface text-text-primary shadow-xs' : 'text-text-muted hover:text-text-primary'"
              @click="setViewLine(false)"
            >
              {{ t('Fleet.x列', { number: 3 }) }}
            </button>
          </div>

          <button
            type="button"
            class="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors"
            :class="isImageTab ? 'border-accent/60 bg-accent-soft text-text-primary' : 'border-border-subtle bg-elevated/55 text-text-secondary hover:border-border-strong hover:bg-subtle hover:text-text-primary'"
            @click="openImageTab"
          >
            <IconImageOutline class="h-3.5 w-3.5" />
            <span>{{ t('Fleet.画像出力') }}</span>
          </button>
        </div>
      </div>

      <!-- Warnings -->
      <div v-if="!isImageTab && (scoutWarning.losRequired || scoutWarning.arScoreBorder)" class="mb-2 flex flex-col gap-1">
        <div v-if="scoutWarning.losRequired" class="rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1 text-[11px] text-status-warning">
          {{ t('Fleet.索敵値が不足している可能性があります。', { LoS: scoutWarning.losRequired, num: scoutWarning.coefficient }) }}
        </div>
        <div v-if="scoutWarning.arScoreBorder" class="rounded-md border border-status-info/60 bg-status-info-soft px-2.5 py-1 text-[11px] text-status-info">
          {{ t('Fleet.航空偵察', { score: Math.floor(10 * scoutWarning.arScore) / 10, required: scoutWarning.arScoreBorder, success: scoutWarning.arScoreBorder * 2.2 }) }}
        </div>
      </div>

      <!-- Image export panel -->
      <FleetImageExportPanel v-if="imageTabOpened" v-show="isImageTab" />

      <!-- Active fleet panel(s) -->
      <div v-if="!isImageTab" ref="captureRef" :class="capturing ? (settingStore.setting.isShipView2Line ? 'w-[54rem] bg-surface p-3' : 'w-[75rem] bg-surface p-3') : ''">
        <template v-if="isShow12 && activeIndex === 0">
          <!-- Combined KPI summary (rendered once at top) -->
          <FleetInfoBar
            v-if="fleetInfo.unionFleet && !isUnionAllEmpty"
            class="mb-2"
            :fleet="fleetInfo.unionFleet"
            :index="0"
            :is-union="true"
            :union-fleet="fleetInfo.unionFleet"
            :admiral-lv="fleetInfo.admiralLevel"
            :combined-summary="true"
            :capturing="capturing"
            @open-detail="() => { detailTarget = { kind: 'union' }; detailOpen = true; }"
          />

          <div v-if="unionErrors[0] || spWarnings[0]" class="mb-1 flex flex-wrap items-center gap-1.5">
            <span v-if="unionErrors[0]" class="rounded border border-status-danger/60 bg-status-danger-soft px-2 py-0.5 text-[11px] text-status-danger">{{ unionErrors[0] }}</span>
            <span v-if="spWarnings[0]" class="rounded border border-status-warning/60 bg-status-warning-soft px-2 py-0.5 text-[11px] text-status-warning">{{ spWarningText(spWarnings[0]) }}</span>
          </div>
          <FleetUnitPanel
            :fleet="fleetInfo.fleets[0]" :index="0" :is-union="true" :union-fleet="fleetInfo.unionFleet" :admiral-lv="fleetInfo.admiralLevel"
            :hide-info-bar="true" :section-label="t('Fleet.主力艦隊')" section-tone="main" :show-unit-air-power="true" :capturing="capturing"
            @update:fleet="(f) => updateFleetAt(0, f)" @remove-fleet="removeFleet(0)"
            @select-ship="(si, e) => openShipPicker(0, si, e)" @open-batch-ship="openBatchShipPicker(0)"
            @open-temp-fleet="handleOpenFleetClipboard(0)" @open-area-tag="areaTagTarget = 0; areaTagOpen = true"
            @open-detail="() => { detailTarget = { kind: 'fleet', fleetIndex: 0 }; detailOpen = true; }"
            @select-slot="(si, sl) => openSlotPicker(0, si, sl)" @remove-slot="(si, sl) => handleUpdateSlot(0, si, sl, new Item())"
            @update-slot="(si, sl, it) => handleUpdateSlot(0, si, sl, it)" @open-batch-item="(si) => openBatchItemPicker(0, si)"
            @open-auto-equip="(si) => { autoEquipTarget = [0, si]; autoEquipOpen = true; }"
            @open-ship-clipboard="(si) => handleOpenShipClipboard(0, si)"
            @restore-ship-clipboard="(si, s) => handleRestoreShipFromClipboard(0, si, s)"
            @open-preset="(si) => itemPresetTrayStore.openForShip(0, si)"
            @drop-preset="(si, preset) => itemPresetActions.deployUserPresetToShip(0, si, preset)"
            @create-tray="(si) => updateShipAt(0, si, () => createShipTray())" @swap-ship="handleSwapShip"
          />

          <div class="my-2.5 h-px bg-border-subtle"></div>

          <div v-if="unionErrors[1] || spWarnings[1]" class="mb-1 flex flex-wrap items-center gap-1.5">
            <span v-if="unionErrors[1]" class="rounded border border-status-danger/60 bg-status-danger-soft px-2 py-0.5 text-[11px] text-status-danger">{{ unionErrors[1] }}</span>
            <span v-if="spWarnings[1]" class="rounded border border-status-warning/60 bg-status-warning-soft px-2 py-0.5 text-[11px] text-status-warning">{{ spWarningText(spWarnings[1]) }}</span>
          </div>
          <FleetUnitPanel
            :fleet="fleetInfo.fleets[1]" :index="1" :is-union="true" :union-fleet="fleetInfo.unionFleet" :admiral-lv="fleetInfo.admiralLevel"
            :hide-info-bar="true" :section-label="t('Fleet.随伴艦隊')" section-tone="escort" :show-unit-air-power="true" :capturing="capturing"
            @update:fleet="(f) => updateFleetAt(1, f)" @remove-fleet="removeFleet(1)"
            @select-ship="(si, e) => openShipPicker(1, si, e)" @open-batch-ship="openBatchShipPicker(1)"
            @open-temp-fleet="handleOpenFleetClipboard(1)" @open-area-tag="areaTagTarget = 1; areaTagOpen = true"
            @open-detail="() => { detailTarget = { kind: 'fleet', fleetIndex: 1 }; detailOpen = true; }"
            @select-slot="(si, sl) => openSlotPicker(1, si, sl)" @remove-slot="(si, sl) => handleUpdateSlot(1, si, sl, new Item())"
            @update-slot="(si, sl, it) => handleUpdateSlot(1, si, sl, it)" @open-batch-item="(si) => openBatchItemPicker(1, si)"
            @open-auto-equip="(si) => { autoEquipTarget = [1, si]; autoEquipOpen = true; }"
            @open-ship-clipboard="(si) => handleOpenShipClipboard(1, si)"
            @restore-ship-clipboard="(si, s) => handleRestoreShipFromClipboard(1, si, s)"
            @open-preset="(si) => itemPresetTrayStore.openForShip(1, si)"
            @drop-preset="(si, preset) => itemPresetActions.deployUserPresetToShip(1, si, preset)"
            @create-tray="(si) => updateShipAt(1, si, () => createShipTray())" @swap-ship="handleSwapShip"
          />
        </template>

        <template v-else-if="fleetInfo.fleets[activeIndex]">
          <div v-if="unionErrors[activeIndex] || spWarnings[activeIndex]" class="mb-1 flex flex-col gap-1">
            <div v-if="unionErrors[activeIndex]" class="rounded border border-status-danger/60 bg-status-danger-soft px-2 py-1 text-[11px] text-status-danger">{{ unionErrors[activeIndex] }}</div>
            <div v-if="spWarnings[activeIndex]" class="rounded border border-status-warning/60 bg-status-warning-soft px-2 py-1 text-[11px] text-status-warning">{{ spWarningText(spWarnings[activeIndex]) }}</div>
          </div>
          <FleetUnitPanel
            :fleet="fleetInfo.fleets[activeIndex]" :index="activeIndex" :is-union="fleetInfo.isUnion" :union-fleet="fleetInfo.unionFleet" :admiral-lv="fleetInfo.admiralLevel" :capturing="capturing"
            @update:fleet="(f) => updateFleetAt(activeIndex, f)" @remove-fleet="removeFleet(activeIndex)"
            @select-ship="(si, e) => openShipPicker(activeIndex, si, e)" @open-batch-ship="openBatchShipPicker(activeIndex)"
            @open-temp-fleet="handleOpenFleetClipboard(activeIndex)" @open-area-tag="areaTagTarget = activeIndex; areaTagOpen = true"
            @open-detail="() => { detailTarget = { kind: 'fleet', fleetIndex: activeIndex }; detailOpen = true; }"
            @select-slot="(si, sl) => openSlotPicker(activeIndex, si, sl)" @remove-slot="(si, sl) => handleUpdateSlot(activeIndex, si, sl, new Item())"
            @update-slot="(si, sl, it) => handleUpdateSlot(activeIndex, si, sl, it)" @open-batch-item="(si) => openBatchItemPicker(activeIndex, si)"
            @open-auto-equip="(si) => { autoEquipTarget = [activeIndex, si]; autoEquipOpen = true; }"
            @open-ship-clipboard="(si) => handleOpenShipClipboard(activeIndex, si)"
            @restore-ship-clipboard="(si, s) => handleRestoreShipFromClipboard(activeIndex, si, s)"
            @open-preset="(si) => itemPresetTrayStore.openForShip(activeIndex, si)"
            @drop-preset="(si, preset) => itemPresetActions.deployUserPresetToShip(activeIndex, si, preset)"
            @create-tray="(si) => updateShipAt(activeIndex, si, () => createShipTray())" @swap-ship="handleSwapShip"
          />
        </template>
      </div>
    </div>

    <!-- Dialogs -->
    <ShipPickerDialog v-model:open="shipPickerOpen" :batch-max="shipPickerBatchMax" :special-attack-hint="shipPickerHint" @select="handleSelectShip" @batch-select="handleBatchSelectShips" />
    <ItemPickerDialog v-model:open="itemPickerOpen" :parent="itemPickerParent" :slot-index="itemPickerTarget[2]" :batch-max="itemPickerBatchMax" @equip="handleEquipItem" @batch-equip="handleBatchEquipItems" />
    <AutoEquipDialog v-model:open="autoEquipOpen" :fleet-index="autoEquipTarget[0]" :ship-index="autoEquipTarget[1]" :ship="autoEquipShip" @apply="(fi, si, s) => updateShipAt(fi, si, () => s)" />
    <FleetBulkUpdateDialog v-model:open="bulkDialogOpen" :fleet-info="fleetInfo" @update="(next) => commitFleetInfo(next)" />
    <FleetAreaTagDialog v-model:open="areaTagOpen" :fleet="areaTagFleet" :fleet-index="areaTagTarget" @updated="handleAreaTagUpdated" />
    <FleetNameDialog v-model:open="nameDialogOpen" :initial-name="fleetInfo.fleetNames[nameTarget] ?? ''" @commit="handleCommitName" />
    <FleetDetailDialog v-model:open="detailOpen" :target="detailTarget" />
  </UiCard>
</template>
