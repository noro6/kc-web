import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import {
  AUTO_EQUIP_GOALS,
  AUTO_EQUIP_REQUIREMENTS,
  assignKeptProficiency,
  buildAutoEquipSupplies,
  constrainGoal,
  createAutoEquipGoal,
  goalsForShip,
  optimizeLoadout,
  type AutoEquipGoalChoice,
  type AutoEquipRequirement,
} from '@/classes/fleet/autoEquip';
import { canEquipRocketBarrage, constrainRocketBarrage } from '@/classes/fleet/aaGunEquip';
import { listAutoEquipChecks } from '@/classes/fleet/autoEquipReport';
import { constrainDayAttack, dayAttackRequiredIds, listDayAttacks, type DayAttackChoice } from '@/classes/fleet/dayAttackEquip';
import { constrainNightAttack, listNightAttacks, nightAttackRequiredIds, type NightAttackChoice } from '@/classes/fleet/nightAttackEquip';
import { canOpeningAsw, constrainOpeningAsw } from '@/classes/fleet/openingAswEquip';
import { canOpeningTorpedo, constrainOpeningTorpedo, defaultOpeningTorpedo } from '@/classes/fleet/openingTorpedoEquip';
import Ship from '@/classes/fleet/ship';
import ShipValidation from '@/classes/fleet/shipValidation';
import { constrainSpeed, listSpeedChoices, SPEED_CHOICES, type SpeedChoice } from '@/classes/fleet/speedEquip';
import Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';

export interface AutoEquipUnmet {
  day: boolean;
  night: boolean;
  openingAsw: boolean;
  openingTorpedo: boolean;
  rocketBarrage: boolean;
  speed: boolean;
  required: string[];
}

function emptyUnmet(): AutoEquipUnmet {
  return {
    day: false,
    night: false,
    openingAsw: false,
    openingTorpedo: false,
    rocketBarrage: false,
    speed: false,
    required: [],
  };
}

export type AutoEquipController = ReturnType<typeof useAutoEquip>;

export function useAutoEquip() {
  const { t } = useI18n();
  const masterStore = useMasterStore();
  const stockStore = useStockStore();
  const settingStore = useSettingStore();
  const airCalcStore = useAirCalcStore();

  const targetFleetIndex = ref(-1);
  const targetShipIndex = ref(-1);
  const goalId = ref('dayBattleFirePower');
  const goalPicked = ref(false);
  const required = ref<string[]>([]);
  const lockWarningId = ref('');
  const expandReleased = ref(true);
  const useExpand = ref(false);
  const dayAttack = ref('');
  const dayOptions = shallowRef<DayAttackChoice[]>([]);
  const nightAttack = ref('');
  const nightOptions = shallowRef<NightAttackChoice[]>([]);
  const openingAsw = ref(false);
  const openingAswAvailable = ref(false);
  const openingTorpedo = ref(false);
  const openingTorpedoAvailable = ref(false);
  const rocketBarrage = ref(false);
  const rocketBarrageAvailable = ref(false);
  const speed = ref('');
  const speedOptions = shallowRef<SpeedChoice[]>([]);
  const unmetText = ref('');
  const unmet = ref<AutoEquipUnmet>(emptyUnmet());
  const options = shallowRef<{ id: string; labelKey: string; iconId: number; iconFile?: string }[]>([]);
  const goals = shallowRef<AutoEquipGoalChoice[]>(AUTO_EQUIP_GOALS.slice());

  const activeDayAttack = computed(() => (dayOptions.value.some((o) => o.id === dayAttack.value) ? dayAttack.value : ''));
  const activeNightAttack = computed(() => (nightOptions.value.some((o) => o.id === nightAttack.value) ? nightAttack.value : ''));
  const activeSpeed = computed(() => (speedOptions.value.some((o) => o.id === speed.value) ? speed.value : ''));

  const autoEquipOnPlace = computed({
    get: () => Boolean(settingStore.setting.autoEquipOnPlace),
    set: (val: boolean) => { void settingStore.patchSetting({ autoEquipOnPlace: val }); },
  });

  const lockedRequired = computed(() => {
    const wanted = dayAttackRequiredIds(activeDayAttack.value).concat(nightAttackRequiredIds(activeNightAttack.value));
    const visible = new Set(options.value.map((o) => o.id));
    const locked: string[] = [];
    for (let i = 0; i < wanted.length; i += 1) {
      if (visible.has(wanted[i]) && !locked.includes(wanted[i])) locked.push(wanted[i]);
    }
    return locked;
  });

  const requiredSelection = computed(() => {
    const seen: string[] = [];
    const merged = required.value.concat(lockedRequired.value);
    for (let i = 0; i < merged.length; i += 1) {
      if (!seen.includes(merged[i])) seen.push(merged[i]);
    }
    return seen;
  });

  function formatAttackItems(list: { id: string; labelKey: string }[], priority: string[]) {
    const ranked: { id: string; text: string }[][] = priority.map(() => []);
    const rest: { id: string; text: string }[] = [];
    for (let i = 0; i < list.length; i += 1) {
      const item = { id: list[i].id, text: t(list[i].labelKey) };
      const idx = priority.indexOf(list[i].id);
      if (idx >= 0) ranked[idx].push(item);
      else rest.push(item);
    }
    return [{ id: '', text: t('Fleet.指定なし') }].concat(...ranked, rest);
  }

  const dayItems = computed(() => formatAttackItems(dayOptions.value, ['連撃']));
  const nightItems = computed(() => formatAttackItems(nightOptions.value, ['連撃', '魚雷CI', '魚水魚CI', '主魚電CI']));
  const goalItems = computed(() => goals.value.map((g) => ({ id: g.id, text: t(g.labelKey) })));
  const speedChoices = SPEED_CHOICES;

  function usesExpand(ship: Ship): boolean {
    return ship.releaseExpand || useExpand.value;
  }

  function buildRequirementOptions(ship: Ship) {
    const masters = masterStore.items;
    const slots = ship.items.map((_, i) => i);
    if (usesExpand(ship)) slots.push(Const.EXPAND_SLOT_INDEX);

    const equippable = new Set<number>();
    const equippableIcons = new Set<number>();
    for (let i = 0; i < masters.length; i += 1) {
      const m = masters[i];
      if (!m.id || m.isEnemyItem) continue;
      if (equippable.has(m.apiTypeId) && equippableIcons.has(m.iconTypeId)) continue;
      if (slots.some((s) => ShipValidation.isValidItem(ship.data, m, s, 0))) {
        equippable.add(m.apiTypeId);
        equippableIcons.add(m.iconTypeId);
      }
    }

    return AUTO_EQUIP_REQUIREMENTS
      .filter((opt) => (
        opt.types.some((id) => equippable.has(id))
        || (opt.iconTypes ?? []).some((id) => equippableIcons.has(id))
      ))
      .map((opt) => ({
        id: opt.id,
        labelKey: opt.labelKey,
        iconId: opt.iconId,
        iconFile: opt.iconFile,
      }));
  }

  function syncChoices(ship: Ship): void {
    const masters = masterStore.items;
    const allow = (master: ItemMaster, slot: number, remodel: number) => ShipValidation.isValidItem(ship.data, master, slot, remodel);
    const ex = usesExpand(ship);

    options.value = buildRequirementOptions(ship);
    dayOptions.value = listDayAttacks(ship, masters, allow, ex);
    nightOptions.value = listNightAttacks(ship, masters, allow, ex);
    openingAswAvailable.value = canOpeningAsw(ship);
    openingTorpedoAvailable.value = canOpeningTorpedo(ship, masters, allow, ex);
    rocketBarrageAvailable.value = canEquipRocketBarrage(ship, masters, allow, ex);
    if (!rocketBarrageAvailable.value) rocketBarrage.value = false;

    const speedShip = ex && !ship.releaseExpand ? new Ship({ ship, releaseExpand: true }) : ship;
    speedOptions.value = listSpeedChoices(speedShip);
    const nextGoals = goalsForShip(ship, masters, allow, ex);
    goals.value = nextGoals;
    if (ship.data.isCV && !goalPicked.value) {
      goalId.value = 'torpedo';
    } else if (!nextGoals.some((g) => g.id === goalId.value)) {
      goalId.value = nextGoals[0]?.id ?? 'dayBattleFirePower';
    }
  }

  function initialize(fleetIndex: number, shipIndex: number, ship: Ship): void {
    targetFleetIndex.value = fleetIndex;
    targetShipIndex.value = shipIndex;
    expandReleased.value = ship.releaseExpand;
    lockWarningId.value = '';
    unmetText.value = '';
    unmet.value = emptyUnmet();
    syncChoices(ship);
    if (ship.data.isCV && (goalId.value === 'dayBattleFirePower' || goalId.value === 'nightBattleFirePower')) {
      goalId.value = 'torpedo';
    }
    openingTorpedo.value = defaultOpeningTorpedo(ship, openingTorpedoAvailable.value);
  }

  function refreshScope(ship: Ship | null): void {
    if (ship) syncChoices(ship);
  }

  function hideUnmetTextIfClear(): void {
    const u = unmet.value;
    if (!(u.day || u.night || u.openingAsw || u.openingTorpedo || u.rocketBarrage || u.speed || u.required.length)) {
      unmetText.value = '';
    }
  }

  function clearUnmetField(field: keyof Omit<AutoEquipUnmet, 'required'>): void {
    if (!unmet.value[field]) return;
    unmet.value = { ...unmet.value, [field]: false };
    hideUnmetTextIfClear();
  }

  function clearUnmetRequired(ids: string[]): void {
    const next = unmet.value.required.filter((id) => !ids.includes(id));
    if (next.length === unmet.value.required.length) return;
    unmet.value = { ...unmet.value, required: next };
    hideUnmetTextIfClear();
  }

  function setDayAttack(attackId: string): void {
    const before = requiredSelection.value.slice();
    const changed = attackId !== dayAttack.value;
    dayAttack.value = attackId;
    lockWarningId.value = '';
    if (!changed) return;
    clearUnmetField('day');
    const after = requiredSelection.value;
    clearUnmetRequired([...before.filter((id) => !after.includes(id)), ...after.filter((id) => !before.includes(id))]);
  }

  function setNightAttack(attackId: string): void {
    const before = requiredSelection.value.slice();
    const changed = attackId !== nightAttack.value;
    nightAttack.value = attackId;
    lockWarningId.value = '';
    if (!changed) return;
    clearUnmetField('night');
    const after = requiredSelection.value;
    clearUnmetRequired([...before.filter((id) => !after.includes(id)), ...after.filter((id) => !before.includes(id))]);
  }

  function setSpeed(speedId: string): void {
    const changed = speedId !== speed.value;
    speed.value = speedId;
    if (changed) clearUnmetField('speed');
  }

  function toggleRequired(id: string): void {
    const locked = lockedRequired.value;
    const isChecked = requiredSelection.value.includes(id);
    if (isChecked && locked.includes(id)) {
      lockWarningId.value = id;
      return;
    }
    lockWarningId.value = '';
    if (isChecked) {
      required.value = required.value.filter((v) => v !== id);
    } else {
      required.value = [...required.value, id];
    }
    clearUnmetRequired([id]);
  }

  function resetConditions(ship: Ship | null): void {
    dayAttack.value = '';
    nightAttack.value = '';
    openingAsw.value = false;
    openingTorpedo.value = false;
    rocketBarrage.value = false;
    speed.value = '';
    required.value = [];
    lockWarningId.value = '';
    unmetText.value = '';
    unmet.value = emptyUnmet();
    const expandChanged = useExpand.value;
    useExpand.value = false;
    if (expandChanged && ship) syncChoices(ship);
  }

  function collectUsedItems(fleetIdx: number, shipIdx: number): { id: number; remodel: number }[] {
    const used: { id: number; remodel: number }[] = [];
    const push = (item: Item) => {
      if (item.data.id > 0) used.push({ id: item.data.id, remodel: item.remodel });
    };
    const manager = airCalcStore.calcManager;
    for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
      const { ships } = manager.fleetInfo.fleets[i];
      for (let j = 0; j < ships.length; j += 1) {
        const s = ships[j];
        if (!s.isActive || (i === fleetIdx && j === shipIdx)) continue;
        s.items.forEach(push);
        push(s.exItem);
      }
    }
    manager.airbaseInfo.airbases.forEach((ab) => ab.items.forEach(push));
    return used;
  }

  /**
   * 自動搭載を実行し、更新後の Ship とダイアログを閉じるべきかを返す
   */
  function execute(ship: Ship): { nextShip: Ship | null; allMet: boolean } {
    const setting = settingStore.setting;
    const isTemp = stockStore.existsTempStock;
    let stockMode = isTemp ? true : setting.isStockOnlyForItemList;
    const stocks = isTemp ? stockStore.tempItemStock : stockStore.itemStock;
    if (stockMode && !stocks.length) stockMode = false;

    const masters = masterStore.items;
    const used = collectUsedItems(targetFleetIndex.value, targetShipIndex.value);
    const supplies = buildAutoEquipSupplies(masters, stockMode, stocks, used);
    const selected = new Set(requiredSelection.value);
    const visible = new Set(options.value.map((o) => o.id));
    const requirements: AutoEquipRequirement[] = AUTO_EQUIP_REQUIREMENTS.filter(
      (opt) => selected.has(opt.id) && visible.has(opt.id),
    );
    const groups = requirements.map((r) => ({ types: r.types, iconTypes: r.iconTypes ?? [] }));

    const ex = usesExpand(ship);
    const searchShip = ex && !ship.releaseExpand ? new Ship({ ship, releaseExpand: true }) : ship;
    let goal = constrainGoal(createAutoEquipGoal(goalId.value, searchShip), groups);
    if (activeDayAttack.value) goal = constrainDayAttack(goal, activeDayAttack.value);
    if (activeNightAttack.value) goal = constrainNightAttack(goal, activeNightAttack.value);
    if (openingAsw.value && openingAswAvailable.value) goal = constrainOpeningAsw(goal);
    if (openingTorpedo.value && openingTorpedoAvailable.value) goal = constrainOpeningTorpedo(goal);
    if (rocketBarrage.value && rocketBarrageAvailable.value) goal = constrainRocketBarrage(goal);
    const speedChoice = speedOptions.value.find((o) => o.id === activeSpeed.value);
    if (speedChoice) goal = constrainSpeed(goal, speedChoice.speed);

    const result = optimizeLoadout(
      searchShip,
      supplies,
      goal,
      (master, slot, remodel) => ShipValidation.isValidItem(ship.data, master, slot, remodel),
    );

    let evaluatedShip = ship;
    let updatedShip: Ship | null = null;
    if (result.improved) {
      const initialLevels = setting.planeInitialLevels || [];
      const before = ship.items.concat(ship.exItem);
      const after = ship.items.map((_, slot) => result.items[slot] || new Item()).concat(result.exItem || new Item());
      const kept = assignKeptProficiency(before, after);
      const initialLevel = (it: Item) => initialLevels.find((row) => row.id === it.data.apiTypeId)?.level ?? 0;

      let next = ship;
      for (let slot = 0; slot < next.items.length; slot += 1) {
        next = next.putItem(after[slot], slot, initialLevels, kept[slot]);
      }
      if (ship.releaseExpand || ex) {
        const keptLv = kept[ship.items.length];
        next = next.putItem(result.exItem, Const.EXPAND_SLOT_INDEX, initialLevels, keptLv ?? initialLevel(result.exItem));
      }
      evaluatedShip = next;
      updatedShip = next;
    }

    const day = dayOptions.value.find((o) => o.id === activeDayAttack.value);
    const night = nightOptions.value.find((o) => o.id === activeNightAttack.value);
    const checks = listAutoEquipChecks(evaluatedShip, {
      dayAttackId: day?.id ?? '',
      dayAttackLabelKey: day?.labelKey ?? '',
      nightAttackId: night?.id ?? '',
      nightAttackLabelKey: night?.labelKey ?? '',
      openingAsw: openingAsw.value && openingAswAvailable.value,
      openingTorpedo: openingTorpedo.value && openingTorpedoAvailable.value,
      rocketBarrage: rocketBarrage.value && rocketBarrageAvailable.value,
      speed: speedChoice?.speed ?? 0,
      speedLabelKey: speedChoice?.labelKey ?? '',
      requirements,
    });

    const nextUnmet = emptyUnmet();
    for (let i = 0; i < checks.length; i += 1) {
      if (checks[i].met) continue;
      const { key } = checks[i];
      if (key === 'day' || key === 'night' || key === 'openingAsw' || key === 'openingTorpedo' || key === 'rocketBarrage' || key === 'speed') {
        nextUnmet[key] = true;
      } else {
        nextUnmet.required.push(key);
      }
    }

    const failed = nextUnmet.day || nextUnmet.night || nextUnmet.openingAsw || nextUnmet.openingTorpedo || nextUnmet.rocketBarrage || nextUnmet.speed || nextUnmet.required.length > 0;
    unmet.value = nextUnmet;
    unmetText.value = failed ? t('Fleet.自動搭載未達') : '';
    if (evaluatedShip.releaseExpand) expandReleased.value = true;

    return { nextShip: updatedShip, allMet: !failed };
  }

  return {
    targetFleetIndex,
    targetShipIndex,
    goalId,
    goalPicked,
    lockWarningId,
    expandReleased,
    useExpand,
    dayOptions,
    nightOptions,
    openingAsw,
    openingAswAvailable,
    openingTorpedo,
    openingTorpedoAvailable,
    rocketBarrage,
    rocketBarrageAvailable,
    speedOptions,
    unmetText,
    unmet,
    options,
    activeDayAttack,
    activeNightAttack,
    activeSpeed,
    autoEquipOnPlace,
    requiredSelection,
    dayItems,
    nightItems,
    goalItems,
    speedChoices,
    initialize,
    refreshScope,
    clearUnmetField,
    setDayAttack,
    setNightAttack,
    setSpeed,
    toggleRequired,
    resetConditions,
    execute,
  };
}
