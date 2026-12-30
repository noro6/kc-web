import { computed, reactive, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import Ship from '@/classes/fleet/ship';
import Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import type ItemStock from '@/classes/item/itemStock';
import {
  isItemStatusFilterKey,
  ITEM_STATUS_FILTER_PRESET_LIMIT,
  type ItemStatusFilterPreset,
} from '@/classes/siteSetting';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  buildItemPickerEntries,
  collectUsedItemsFromCalcManager,
  createDefaultFilterState,
  getBaseItemMasters,
  getEnabledItemTypes,
  getPickerStatusLabelKey,
  getSelectedSortState,
  getToggledSortState,
  isAircraftCarrierShip,
  resolveInitialType,
  shouldHighlightHighAirRaidRockets,
  type ItemPickerEntry,
  type ItemPickerSortState,
  type ItemPickerTypeDef,
} from './itemPickerFilter';

export interface OpenItemPickerOptions {
  parent: Ship | Airbase | Enemy;
  slotIndex: number;
  batchMax?: number;
  usedItems?: Item[];
  catalogMode?: boolean;
  defaultStockOnly?: boolean;
}

export interface EquippedLocationSummary {
  fleets: { fleetIndex: number; ships: { ship: Ship; count: number }[] }[];
  airbases: { airbaseIndex: number; count: number }[];
}

export type ItemPickerController = ReturnType<typeof useItemPicker>;

export function useItemPicker() {
  const { t, locale } = useI18n();
  const masterStore = useMasterStore();
  const stockStore = useStockStore();
  const settingStore = useSettingStore();
  const airCalcStore = useAirCalcStore();

  const state = reactive(createDefaultFilterState());
  const parent = shallowRef<Ship | Airbase | Enemy | null>(null);
  const slotIndex = ref(0);
  const slotCountValue = ref(0);
  const batchMax = ref(0);
  const batchList = shallowRef<ItemPickerEntry[]>([]);
  const usedItems = shallowRef<Item[]>([]);
  const isReadonlyStock = ref(false);
  const baseItems = shallowRef<ItemMaster[]>([]);
  const enabledTypes = shallowRef<ItemPickerTypeDef[]>([]);
  const multiLine = ref(true);
  const isMobile = ref(false);

  const typeSortMemory = new Map<number, { sortKey: string; isDesc: boolean }>();

  const setting = computed(() => settingStore.setting);
  const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);
  const isAirbaseMode = computed(() => parent.value instanceof Airbase);
  const isShipMode = computed(() => parent.value instanceof Ship);
  const isBatchMode = computed(() => batchMax.value > 0);
  const isBatchListMax = computed(() => isBatchMode.value && batchList.value.length >= batchMax.value);
  const isAircraftMode = computed(() => (parent.value ? isAircraftCarrierShip(parent.value) : false));
  const highlightHighAirRaidRockets = computed(() => {
    void airCalcStore.calcRevision;
    const manager = airCalcStore.calcManager;
    return shouldHighlightHighAirRaidRockets(
      manager.isDefense,
      manager.battleInfo.airRaidFleet.cellType,
      isAirbaseMode.value,
    );
  });

  const activeItemStock = computed<ItemStock[]>(() =>
    stockStore.existsTempStock ? stockStore.tempItemStock : stockStore.itemStock,
  );
  const hasItemStock = computed(() => activeItemStock.value.length > 0);

  const statusFilterPresets = computed<ItemStatusFilterPreset[]>(() =>
    Array.isArray(setting.value.savedItemStatusFilters) ? setting.value.savedItemStatusFilters : [],
  );

  const canSaveStatusFilter = computed(() => {
    const val = Math.floor(state.filterStatusValue || 0);
    if (val <= 0 || !state.filterStatus) return false;
    if (statusFilterPresets.value.length >= ITEM_STATUS_FILTER_PRESET_LIMIT) return false;
    return !statusFilterPresets.value.some((v) => v.key === state.filterStatus && v.value === val);
  });

  const activeFilterCount = computed(() => {
    let count = 0;
    if (state.filterStatusValue > 0) count += 1;
    if (state.affectingRangeState > 0) count += 1;
    if (state.landBaseAttackState > 0) count += 1;
    if (state.onlyNightAircraft) count += 1;
    if (state.onlyAAResistAircraft) count += 1;
    if (state.isSpecialOnly) count += 1;
    if (state.isEnemyMode) count += 1;
    if (state.type === 14) {
      if (!state.includeSonar) count += 1;
      if (!state.includeDepthCharge) count += 1;
      if (!state.includeDepthChargeLauncher) count += 1;
    }
    if (state.type === 5) {
      if (!state.includeTorpedo) count += 1;
      if (!state.includeSPTorpedo) count += 1;
      if (!state.includeSVTorpedo) count += 1;
    }
    return count;
  });

  const hasActiveFilter = computed(() => activeFilterCount.value > 0 || state.keyword.trim().length > 0);

  const sortKeyLabel = computed(() => (state.sortKey ? t(getPickerStatusLabelKey(state.sortKey)) : ''));

  const built = computed(() => {
    if (!parent.value) return { entries: [] as ItemPickerEntry[], viewStatus: [] as string[] };
    return buildItemPickerEntries({
      baseItems: baseItems.value,
      parent: parent.value,
      slotIndex: slotIndex.value,
      slot: slotCountValue.value,
      state,
      blacklistItemIds: setting.value.blacklistItemIds,
      displayBonusKey: setting.value.displayBonusKey,
      planeInitialLevels: setting.value.planeInitialLevels,
      itemStock: activeItemStock.value,
      usedItems: usedItems.value,
      isBatchMode: isBatchMode.value,
      batchMax: batchMax.value,
      batchList: batchList.value,
      isMobile: isMobile.value,
      isMultiLine: multiLine.value,
      translateItemName: needTrans.value ? (name) => t(name) : undefined,
    });
  });

  const entries = computed(() => built.value.entries);
  const viewStatus = computed(() => built.value.viewStatus);

  function initialize(options: OpenItemPickerOptions): void {
    parent.value = options.parent;
    slotIndex.value = options.slotIndex;
    batchMax.value = options.batchMax ?? 0;
    batchList.value = [];
    state.isCheckedOnly = false;
    // 検索語は開き直しても維持する（同じ装備を続けて配備するため）
    state.isEnemyMode = options.parent instanceof Enemy;

    multiLine.value = setting.value.isMultiLineForItemList;
    isReadonlyStock.value = stockStore.existsTempStock;
    state.isStockOnly = stockStore.existsTempStock
      ? true
      : (setting.value.isStockOnlyForItemList && stockStore.itemStock.length > 0);
    if (options.defaultStockOnly) {
      // 艦娘だけの共有データなど所持装備がない場合は全装備から選べるようにする
      state.isStockOnly = activeItemStock.value.length > 0;
    }

    const isExpand = options.slotIndex === Const.EXPAND_SLOT_INDEX;
    if (options.parent instanceof Airbase) {
      slotCountValue.value = 18;
    } else if (isExpand) {
      slotCountValue.value = 0;
    } else {
      slotCountValue.value = options.parent.items[options.slotIndex]?.fullSlot ?? 0;
    }

    if (options.catalogMode) {
      usedItems.value = [];
    } else if (options.usedItems) {
      usedItems.value = options.usedItems;
    } else {
      usedItems.value = collectUsedItemsFromCalcManager(airCalcStore.calcManager);
    }

    const base = getBaseItemMasters(
      masterStore.items,
      options.parent,
      options.slotIndex,
      options.catalogMode,
      Boolean(options.batchMax && options.batchMax > 0),
    );
    baseItems.value = base;
    const types = getEnabledItemTypes(base);
    enabledTypes.value = types;
    state.type = resolveInitialType(options.parent, types, state.type);

    const savedParentKey = options.parent instanceof Airbase ? 'airbase' : 'ship';
    const savedFilter = setting.value.savedItemListFilter.find((v) => v.parent === savedParentKey);
    if (options.parent instanceof Enemy) {
      state.filterStatus = 'radius';
      state.filterStatusValue = 0;
    } else {
      state.filterStatus = savedFilter?.key || (savedParentKey === 'airbase' ? 'radius' : 'actualFire');
      state.filterStatusValue = savedFilter?.value || 0;
    }
  }

  function changeType(typeId: number): void {
    state.isCheckedOnly = false;
    state.type = typeId;
    const mem = typeSortMemory.get(typeId);
    if (mem) {
      state.sortKey = mem.sortKey;
      state.isDesc = mem.isDesc;
    } else {
      state.sortKey = '';
      state.isDesc = false;
    }
  }

  function applySort(next: ItemPickerSortState): void {
    Object.assign(state, next);
    typeSortMemory.set(state.type, next);
  }

  function toggleSortKey(key: string): void {
    applySort(getToggledSortState(state, key));
  }

  function selectSortKey(key: string): void {
    applySort(getSelectedSortState(state, key));
  }

  function setSortOrder(isDesc: boolean): void {
    if (state.sortKey) applySort({ sortKey: state.sortKey, isDesc });
  }

  function resetOrdering(): void {
    applySort({ sortKey: '', isDesc: false });
  }

  function persistStatusFilter(): void {
    if (!parent.value || parent.value instanceof Enemy) return;
    const targetParent: 'ship' | 'airbase' = parent.value instanceof Airbase ? 'airbase' : 'ship';
    const nextFilters = setting.value.savedItemListFilter.slice();
    const idx = nextFilters.findIndex((v) => v.parent === targetParent);
    const entry = {
      parent: targetParent,
      key: state.filterStatus,
      value: Math.max(0, Math.min(30, Math.floor(state.filterStatusValue || 0))),
    };
    if (idx >= 0) nextFilters[idx] = entry;
    else nextFilters.push(entry);
    void settingStore.patchSetting({ savedItemListFilter: nextFilters });
  }

  function setStatusFilter(key: string, value: number): void {
    state.filterStatus = key;
    state.filterStatusValue = Math.max(0, Math.min(30, Math.floor(value || 0)));
    persistStatusFilter();
  }

  function saveStatusFilterPreset(): void {
    if (!canSaveStatusFilter.value) return;
    const value = Math.max(0, Math.min(30, Math.floor(state.filterStatusValue || 0)));
    const next = statusFilterPresets.value.concat({
      id: `${Date.now()}`,
      key: state.filterStatus,
      value,
    });
    void settingStore.patchSetting({ savedItemStatusFilters: next });
  }

  function applyStatusFilterPreset(preset: ItemStatusFilterPreset): void {
    if (!isItemStatusFilterKey(preset.key)) return;
    if (state.filterStatus === preset.key && Math.floor(state.filterStatusValue) === preset.value) {
      setStatusFilter(state.filterStatus, 0);
      return;
    }
    state.keyword = '';
    setStatusFilter(preset.key, preset.value);
  }

  function removeStatusFilterPreset(preset: ItemStatusFilterPreset): void {
    const next = statusFilterPresets.value.filter((v) => v.id !== preset.id);
    void settingStore.patchSetting({ savedItemStatusFilters: next });
  }

  function setMultiLine(val: boolean): void {
    multiLine.value = val;
    void settingStore.patchSetting({ isMultiLineForItemList: val });
  }

  function setStockOnly(val: boolean): void {
    if (isReadonlyStock.value) return;
    state.isStockOnly = val;
    void settingStore.patchSetting({ isStockOnlyForItemList: val });
  }

  function resetAllFilters(): void {
    state.keyword = '';
    state.filterStatusValue = 0;
    state.affectingRangeState = 0;
    state.landBaseAttackState = 0;
    state.onlyNightAircraft = false;
    state.onlyAAResistAircraft = false;
    state.isSpecialOnly = false;
    state.isEnemyMode = parent.value instanceof Enemy;
    state.includeSonar = true;
    state.includeDepthCharge = true;
    state.includeDepthChargeLauncher = true;
    state.includeTorpedo = true;
    state.includeSPTorpedo = true;
    state.includeSVTorpedo = true;
    persistStatusFilter();
  }

  function toggleBatchItem(entry: ItemPickerEntry): void {
    if (!isBatchMode.value) return;
    const isAlreadyInAndCannotAdd = (
      state.isCheckedOnly
      || isBatchListMax.value
      || entry.batchListIndexes.length >= entry.allCount
      || (entry.batchListIndexes.length > 0 && entry.disabled)
    );
    if (isAlreadyInAndCannotAdd) {
      batchList.value = batchList.value.filter(
        (v) => !(v.item.data.id === entry.item.data.id && v.remodel === entry.remodel),
      );
      if (batchList.value.length === 0) state.isCheckedOnly = false;
    } else if (!entry.disabled) {
      batchList.value = [...batchList.value, entry];
    }
  }

  async function changeStockRemodel(item: Item, nextRemodel: number): Promise<void> {
    if (isReadonlyStock.value || item.remodel === nextRemodel) return;
    const nextStocks = stockStore.itemStock.map((s) => ({ ...s, num: s.num.slice() }));
    const found = nextStocks.find((v) => v.id === item.data.id);
    if (found && found.num[item.remodel] > 0) {
      found.num[item.remodel] -= 1;
      found.num[nextRemodel] += 1;
      await stockStore.updateItemStock(nextStocks);
    }
  }

  function findEquippedLocations(itemId: number, remodel: number): EquippedLocationSummary {
    const manager = airCalcStore.calcManager;
    const fleets: EquippedLocationSummary['fleets'] = [];
    for (let i = 0; i < manager.fleetInfo.fleets.length; i += 1) {
      const { ships } = manager.fleetInfo.fleets[i];
      const matched: { ship: Ship; count: number }[] = [];
      for (let j = 0; j < ships.length; j += 1) {
        const ship = ships[j];
        if (!ship.isActive) continue;
        const equipped = ship.items.concat(ship.exItem);
        const count = equipped.filter((v) => v.data.id === itemId && v.remodel === remodel).length;
        if (count > 0) matched.push({ ship, count });
      }
      if (matched.length) fleets.push({ fleetIndex: i, ships: matched });
    }

    const airbases: EquippedLocationSummary['airbases'] = [];
    for (let i = 0; i < manager.airbaseInfo.airbases.length; i += 1) {
      const count = manager.airbaseInfo.airbases[i].items.filter(
        (v) => v.data.id === itemId && v.remodel === remodel,
      ).length;
      if (count > 0) airbases.push({ airbaseIndex: i, count });
    }

    return { fleets, airbases };
  }

  return {
    state,
    parent,
    slotIndex,
    slotCountValue,
    batchMax,
    batchList,
    isReadonlyStock,
    enabledTypes,
    multiLine,
    isMobile,
    setting,
    needTrans,
    isAirbaseMode,
    isShipMode,
    isBatchMode,
    isBatchListMax,
    isAircraftMode,
    highlightHighAirRaidRockets,
    hasItemStock,
    statusFilterPresets,
    canSaveStatusFilter,
    activeFilterCount,
    hasActiveFilter,
    sortKeyLabel,
    entries,
    viewStatus,
    initialize,
    changeType,
    toggleSortKey,
    selectSortKey,
    setSortOrder,
    resetOrdering,
    setStatusFilter,
    saveStatusFilterPreset,
    applyStatusFilterPreset,
    removeStatusFilterPreset,
    setMultiLine,
    setStockOnly,
    resetAllFilters,
    toggleBatchItem,
    changeStockRemodel,
    findEquippedLocations,
  };
}
