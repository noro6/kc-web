import cloneDeep from 'lodash/cloneDeep';
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import getSpecialAttackPartnerHintMasterIds, {
  type DisplayHintTier,
} from '@/classes/fleet/fleetSpecialAttackPartnerHint';
import type Ship from '@/classes/fleet/ship';
import ShipFilter from '@/classes/fleet/shipFilter';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import Convert from '@/classes/convert';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import {
  buildShipPickerGroups,
  getEnabledShipTypes,
  getVisibleShipEquipFilters,
  isApiIdSearchEnabled,
  type ShipPickerGroup,
  type ShipPickerTypeDef,
  type ViewShip,
} from './shipPickerFilter';

export interface OpenShipPickerOptions {
  enabledUserShip?: boolean;
  batchMax?: number;
  specialAttackHint?: {
    flagshipMasterId: number;
    targetSlotIndex: number;
    fleetMasterIds: number[];
  };
}

export type ShipPickerController = ReturnType<typeof useShipPicker>;

export function useShipPicker() {
  const { t, locale } = useI18n();
  const masterStore = useMasterStore();
  const stockStore = useStockStore();
  const settingStore = useSettingStore();
  const airCalcStore = useAirCalcStore();

  const types = shallowRef<ShipPickerTypeDef[]>([]);
  const typeIndex = ref(0);
  const keyword = ref('');
  const uniqueIdSearch = ref('');
  const sortKey = ref('');
  const multiLine = ref(true);
  const isStockOnly = ref(false);
  const shipFilter = ref<ShipFilter>(new ShipFilter());
  const phase1 = ref(true);
  const phase2 = ref(true);
  const isBatchMode = ref(false);
  const batchMax = ref(0);
  const batchList = shallowRef<ViewShip[]>([]);
  const isCheckedOnly = ref(false);
  const usedShips = shallowRef<Ship[]>([]);
  const isMobile = ref(false);
  const specialAttackPartnerHintMap = shallowRef<Map<number, DisplayHintTier>>(new Map());

  const setting = computed(() => settingStore.setting);
  const isNotJapanese = computed(() => locale.value !== 'ja');
  const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

  const activeShipStock = computed<ShipStock[]>(() => (
    stockStore.existsTempStock ? stockStore.tempShipStock : stockStore.shipStock
  ));
  const hasShipStock = computed(() => activeShipStock.value.length > 0);
  const isReadonlyStock = computed(() => stockStore.existsTempStock);
  const apiIdSearchEnabled = computed(() => isApiIdSearchEnabled(isStockOnly.value, activeShipStock.value));

  const disabledDetailFilter = computed(() => (
    Boolean(keyword.value.trim()) || isCheckedOnly.value || Boolean(uniqueIdSearch.value.trim())
  ));

  const hasDetailFilter = computed(() => {
    if (!phase1.value || !phase2.value) return true;
    return JSON.stringify(shipFilter.value) !== JSON.stringify(new ShipFilter());
  });

  const visibleFilters = computed(() => getVisibleShipEquipFilters(typeIndex.value, types.value));

  function translateShipName(ship: ShipMaster): string {
    if (needTrans.value) {
      return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
    }
    return ship.name || '';
  }

  function translateTypeHeader(typeName: string): string {
    if (!isNotJapanese.value) return typeName;
    return Convert.getShipTypeNameArray(typeName).map((v) => (v ? String(t(v)) : '')).join('');
  }

  const groups = computed<ShipPickerGroup[]>(() => {
    if (!masterStore.ships.length) return [];
    return buildShipPickerGroups({
      allShips: masterStore.ships,
      allItems: masterStore.items,
      types: types.value,
      typeIndex: typeIndex.value,
      keyword: keyword.value,
      uniqueIdSearch: uniqueIdSearch.value,
      sortKey: sortKey.value,
      shipFilter: shipFilter.value,
      phase1: phase1.value,
      phase2: phase2.value,
      isStockOnly: isStockOnly.value && activeShipStock.value.length > 0,
      shipStock: activeShipStock.value,
      usedShips: usedShips.value,
      bookmarks: setting.value.bookmarkedShipIds,
      maxAreas: masterStore.areaCount,
      isBatchMode: isBatchMode.value,
      batchList: batchList.value,
      isCheckedOnly: isCheckedOnly.value,
      translateShipName: needTrans.value ? translateShipName : undefined,
      translateRange: (raw) => t(`Common.${raw}`),
    });
  });

  const totalCount = computed(() => groups.value.reduce((acc, g) => acc + g.ships.length, 0));

  function persistFilter(): void {
    void settingStore.patchSetting({
      savedShipListFilter: cloneDeep(shipFilter.value),
      savedShipListSortKey: sortKey.value,
    });
  }

  function initialize(options: OpenShipPickerOptions = {}): void {
    const useUserShipFilter = options.enabledUserShip !== false;
    const batch = typeof options.batchMax === 'number' ? options.batchMax : 0;

    types.value = getEnabledShipTypes(masterStore.ships);
    isBatchMode.value = batch > 0;
    batchMax.value = batch;
    batchList.value = [];
    isCheckedOnly.value = false;

    if (isBatchMode.value || !options.specialAttackHint) {
      specialAttackPartnerHintMap.value = new Map();
    } else {
      const { targetSlotIndex, fleetMasterIds } = options.specialAttackHint;
      const shipTypeByMasterId = new Map<number, number>(masterStore.ships.map((s) => [s.id, s.type]));
      specialAttackPartnerHintMap.value = getSpecialAttackPartnerHintMasterIds(
        targetSlotIndex,
        fleetMasterIds,
        shipTypeByMasterId,
      );
    }

    shipFilter.value = ShipFilter.restore(cloneDeep(setting.value.savedShipListFilter));
    sortKey.value = setting.value.savedShipListSortKey ?? '';
    multiLine.value = isMobile.value ? true : setting.value.isMultiLineForShipList;

    if (stockStore.existsTempStock) {
      isStockOnly.value = stockStore.tempShipStock.length > 0;
    } else {
      isStockOnly.value = setting.value.isStockOnlyForShipList && stockStore.shipStock.length > 0;
    }

    if (useUserShipFilter) {
      const used: Ship[] = [];
      const { fleets } = airCalcStore.calcManager.fleetInfo;
      for (let i = 0; i < fleets.length; i += 1) {
        for (let j = 0; j < fleets[i].ships.length; j += 1) {
          const s = fleets[i].ships[j];
          if (s.data.id > 0) used.push(s);
        }
      }
      usedShips.value = used;
    } else {
      usedShips.value = [];
    }
  }

  function changeType(index: number): void {
    typeIndex.value = index;
    isCheckedOnly.value = false;
  }

  function setSortKey(key: string): void {
    sortKey.value = key;
    persistFilter();
  }

  function setMultiLine(val: boolean): void {
    multiLine.value = val;
    void settingStore.patchSetting({ isMultiLineForShipList: val });
  }

  function setStockOnly(val: boolean): void {
    if (isReadonlyStock.value || batchList.value.length > 0) return;
    isStockOnly.value = val;
    void settingStore.patchSetting({ isStockOnlyForShipList: val });
  }

  function toggleAreaFilter(): void {
    const next = cloneDeep(shipFilter.value);
    if (next.hasAreaOnly) {
      next.hasAreaOnly = false;
      next.hasNotAreaOnly = true;
    } else if (next.hasNotAreaOnly) {
      next.hasNotAreaOnly = false;
    } else {
      next.hasAreaOnly = true;
      next.selectedArea = 0;
    }
    shipFilter.value = next;
    persistFilter();
  }

  function selectAreaTag(area: number): void {
    const next = cloneDeep(shipFilter.value);
    next.selectedArea = next.selectedArea === area ? 0 : area;
    shipFilter.value = next;
    persistFilter();
  }

  function updateShipFilter(updater: (draft: ShipFilter) => void): void {
    const next = cloneDeep(shipFilter.value);
    updater(next);
    shipFilter.value = next;
    persistFilter();
  }

  function resetFilter(): void {
    keyword.value = '';
    uniqueIdSearch.value = '';
    phase1.value = true;
    phase2.value = true;
    shipFilter.value = new ShipFilter();
    persistFilter();
  }

  function toggleBatchShip(ship: ViewShip): void {
    if (!isBatchMode.value) return;
    const isSelected = ship.batchListIndex >= 0;
    if (isSelected) {
      batchList.value = ship.uniqueId
        ? batchList.value.filter((v) => v.uniqueId !== ship.uniqueId)
        : batchList.value.filter((v) => v.ship.id !== ship.ship.id);
      if (batchList.value.length === 0) isCheckedOnly.value = false;
    } else if (batchList.value.length < batchMax.value) {
      batchList.value = [...batchList.value, ship];
    }
  }

  function getSpecialHintTier(masterId: number): DisplayHintTier {
    return specialAttackPartnerHintMap.value.get(masterId) ?? 0;
  }

  return {
    types,
    typeIndex,
    keyword,
    uniqueIdSearch,
    sortKey,
    multiLine,
    isStockOnly,
    shipFilter,
    phase1,
    phase2,
    isBatchMode,
    batchMax,
    batchList,
    isCheckedOnly,
    isMobile,
    setting,
    isNotJapanese,
    needTrans,
    activeShipStock,
    hasShipStock,
    isReadonlyStock,
    apiIdSearchEnabled,
    disabledDetailFilter,
    hasDetailFilter,
    visibleFilters,
    groups,
    totalCount,
    initialize,
    changeType,
    setSortKey,
    setMultiLine,
    setStockOnly,
    toggleAreaFilter,
    selectAreaTag,
    updateShipFilter,
    resetFilter,
    toggleBatchShip,
    getSpecialHintTier,
    translateShipName,
    translateTypeHeader,
  };
}
