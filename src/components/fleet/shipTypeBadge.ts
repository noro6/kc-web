import { SHIP_TYPE } from '@/classes/const';

export interface ShipTypeBadgeInfo {
  labelKey: string;
  badgeClass: string;
}

const BATTLESHIP_CLASS = 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:border-rose-400/30 dark:bg-rose-400/15 dark:text-rose-300';
const CARRIER_CLASS = 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300';
const HEAVY_CRUISER_CLASS = 'border-orange-500/30 bg-orange-500/12 text-orange-700 dark:border-orange-400/30 dark:bg-orange-400/15 dark:text-orange-300';
const LIGHT_CRUISER_CLASS = 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300';
const DESTROYER_CLASS = 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-300';
const ESCORT_CLASS = 'border-cyan-500/30 bg-cyan-500/12 text-cyan-700 dark:border-cyan-400/30 dark:bg-cyan-400/15 dark:text-cyan-300';
const SUBMARINE_CLASS = 'border-indigo-500/30 bg-indigo-500/12 text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-400/15 dark:text-indigo-300';
const SEAPLANE_TENDER_CLASS = 'border-teal-500/30 bg-teal-500/12 text-teal-700 dark:border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-300';
const AMPHIBIOUS_CLASS = 'border-lime-600/30 bg-lime-500/12 text-lime-700 dark:border-lime-400/30 dark:bg-lime-400/15 dark:text-lime-300';
const AUXILIARY_CLASS = 'border-purple-500/30 bg-purple-500/12 text-purple-700 dark:border-purple-400/30 dark:bg-purple-400/15 dark:text-purple-300';

const SHIP_TYPE_BADGE_MAP: Readonly<Partial<Record<number, ShipTypeBadgeInfo>>> = {
  [SHIP_TYPE.FBB]: { labelKey: '高戦', badgeClass: BATTLESHIP_CLASS },
  [SHIP_TYPE.BB]: { labelKey: '戦艦', badgeClass: BATTLESHIP_CLASS },
  [SHIP_TYPE.BBV]: { labelKey: '航戦', badgeClass: BATTLESHIP_CLASS },
  [SHIP_TYPE.BBB]: { labelKey: '超戦', badgeClass: BATTLESHIP_CLASS },
  [SHIP_TYPE.CVL]: { labelKey: '軽母', badgeClass: CARRIER_CLASS },
  [SHIP_TYPE.CV]: { labelKey: '空母', badgeClass: CARRIER_CLASS },
  [SHIP_TYPE.CVB]: { labelKey: '装空', badgeClass: CARRIER_CLASS },
  [SHIP_TYPE.CA]: { labelKey: '重巡', badgeClass: HEAVY_CRUISER_CLASS },
  [SHIP_TYPE.CAV]: { labelKey: '航巡', badgeClass: HEAVY_CRUISER_CLASS },
  [SHIP_TYPE.CL]: { labelKey: '軽巡', badgeClass: LIGHT_CRUISER_CLASS },
  [SHIP_TYPE.CLT]: { labelKey: '雷巡', badgeClass: LIGHT_CRUISER_CLASS },
  [SHIP_TYPE.CT]: { labelKey: '練巡', badgeClass: LIGHT_CRUISER_CLASS },
  [SHIP_TYPE.DD]: { labelKey: '駆逐', badgeClass: DESTROYER_CLASS },
  [SHIP_TYPE.DE]: { labelKey: '海防', badgeClass: ESCORT_CLASS },
  [SHIP_TYPE.SS]: { labelKey: '潜水', badgeClass: SUBMARINE_CLASS },
  [SHIP_TYPE.SSV]: { labelKey: '航潜', badgeClass: SUBMARINE_CLASS },
  [SHIP_TYPE.AV]: { labelKey: '水母', badgeClass: SEAPLANE_TENDER_CLASS },
  [SHIP_TYPE.LHA]: { labelKey: '揚陸', badgeClass: AMPHIBIOUS_CLASS },
  [SHIP_TYPE.AR]: { labelKey: '工作', badgeClass: AUXILIARY_CLASS },
  [SHIP_TYPE.AS]: { labelKey: '潜母', badgeClass: AUXILIARY_CLASS },
  [SHIP_TYPE.AO]: { labelKey: '補給', badgeClass: AUXILIARY_CLASS },
  [SHIP_TYPE.AO_2]: { labelKey: '補給', badgeClass: AUXILIARY_CLASS },
};

export function getShipTypeBadge(shipType: number): ShipTypeBadgeInfo | null {
  return SHIP_TYPE_BADGE_MAP[shipType] ?? null;
}
