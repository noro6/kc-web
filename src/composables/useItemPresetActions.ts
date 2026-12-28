import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import ItemPreset, { type ItemPresetScope, type OldItemPreset } from '@/classes/item/itemPreset';
import { expandItemPresetToShip } from '@/composables/fleetMutations';
import { collectUsedItemsFromCalcManager } from '@/composables/itemPickerFilter';
import {
  buildAvailableStockPool,
  buildItemMasterMap,
  buildShipAACIPresets,
  collectTargetUsedItems,
  evaluatePresetForTarget,
  expandItemPresetToAirbase,
  normalizePresetIds,
  reorderPresetsInVisibleGroup,
  type AACIPresetItem,
  type BuiltAACIPresets,
  type EvaluatedPreset,
} from '@/composables/itemPresetLogic';
import { useAirCalcStore } from '@/stores/airCalc';
import { useItemPresetTrayStore } from '@/stores/itemPresetTray';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';

export function useItemPresetActions() {
  const { t, locale } = useI18n();
  const airCalcStore = useAirCalcStore();
  const masterStore = useMasterStore();
  const stockStore = useStockStore();
  const settingStore = useSettingStore();
  const trayStore = useItemPresetTrayStore();
  const ui = useUiStore();

  // Vue 3.4+ 参照同値トラップ対策: getter toRef で calcRevision を購読
  const fleetInfo = toRef(() => {
    void airCalcStore.calcRevision;
    return airCalcStore.calcManager.fleetInfo;
  });
  const airbaseInfo = toRef(() => {
    void airCalcStore.calcRevision;
    return airCalcStore.calcManager.airbaseInfo;
  });
  const battleInfo = toRef(() => {
    void airCalcStore.calcRevision;
    return airCalcStore.calcManager.battleInfo;
  });

  const masterMap = computed(() => buildItemMasterMap(masterStore.items));
  const activeItemStock = computed(() => (
    stockStore.existsTempStock ? stockStore.tempItemStock : stockStore.itemStock
  ));
  const isShow12 = computed(() => settingStore.setting.isShow12Ships && fleetInfo.value.isUnion);

  function fleetTabLabel(idx: number): string {
    if (fleetInfo.value.isUnion && idx === 0 && isShow12.value) return t('Fleet.連合艦隊');
    if (fleetInfo.value.isUnion && idx === 0) return t('Fleet.主力艦隊');
    if (fleetInfo.value.isUnion && idx === 1) return t('Fleet.随伴艦隊');
    return fleetInfo.value.fleetNames[idx] || t('Fleet.第x艦隊', { number: idx + 1 });
  }

  const targetShip = computed<Ship | null>(() => {
    const tgt = trayStore.target;
    if (!tgt || tgt.kind !== 'ship') return null;
    const ship = fleetInfo.value.fleets[tgt.fleetIndex]?.ships[tgt.shipIndex] ?? null;
    if (!ship || ship.isEmpty || ship.isTray) return null;
    return ship;
  });

  const targetAirbase = computed<Airbase | null>(() => {
    const tgt = trayStore.target;
    if (!tgt || tgt.kind !== 'airbase') return null;
    return airbaseInfo.value.airbases[tgt.airbaseIndex] ?? null;
  });

  const targetObject = computed<Ship | Airbase | null>(() => targetShip.value ?? targetAirbase.value);

  const targetLabel = computed(() => {
    const tgt = trayStore.target;
    if (!tgt) return '';
    if (tgt.kind === 'ship') {
      if (!targetShip.value) return '';
      return `${fleetTabLabel(tgt.fleetIndex)} #${tgt.shipIndex + 1}`;
    }
    if (!targetAirbase.value) return '';
    return t('Airbase.第x航空隊', { number: tgt.airbaseIndex + 1 });
  });

  const targetHasItems = computed(() => {
    if (targetShip.value) {
      return targetShip.value.items.some((it) => it.data.id > 0) || targetShip.value.exItem.data.id > 0;
    }
    if (targetAirbase.value) {
      return targetAirbase.value.items.some((it) => it.data.id > 0);
    }
    return false;
  });

  const fleetShipsForQuickSwitch = computed(() => {
    const tgt = trayStore.target;
    if (!tgt || tgt.kind !== 'ship') return [];
    const fleet = fleetInfo.value.fleets[tgt.fleetIndex];
    if (!fleet) return [];
    return fleet.ships.map((ship, idx) => ({
      fleetIndex: tgt.fleetIndex,
      shipIndex: idx,
      ship,
      active: tgt.shipIndex === idx,
    }));
  });

  const airbases = computed(() => airbaseInfo.value.airbases);
  const isDefenseMode = computed(() => airbaseInfo.value.isDefense);

  const stockState = computed(() => {
    void airCalcStore.calcRevision;
    const usedItems = collectUsedItemsFromCalcManager(airCalcStore.calcManager);
    return buildAvailableStockPool(activeItemStock.value, usedItems, collectTargetUsedItems(targetObject.value));
  });

  const normalizedPresets = computed<ItemPreset[]>(() => {
    const raw = stockStore.itemPresets as (ItemPreset | OldItemPreset)[];
    return ItemPreset.convertOldItemPresets(raw);
  });

  const evaluatedPresets = computed<EvaluatedPreset[]>(() => (
    normalizedPresets.value.map((preset) => evaluatePresetForTarget({
      preset,
      target: targetObject.value,
      masterMap: masterMap.value,
      stockPool: stockState.value.pool,
      hasStock: stockState.value.hasStock,
      expandMode: trayStore.expandMode,
    }))
  ));

  const aaciPresets = computed<BuiltAACIPresets>(() => {
    if (!targetShip.value) {
      return { unique: [], generic: [] };
    }
    return buildShipAACIPresets({
      ship: targetShip.value,
      allItems: masterStore.items,
      stockPool: stockState.value.pool,
      hasStock: stockState.value.hasStock,
    });
  });

  const aaciTotalCount = computed(() => aaciPresets.value.unique.length + aaciPresets.value.generic.length);

  function buildPresetFromCurrentTarget(id: number, name: string): ItemPreset | null {
    const next = new ItemPreset();
    next.id = id;
    next.name = name;
    if (targetShip.value) {
      next.scope = 'ship';
      next.items = targetShip.value.items.map((it) => ({ id: it.data.id, remodel: it.remodel }));
      next.exItem = { id: targetShip.value.exItem.data.id, remodel: targetShip.value.exItem.remodel };
      return next;
    }
    if (targetAirbase.value) {
      next.scope = 'airbase';
      next.items = targetAirbase.value.items.map((it) => ({ id: it.data.id, remodel: it.remodel }));
      next.exItem = { id: 0, remodel: 0 };
      return next;
    }
    return null;
  }

  function createEmptyDraft(scope?: ItemPresetScope): ItemPreset {
    const resolvedScope: ItemPresetScope = scope ?? (trayStore.target?.kind === 'airbase' ? 'airbase' : 'ship');
    const draft = new ItemPreset();
    const maxId = normalizedPresets.value.reduce((m, p) => Math.max(m, p.id), 0);
    draft.id = maxId + 1;
    draft.name = locale.value !== 'ja' ? `${t('ItemList.プリセット')} ${draft.id}` : `装備プリセット${draft.id}`;
    draft.scope = resolvedScope;
    draft.items = Array.from({ length: 4 }, () => ({ id: 0, remodel: 0 }));
    draft.exItem = { id: 0, remodel: 0 };
    return draft;
  }

  async function persistPresets(nextList: ItemPreset[]): Promise<void> {
    await stockStore.updateItemPresets(normalizePresetIds(nextList));
  }

  async function createFromTarget(customName?: string): Promise<boolean> {
    if (!targetHasItems.value) return false;
    const maxId = normalizedPresets.value.reduce((m, p) => Math.max(m, p.id), 0);
    const defaultName = locale.value !== 'ja'
      ? `${t('ItemList.プリセット')} ${maxId + 1}`
      : `装備プリセット${maxId + 1}`;
    const preset = buildPresetFromCurrentTarget(maxId + 1, customName?.trim() || defaultName);
    if (!preset) return false;
    await persistPresets([...normalizedPresets.value, preset]);
    ui.notify(t('ItemList.保存しました。'), 'success');
    return true;
  }

  async function overwriteFromTarget(presetId: number): Promise<boolean> {
    if (!targetHasItems.value) return false;
    const list = normalizedPresets.value.slice();
    const idx = list.findIndex((p) => p.id === presetId);
    if (idx < 0) return false;
    const prev = list[idx];
    const updated = buildPresetFromCurrentTarget(prev.id, prev.name);
    if (!updated) return false;
    updated.pinned = prev.pinned;
    updated.memo = prev.memo;
    list[idx] = updated;
    await persistPresets(list);
    ui.notify(t('ItemList.保存しました。'), 'success');
    return true;
  }

  async function savePreset(draft: ItemPreset, isNew: boolean): Promise<void> {
    const list = normalizedPresets.value.slice();
    if (isNew) {
      list.push(draft);
    } else {
      const idx = list.findIndex((p) => p.id === draft.id);
      if (idx >= 0) {
        list[idx] = draft;
      } else {
        list.push(draft);
      }
    }
    await persistPresets(list);
    ui.notify(t('ItemList.保存しました。'), 'success');
  }

  async function duplicatePreset(presetId: number): Promise<void> {
    const list = normalizedPresets.value.slice();
    const idx = list.findIndex((p) => p.id === presetId);
    if (idx < 0) return;
    const source = list[idx];
    const copy = new ItemPreset();
    copy.id = list.length + 1;
    copy.name = `${source.name} (${t('UI.複製')})`;
    copy.items = source.items.map((it) => ({ id: it.id, remodel: it.remodel }));
    copy.exItem = { id: source.exItem.id, remodel: source.exItem.remodel };
    copy.scope = source.scope;
    copy.memo = source.memo;
    list.splice(idx + 1, 0, copy);
    await persistPresets(list);
    ui.notify(t('ItemList.保存しました。'), 'success');
  }

  async function togglePin(presetId: number): Promise<void> {
    const list = normalizedPresets.value.slice();
    const idx = list.findIndex((p) => p.id === presetId);
    if (idx < 0) return;
    const next = list[idx];
    next.pinned = !next.pinned;
    await persistPresets(list);
  }

  async function deletePreset(presetId: number): Promise<void> {
    const list = normalizedPresets.value.filter((p) => p.id !== presetId);
    await persistPresets(list);
    ui.notify(t('ItemList.削除しました。'), 'success');
  }

  async function reorderInVisibleGroup(visibleIds: number[], fromIdx: number, toIdx: number): Promise<void> {
    const next = reorderPresetsInVisibleGroup(normalizedPresets.value, visibleIds, fromIdx, toIdx);
    await stockStore.updateItemPresets(next);
  }

  function commitShipPreset(fleetIndex: number, shipIndex: number, preset: ItemPreset, forceStock: boolean): boolean {
    const current = airCalcStore.calcManager.fleetInfo;
    const fleet = current.fleets[fleetIndex];
    const ship = fleet?.ships[shipIndex];
    if (!fleet || !ship || ship.isEmpty || ship.isTray) return false;
    const init = settingStore.setting.planeInitialLevels;
    const nextShip = expandItemPresetToShip(ship, preset, masterStore.items, init, forceStock);
    const ships = fleet.ships.slice();
    ships[shipIndex] = nextShip;
    const fleets = current.fleets.slice();
    fleets[fleetIndex] = new Fleet({ fleet, ships });
    void airCalcStore.updateFleet(new FleetInfo({ info: current, fleets }));
    ui.notify(t('UI.プリセットを展開しました', { name: preset.name }), 'success');
    return true;
  }

  function commitAirbasePreset(airbaseIndex: number, preset: ItemPreset, forceStock: boolean): boolean {
    const current = airCalcStore.calcManager.airbaseInfo;
    const ab = current.airbases[airbaseIndex];
    if (!ab) return false;
    const init = settingStore.setting.planeInitialLevels;
    const lastBattle = Math.max(0, battleInfo.value.battleCount - 1);
    const nextAb = expandItemPresetToAirbase(
      new Airbase({ airbase: ab, items: ab.items.slice() }),
      preset,
      masterStore.items,
      init,
      current.isDefense,
      lastBattle,
      forceStock,
    );
    const nextAirbases = current.airbases.slice();
    nextAirbases[airbaseIndex] = nextAb;
    void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, airbases: nextAirbases }));
    ui.notify(t('UI.プリセットを展開しました', { name: preset.name }), 'success');
    return true;
  }

  function applyPresetToCurrentShip(preset: ItemPreset, forceStock: boolean): boolean {
    const tgt = trayStore.target;
    if (!tgt || tgt.kind !== 'ship') return false;
    return commitShipPreset(tgt.fleetIndex, tgt.shipIndex, preset, forceStock);
  }

  function applyPresetToCurrentAirbase(preset: ItemPreset, forceStock: boolean): boolean {
    const tgt = trayStore.target;
    if (!tgt || tgt.kind !== 'airbase') return false;
    return commitAirbasePreset(tgt.airbaseIndex, preset, forceStock);
  }

  /** D&D 等で任意の艦娘へプリセットを再評価して展開（stock_best 時の在庫消費を正確に反映） */
  function deployUserPresetToShip(
    fleetIndex: number,
    shipIndex: number,
    preset: ItemPreset,
    forceStock = false,
  ): boolean {
    const manager = airCalcStore.calcManager;
    const ship = manager.fleetInfo.fleets[fleetIndex]?.ships[shipIndex];
    if (!ship || ship.isEmpty || ship.isTray || ship.data.id <= 0) return false;

    const usedItems = collectUsedItemsFromCalcManager(manager);
    const { hasStock, pool } = buildAvailableStockPool(activeItemStock.value, usedItems, collectTargetUsedItems(ship));
    const evaluated = evaluatePresetForTarget({
      preset,
      target: ship,
      masterMap: masterMap.value,
      stockPool: pool,
      hasStock,
      expandMode: trayStore.expandMode,
    });
    if (evaluated.compatibilityLevel === 'incompatible') return false;
    const presetToApply = forceStock ? evaluated.forceResolvedPreset : evaluated.resolvedPreset;
    return commitShipPreset(fleetIndex, shipIndex, presetToApply, forceStock);
  }

  /** D&D 等で任意の基地航空隊へプリセットを再評価して展開 */
  function deployUserPresetToAirbase(
    airbaseIndex: number,
    preset: ItemPreset,
    forceStock = false,
  ): boolean {
    const manager = airCalcStore.calcManager;
    const ab = manager.airbaseInfo.airbases[airbaseIndex];
    if (!ab) return false;

    const usedItems = collectUsedItemsFromCalcManager(manager);
    const { hasStock, pool } = buildAvailableStockPool(activeItemStock.value, usedItems, collectTargetUsedItems(ab));
    const evaluated = evaluatePresetForTarget({
      preset,
      target: ab,
      masterMap: masterMap.value,
      stockPool: pool,
      hasStock,
      expandMode: trayStore.expandMode,
    });
    if (evaluated.compatibilityLevel === 'incompatible') return false;
    const presetToApply = forceStock ? evaluated.forceResolvedPreset : evaluated.resolvedPreset;
    return commitAirbasePreset(airbaseIndex, presetToApply, forceStock);
  }

  function expandUserPreset(evaluated: EvaluatedPreset, forceStock = false): boolean {
    const presetToApply = forceStock ? evaluated.forceResolvedPreset : evaluated.resolvedPreset;
    if (trayStore.target?.kind === 'ship') {
      return applyPresetToCurrentShip(presetToApply, forceStock);
    }
    if (trayStore.target?.kind === 'airbase') {
      return applyPresetToCurrentAirbase(presetToApply, forceStock);
    }
    return false;
  }

  function expandAACIPreset(aaci: AACIPresetItem, forceStock = false): boolean {
    return applyPresetToCurrentShip(aaci.preset, forceStock);
  }

  return {
    masterMap,
    hasStock: computed(() => stockState.value.hasStock),
    targetShip,
    targetAirbase,
    targetObject,
    targetLabel,
    targetHasItems,
    fleetShipsForQuickSwitch,
    airbases,
    isDefenseMode,
    normalizedPresets,
    evaluatedPresets,
    aaciPresets,
    aaciTotalCount,
    buildPresetFromCurrentTarget,
    createEmptyDraft,
    createFromTarget,
    overwriteFromTarget,
    savePreset,
    duplicatePreset,
    togglePin,
    deletePreset,
    reorderInVisibleGroup,
    expandUserPreset,
    expandAACIPreset,
    deployUserPresetToShip,
    deployUserPresetToAirbase,
  };
}
