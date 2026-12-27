import { computed, toRef } from 'vue';
import { useI18n } from 'vue-i18n';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import { AB_MODE } from '@/classes/const';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import { cloneAirbaseItems } from '@/lib/airbaseClipboardStorage';
import { cloneShipsForFleet } from '@/lib/fleetClipboardStorage';
import { cloneShipForSlot } from '@/lib/shipClipboardStorage';
import { useAirCalcStore } from '@/stores/airCalc';
import { useAirbaseClipboardStore } from '@/stores/airbaseClipboard';
import { useClipboardTrayStore } from '@/stores/clipboardTray';
import { useFleetClipboardStore } from '@/stores/fleetClipboard';
import { useSettingStore } from '@/stores/setting';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import { useUiStore } from '@/stores/ui';

function isFleetEmpty(fleet: Fleet): boolean {
  return fleet.ships.every((s) => s.isEmpty || s.isTray || s.data.id <= 0);
}

function isAirbaseEmpty(airbase: Airbase): boolean {
  return airbase.items.every((item) => item.data.id <= 0);
}

export function useClipboardTrayActions() {
  const { t } = useI18n();
  const airCalcStore = useAirCalcStore();
  const settingStore = useSettingStore();
  const ui = useUiStore();
  const clipboardTrayStore = useClipboardTrayStore();
  const shipClipboardStore = useShipClipboardStore();
  const fleetClipboardStore = useFleetClipboardStore();
  const airbaseClipboardStore = useAirbaseClipboardStore();

  // 計算結果が書き戻されるインスタンスを確実に再評価するため getter toRef を使用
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

  const isShow12 = computed(() => settingStore.setting.isShow12Ships && fleetInfo.value.isUnion);
  const activeFleetIndex = computed(() => (
    isShow12.value && fleetInfo.value.mainFleetIndex === 1 ? 0 : fleetInfo.value.mainFleetIndex
  ));

  function fleetTabLabel(idx: number): string {
    if (fleetInfo.value.isUnion && idx === 0 && isShow12.value) return t('Fleet.連合艦隊');
    if (fleetInfo.value.isUnion && idx === 0) return t('Fleet.主力艦隊');
    if (fleetInfo.value.isUnion && idx === 1) return t('Fleet.随伴艦隊');
    return fleetInfo.value.fleetNames[idx] || t('Fleet.第x艦隊', { number: idx + 1 });
  }

  function updateFleetAt(fleetIdx: number, nextFleet: Fleet): void {
    const current = airCalcStore.calcManager.fleetInfo;
    const fleets = current.fleets.slice();
    fleets[fleetIdx] = nextFleet;
    void airCalcStore.updateFleet(new FleetInfo({ info: current, fleets }));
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
    void airCalcStore.updateFleet(new FleetInfo({ info: current, fleets }));
  }

  // --- Ship clipboard ---
  const trayTargetShip = computed(() => {
    const slot = shipClipboardStore.targetSlot;
    if (!slot) return null;
    const ship = fleetInfo.value.fleets[slot.fleetIndex]?.ships[slot.shipIndex] ?? null;
    if (!ship || ship.isEmpty || ship.isTray) return null;
    return ship;
  });

  const trayTargetShipLabel = computed(() => {
    const slot = shipClipboardStore.targetSlot;
    if (!slot || !trayTargetShip.value) return '';
    return `${fleetTabLabel(slot.fleetIndex)} #${slot.shipIndex + 1}`;
  });

  function addShipToClipboard(source: Ship): void {
    const result = shipClipboardStore.addShip(source);
    if (!result) return;
    const openAction = clipboardTrayStore.drawerOpen && clipboardTrayStore.activeTab === 'ship'
      ? undefined
      : {
        label: t('UI.開く'),
        onClick: () => clipboardTrayStore.openShipTab(),
      };
    if (result.status === 'added') {
      ui.notify(t('UI.艦娘をクリップボードに追加しました'), 'success', 3600, openAction);
    } else if (result.status === 'moved') {
      ui.notify(t('UI.クリップボードの先頭へ移動しました'), 'info', 3200, openAction);
    } else {
      ui.notify(t('UI.ピン留め済みの艦娘です'), 'info', 3200, openAction);
    }
  }

  function restoreShipFromClipboard(fleetIdx: number, shipIdx: number, source: Ship): void {
    updateShipAt(fleetIdx, shipIdx, (orig) => cloneShipForSlot(source, orig.isEscort));
  }

  function deployShipFromClipboard(source: Ship): void {
    const slot = shipClipboardStore.targetSlot;
    const slotShip = slot ? fleetInfo.value.fleets[slot.fleetIndex]?.ships[slot.shipIndex] : undefined;
    // 対象枠が装備置き場に変わっていたら上書きせず、通常の空き枠を探す
    if (slot && slotShip && !slotShip.isTray) {
      restoreShipFromClipboard(slot.fleetIndex, slot.shipIndex, source);
      return;
    }
    const targetFleetIndices = isShow12.value && activeFleetIndex.value === 0
      ? [0, 1]
      : [activeFleetIndex.value];
    for (let i = 0; i < targetFleetIndices.length; i += 1) {
      const fIdx = targetFleetIndices[i];
      const fleet = fleetInfo.value.fleets[fIdx];
      if (!fleet) continue;
      const emptyIdx = fleet.ships.findIndex((s) => s.isEmpty && !s.isTray);
      if (emptyIdx >= 0) {
        restoreShipFromClipboard(fIdx, emptyIdx, source);
        return;
      }
    }
    ui.notify(t('UI.空き枠がありません'), 'warning');
  }

  // --- Fleet clipboard ---
  const resolvedFleetClipboardTargetIndex = computed(() => {
    const idx = fleetClipboardStore.targetFleetIndex;
    if (idx === null || idx < 0 || idx >= fleetInfo.value.fleets.length) return null;
    return idx;
  });

  const trayTargetFleet = computed(() => {
    const idx = resolvedFleetClipboardTargetIndex.value;
    if (idx === null) return null;
    return fleetInfo.value.fleets[idx] ?? null;
  });

  const trayTargetFleetLabel = computed(() => {
    const idx = resolvedFleetClipboardTargetIndex.value;
    if (idx === null) return '';
    return fleetTabLabel(idx);
  });

  const fleetDeployTargetIndex = computed(() => resolvedFleetClipboardTargetIndex.value ?? activeFleetIndex.value);

  const deployFleetTargetLabel = computed(() => (
    t('UI.対象艦隊へ展開', { name: fleetTabLabel(fleetDeployTargetIndex.value) })
  ));

  const firstEmptyFleetIndex = computed(() => fleetInfo.value.fleets.findIndex(isFleetEmpty));

  const canAddNewFleet = computed(() => firstEmptyFleetIndex.value >= 0 || fleetInfo.value.fleets.length < 28);

  const deployNewFleetLabel = computed(() => (
    firstEmptyFleetIndex.value >= 0 ? t('UI.空き艦隊へ') : t('UI.新規艦隊へ')
  ));

  const deployNewFleetTitle = computed(() => (
    firstEmptyFleetIndex.value >= 0
      ? t('UI.対象艦隊へ展開', { name: fleetTabLabel(firstEmptyFleetIndex.value) })
      : ''
  ));

  function addTargetFleetToClipboard(): void {
    const idx = resolvedFleetClipboardTargetIndex.value;
    if (idx === null) return;
    const fleet = fleetInfo.value.fleets[idx];
    if (!fleet) return;
    const defaultMemo = (fleetInfo.value.fleetNames[idx] ?? '').trim();
    const result = fleetClipboardStore.addFleet(fleet, defaultMemo);
    if (!result) return;
    const openAction = clipboardTrayStore.drawerOpen && clipboardTrayStore.activeTab === 'fleet'
      ? undefined
      : {
        label: t('UI.開く'),
        onClick: () => clipboardTrayStore.openFleetTab(idx),
      };
    if (result.status === 'added') {
      ui.notify(t('UI.艦隊をクリップボードに追加しました'), 'success', 3600, openAction);
    } else if (result.status === 'moved') {
      ui.notify(t('UI.クリップボードの先頭へ移動しました'), 'info', 3200, openAction);
    } else {
      ui.notify(t('UI.ピン留め済みの艦隊です'), 'info', 3200, openAction);
    }
  }

  function importDeckBuilderFleets(fleets: Fleet[]): void {
    const summary = fleetClipboardStore.addFleets(fleets);
    const changed = summary.added + summary.moved;
    if (changed > 0) {
      ui.notify(t('UI.x件の艦隊をクリップボードに追加しました', { count: changed }), 'success');
    } else if (summary.existingPinned > 0) {
      ui.notify(t('UI.ピン留め済みの艦隊です'), 'info');
    }
  }

  function deployFleetFromClipboard(source: Fleet): void {
    const targetIdx = fleetDeployTargetIndex.value;
    const current = airCalcStore.calcManager.fleetInfo;
    const orig = current.fleets[targetIdx];
    if (!orig) return;
    const isEscort = orig.ships[0]?.isEscort ?? (current.isUnion && targetIdx === 1);
    const ships = cloneShipsForFleet(source, isEscort);
    updateFleetAt(targetIdx, new Fleet({ fleet: orig, ships }));
    ui.notify(t('UI.艦隊を展開しました', { name: fleetTabLabel(targetIdx) }), 'success');
  }

  function deployNewFleetFromClipboard(source: Fleet): void {
    const current = airCalcStore.calcManager.fleetInfo;
    const emptyIdx = current.fleets.findIndex(isFleetEmpty);
    if (emptyIdx >= 0) {
      const orig = current.fleets[emptyIdx];
      const isEscort = orig.ships[0]?.isEscort ?? (current.isUnion && emptyIdx === 1);
      const fleets = current.fleets.slice();
      fleets[emptyIdx] = new Fleet({ fleet: orig, ships: cloneShipsForFleet(source, isEscort) });
      const nextMainIdx = isShow12.value && current.isUnion && emptyIdx === 1 ? 0 : emptyIdx;
      clipboardTrayStore.notifyFleetDeployed();
      void airCalcStore.updateFleet(new FleetInfo({
        info: current,
        fleets,
        mainFleetIndex: nextMainIdx,
      }));
      fleetClipboardStore.setTargetFleetIndex(emptyIdx);
      ui.notify(t('UI.艦隊を展開しました', { name: fleetTabLabel(emptyIdx) }), 'success');
      return;
    }

    if (current.fleets.length >= 28) return;
    const newIdx = current.fleets.length;
    const newFleet = new Fleet({ ships: cloneShipsForFleet(source, false) });
    clipboardTrayStore.notifyFleetDeployed();
    void airCalcStore.updateFleet(new FleetInfo({
      info: current,
      fleets: [...current.fleets, newFleet],
      mainFleetIndex: newIdx,
    }));
    fleetClipboardStore.setTargetFleetIndex(newIdx);
    ui.notify(t('UI.新規艦隊として追加しました'), 'success');
  }

  // --- Airbase clipboard ---
  const airbases = toRef(() => {
    void airCalcStore.calcRevision;
    return airCalcStore.calcManager.airbaseInfo.airbases;
  });

  const isDefenseMode = computed(() => airbaseInfo.value.isDefense);

  const resolvedAirbaseTargetIndex = computed(() => {
    const idx = airbaseClipboardStore.targetAirbaseIndex;
    const list = airbases.value;
    if (idx !== null && idx >= 0 && idx < list.length) return idx;
    const emptyIdx = list.findIndex(isAirbaseEmpty);
    return emptyIdx >= 0 ? emptyIdx : 0;
  });

  const airbaseDeployTargetLabel = computed(() => (
    t('UI.対象基地へ展開', { name: t('Airbase.第x航空隊', { number: resolvedAirbaseTargetIndex.value + 1 }) })
  ));

  function deployAirbaseToIndex(targetIdx: number, source: Airbase): void {
    const current = airCalcStore.calcManager.airbaseInfo;
    const target = current.airbases[targetIdx];
    if (!target) return;

    const lastBattleIndex = Math.max(0, battleInfo.value.battleCount - 1);
    const items = cloneAirbaseItems(source);
    const nextAirbases = current.airbases.slice();
    if (target.mode === AB_MODE.WAIT) {
      nextAirbases[targetIdx] = new Airbase({
        airbase: target,
        items,
        mode: current.isDefense ? AB_MODE.DEFENSE : AB_MODE.BATTLE,
        battleTarget: [lastBattleIndex, lastBattleIndex],
      });
    } else {
      nextAirbases[targetIdx] = new Airbase({ airbase: target, items });
    }
    void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, airbases: nextAirbases }));
    ui.notify(t('UI.基地を展開しました', { name: t('Airbase.第x航空隊', { number: targetIdx + 1 }) }), 'success');
  }

  function deployAirbaseFromClipboard(source: Airbase): void {
    deployAirbaseToIndex(resolvedAirbaseTargetIndex.value, source);
  }

  function addAirbaseToClipboard(baseIdx: number): void {
    const ab = airbases.value[baseIdx];
    if (!ab || isAirbaseEmpty(ab)) return;
    const result = airbaseClipboardStore.addAirbase(ab);
    if (!result) return;
    const openAction = clipboardTrayStore.drawerOpen && clipboardTrayStore.activeTab === 'airbase'
      ? undefined
      : {
        label: t('UI.開く'),
        onClick: () => clipboardTrayStore.openAirbaseTab(baseIdx),
      };
    if (result.status === 'added') {
      ui.notify(t('UI.基地をクリップボードに追加しました'), 'success', 3600, openAction);
    } else if (result.status === 'moved') {
      ui.notify(t('UI.クリップボードの先頭へ移動しました'), 'info', 3200, openAction);
    } else {
      ui.notify(t('UI.ピン留め済みの基地です'), 'info', 3200, openAction);
    }
  }

  function addAllAirbasesToClipboard(): void {
    const nonEmpty = airbases.value.filter((ab) => !isAirbaseEmpty(ab));
    if (!nonEmpty.length) return;
    const summary = airbaseClipboardStore.addAirbases(nonEmpty);
    const changed = summary.added + summary.moved;
    if (changed > 0) {
      ui.notify(t('UI.x件の基地をクリップボードに追加しました', { count: changed }), 'success');
    } else if (summary.existingPinned > 0) {
      ui.notify(t('UI.ピン留め済みの基地です'), 'info');
    }
  }

  function importDeckBuilderAirbases(list: Airbase[]): void {
    const summary = airbaseClipboardStore.addAirbases(list);
    const changed = summary.added + summary.moved;
    if (changed > 0) {
      ui.notify(t('UI.x件の基地をクリップボードに追加しました', { count: changed }), 'success');
    } else if (summary.existingPinned > 0) {
      ui.notify(t('UI.ピン留め済みの基地です'), 'info');
    }
  }

  return {
    // Ship
    trayTargetShip,
    trayTargetShipLabel,
    addShipToClipboard,
    restoreShipFromClipboard,
    deployShipFromClipboard,
    // Fleet
    trayTargetFleet,
    trayTargetFleetLabel,
    deployFleetTargetLabel,
    deployNewFleetLabel,
    deployNewFleetTitle,
    canAddNewFleet,
    addTargetFleetToClipboard,
    importDeckBuilderFleets,
    deployFleetFromClipboard,
    deployNewFleetFromClipboard,
    // Airbase
    airbases,
    isDefenseMode,
    resolvedAirbaseTargetIndex,
    airbaseDeployTargetLabel,
    deployAirbaseToIndex,
    deployAirbaseFromClipboard,
    addAirbaseToClipboard,
    addAllAirbasesToClipboard,
    importDeckBuilderAirbases,
  };
}
