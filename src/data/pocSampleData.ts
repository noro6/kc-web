import { AIR_STATE } from '@/classes/const';
import type { SiteTheme } from '@/classes/siteSetting';

export type AirbaseMode = 'sortie' | 'defense' | 'evac' | 'rest';

export interface PocItemSlot {
  id: string;
  name: string;
  iconId: number;
  slotSize: number;
  slotMax: number;
  remodel: number; // 0-10
  rank: number; // 0-7
  antiAir: number;
  radius: number;
  cost: number;
  isPlane: boolean;
}

export interface PocAirbaseUnit {
  id: number;
  name: string;
  mode: AirbaseMode;
  targetNode: string;
  slots: PocItemSlot[];
}

export interface PocShip {
  id: string;
  masterId: number;
  name: string;
  shipType: string;
  level: number;
  luck: number;
  speed: '高速+' | '高速' | '低速';
  range: '短' | '中' | '長' | '超長';
  aaCutIn: number;
  slots: PocItemSlot[];
  exSlot?: PocItemSlot;
  tagColor?: string;
}

export interface PocEnemyShip {
  masterId: number;
  name: string;
  shipType: string;
  hp: number;
  armor: number;
  airPower: number;
}

export interface PocBattleNode {
  id: string;
  label: string;
  kind: 'air-raid' | 'normal' | 'boss';
  enemyAirPower: number;
  enemyFormation: string;
  enemies: PocEnemyShip[];
  antiAirFactor: number;
}

export interface PocPreset {
  id: string;
  folder: string;
  name: string;
  mapLabel: string;
  difficulty: '甲' | '乙' | '丙' | '通常';
  fleetType: '連合・機動' | '連合・水上' | '通常艦隊';
  legacyThemeHint: SiteTheme;
  formation: string;
  airbases: PocAirbaseUnit[];
  fleet1: PocShip[];
  fleet2: PocShip[];
  nodes: PocBattleNode[];
  tp: number;
  scoutScore: number;
}

export interface AirStateResult {
  code: 'AS+' | 'AS' | 'AP' | 'AD' | 'AI';
  label: string;
  stateValue: number;
  variant: 'as-plus' | 'as' | 'ap' | 'ad' | 'ai';
}

export interface PocPlaneOption {
  id: string;
  name: string;
  iconId: number;
  antiAir: number;
  radius: number;
  cost: number;
}

export const AIRBASE_PLANE_POOL: PocPlaneOption[] = [
  { id: 'ab-hayabusa64', name: '隼64戦隊', iconId: 44, antiAir: 11, radius: 7, cost: 6 },
  { id: 'ab-hien244', name: '飛燕244戦隊', iconId: 44, antiAir: 9, radius: 4, cost: 5 },
  { id: 'ab-spit9', name: 'Spitfire Mk.IX(熟練)', iconId: 44, antiAir: 10, radius: 4, cost: 6 },
  { id: 'ab-ginga-e', name: '銀河(江草隊)', iconId: 37, antiAir: 4, radius: 7, cost: 13 },
  { id: 'ab-nonaka', name: '一式陸攻(野中隊)', iconId: 37, antiAir: 3, radius: 9, cost: 12 },
  { id: 'ab-65th', name: '六五戦隊', iconId: 37, antiAir: 3, radius: 5, cost: 10 },
  { id: 'ab-shinden', name: '震電改', iconId: 44, antiAir: 15, radius: 3, cost: 8 },
  { id: 'ab-saiun-lr', name: '二式陸偵(熟練)', iconId: 47, antiAir: 3, radius: 9, cost: 8 },
];

export const AIRBASE_MODE_LABELS: Record<AirbaseMode, string> = {
  sortie: '出撃',
  defense: '防空',
  evac: '退避',
  rest: '休息',
};

export const FORMATION_OPTIONS = [
  { value: 'cruising-4', label: '第四警戒航行序列（戦闘）', hint: '連合艦隊 標準' },
  { value: 'cruising-2', label: '第二警戒航行序列（前方）', hint: '砲戦重視' },
  { value: 'cruising-3', label: '第三警戒航行序列（輪形）', hint: '対空防御重視' },
  { value: 'line-ahead', label: '単縦陣', hint: '通常艦隊 火力重視' },
  { value: 'diamond', label: '輪形陣', hint: '通常艦隊 対空重視' },
];

const RANK_BONUS = [0, 1, 2, 5, 9, 14, 14, 22];

function item(
  id: string,
  name: string,
  iconId: number,
  antiAir: number,
  slotSize: number,
  remodel = 0,
  rank = 0,
  isPlane = false,
  radius = 0,
  cost = 0,
): PocItemSlot {
  return { id, name, iconId, slotSize, slotMax: slotSize, remodel, rank, antiAir, radius, cost, isPlane };
}

export function calcSlotAirPower(slot: PocItemSlot, isAirbase = false): number {
  if (!slot.isPlane || slot.slotSize <= 0) return 0;
  const improveBonus = isAirbase ? slot.remodel * 0.25 : slot.remodel * 0.2;
  const rankBonus = slot.rank >= 7 ? 25 : RANK_BONUS[Math.max(0, Math.min(7, slot.rank))];
  return Math.floor((slot.antiAir + improveBonus) * Math.sqrt(slot.slotSize) + rankBonus);
}

export function calcShipAirPower(ship: PocShip): number {
  return ship.slots.reduce((sum, s) => sum + calcSlotAirPower(s, false), 0);
}

export function calcAirbaseAirPower(unit: PocAirbaseUnit): number {
  if (unit.mode !== 'sortie' && unit.mode !== 'defense') return 0;
  const raw = unit.slots.reduce((sum, s) => sum + calcSlotAirPower(s, true), 0);
  return unit.mode === 'defense' ? Math.floor(raw * 1.12) : raw;
}

export function calcAirbaseRadius(unit: PocAirbaseUnit): number {
  const planes = unit.slots.filter((s) => s.isPlane && s.radius > 0);
  if (planes.length === 0) return 0;
  const minR = Math.min(...planes.map((p) => p.radius));
  const recon = planes.find((p) => p.iconId === 47);
  if (!recon) return minR;
  const maxR = recon.radius;
  const bonus = Math.min(3, Math.round(Math.sqrt(maxR - minR)));
  return minR + bonus;
}

export function calcAirbaseBauxiteCost(unit: PocAirbaseUnit): number {
  if (unit.mode !== 'sortie') return 0;
  return unit.slots.reduce((sum, s) => sum + (s.isPlane ? s.cost : 0), 0);
}

export function getAirState(ally: number, enemy: number): AirStateResult {
  if (enemy <= 0 || ally >= enemy * 3) {
    return { code: 'AS+', label: '制空権確保', stateValue: AIR_STATE.KAKUHO, variant: 'as-plus' };
  }
  if (ally >= Math.ceil(enemy * 1.5)) {
    return { code: 'AS', label: '航空優勢', stateValue: AIR_STATE.YUSEI, variant: 'as' };
  }
  if (ally > Math.floor((enemy * 2) / 3)) {
    return { code: 'AP', label: '航空均衡', stateValue: AIR_STATE.KINKO, variant: 'ap' };
  }
  if (ally > Math.floor(enemy / 3)) {
    return { code: 'AD', label: '航空劣勢', stateValue: AIR_STATE.RESSEI, variant: 'ad' };
  }
  return { code: 'AI', label: '制空権喪失', stateValue: AIR_STATE.SOSHITSU, variant: 'ai' };
}

export function calcNodeProbabilities(ally: number, enemy: number) {
  if (enemy <= 0) return { asPlus: 100, as: 0, ap: 0, ad: 0, ai: 0 };
  const ratio = ally / enemy;
  if (ratio >= 3.2) return { asPlus: 100, as: 0, ap: 0, ad: 0, ai: 0 };
  if (ratio >= 2.8) return { asPlus: 72, as: 28, ap: 0, ad: 0, ai: 0 };
  if (ratio >= 1.65) return { asPlus: 0, as: 96, ap: 4, ad: 0, ai: 0 };
  if (ratio >= 1.42) return { asPlus: 0, as: 68, ap: 32, ad: 0, ai: 0 };
  if (ratio >= 0.72) return { asPlus: 0, as: 0, ap: 92, ad: 8, ai: 0 };
  if (ratio >= 0.36) return { asPlus: 0, as: 0, ap: 6, ad: 88, ai: 6 };
  return { asPlus: 0, as: 0, ap: 0, ad: 12, ai: 88 };
}

export function createPocPresets(): PocPreset[] {
  return [
    {
      id: 'e5-3-ctf',
      folder: 'イベント海域',
      name: 'E5-3 甲 連合艦隊（機動）',
      mapLabel: 'E5-3 甲',
      difficulty: '甲',
      fleetType: '連合・機動',
      legacyThemeHint: 'deep-sea',
      formation: 'cruising-4',
      tp: 0,
      scoutScore: 142.8,
      airbases: [
        {
          id: 1,
          name: '第1航空隊',
          mode: 'sortie',
          targetNode: 'Z (ボス)',
          slots: [
            item('b1-1', '二式陸偵(熟練)', 47, 3, 4, 2, 7, true, 9, 8),
            item('b1-2', '隼64戦隊', 44, 11, 18, 0, 7, true, 7, 6),
            item('b1-3', '銀河(江草隊)', 37, 4, 18, 0, 7, true, 7, 13),
            item('b1-4', '一式陸攻(野中隊)', 37, 3, 18, 0, 7, true, 9, 12),
          ],
        },
        {
          id: 2,
          name: '第2航空隊',
          mode: 'sortie',
          targetNode: 'Z (ボス)',
          slots: [
            item('b2-1', '隼54戦隊', 44, 9, 18, 0, 7, true, 7, 6),
            item('b2-2', '一式陸攻 三四型', 37, 4, 18, 0, 7, true, 8, 12),
            item('b2-3', '銀河', 37, 3, 18, 0, 7, true, 7, 12),
            item('b2-4', 'SM.79 bis(熟練)', 37, 3, 18, 0, 7, true, 8, 11),
          ],
        },
        {
          id: 3,
          name: '第3航空隊',
          mode: 'defense',
          targetNode: '基地防空',
          slots: [
            item('b3-1', '彩雲(東カロリン空)', 9, 0, 4, 0, 7, true, 10, 4),
            item('b3-2', '震電改', 44, 15, 18, 0, 7, true, 3, 8),
            item('b3-3', 'Spitfire Mk.IX(熟練)', 44, 10, 18, 0, 7, true, 4, 6),
            item('b3-4', '飛燕244戦隊', 44, 9, 18, 0, 7, true, 4, 5),
          ],
        },
      ],
      fleet1: [
        {
          id: 'f1-1',
          masterId: 594,
          name: '赤城改二',
          shipType: '装甲空母',
          level: 142,
          luck: 50,
          speed: '高速',
          range: '中',
          aaCutIn: 0,
          tagColor: 'oklch(0.65 0.16 250)',
          slots: [
            item('s1-1', '九七式艦攻(友永隊)', 8, 1, 21, 0, 7, true),
            item('s1-2', 'F6F-5', 6, 10, 21, 10, 7, true),
            item('s1-3', '零戦52型丙(岩井小隊)', 6, 10, 32, 10, 7, true),
            item('s1-4', '彗星(江草隊)', 7, 1, 12, 0, 7, true),
            item('s1-5', '彩雲(東カロリン空)', 9, 0, 4, 0, 7, true),
          ],
          exSlot: item('s1-ex', '新型高温高圧缶', 19, 0, 0, 7),
        },
        {
          id: 'f1-2',
          masterId: 698,
          name: '加賀改二',
          shipType: '装甲空母',
          level: 138,
          luck: 36,
          speed: '高速',
          range: '中',
          aaCutIn: 0,
          tagColor: 'oklch(0.65 0.16 250)',
          slots: [
            item('s2-1', '流星改(一航戦/熟練)', 8, 3, 20, 4, 7, true),
            item('s2-2', '烈風改二', 6, 13, 20, 0, 7, true),
            item('s2-3', '烈風改(三五二空/熟練)', 6, 11, 44, 0, 7, true),
            item('s2-4', '九九式艦爆二二型(熟練)', 7, 0, 12, 0, 7, true),
            item('s2-5', 'FW190 A-5改(熟練)', 6, 11, 6, 0, 7, true),
          ],
          exSlot: item('s2-ex', '12cm30連装噴進砲改二', 15, 8, 0, 6),
        },
        {
          id: 'f1-3',
          masterId: 911,
          name: '大和改二',
          shipType: '高速戦艦',
          level: 155,
          luck: 42,
          speed: '高速',
          range: '超長',
          aaCutIn: 0,
          tagColor: 'oklch(0.65 0.16 250)',
          slots: [
            item('s3-1', '46cm三連装砲改', 3, 0, 0, 10),
            item('s3-2', '試製51cm三連装砲', 3, 0, 0, 6),
            item('s3-3', '零式水上偵察機11型乙改', 10, 1, 3, 4, 7, true),
            item('s3-4', '一式徹甲弾改', 13, 0, 0, 9),
          ],
          exSlot: item('s3-ex', '15m二重測距儀+21号電探改二', 11, 8, 0, 4),
        },
        {
          id: 'f1-4',
          masterId: 553,
          name: '伊勢改二',
          shipType: '航空戦艦',
          level: 129,
          luck: 30,
          speed: '低速',
          range: '長',
          aaCutIn: 0,
          tagColor: 'oklch(0.65 0.16 250)',
          slots: [
            item('s4-1', '41cm連装砲改二', 3, 0, 0, 7),
            item('s4-2', '試製南山', 7, 1, 22, 0, 7, true),
            item('s4-3', '二式水戦改(熟練)', 43, 5, 22, 10, 7, true),
            item('s4-4', '紫雲(熟練)', 10, 0, 9, 0, 7, true),
            item('s4-5', '強風改', 43, 5, 9, 10, 7, true),
          ],
          exSlot: item('s4-ex', '12cm30連装噴進砲改二', 15, 8, 0, 4),
        },
      ],
      fleet2: [
        {
          id: 'f2-1',
          masterId: 668,
          name: '矢矧改二乙',
          shipType: '軽巡洋艦',
          level: 145,
          luck: 48,
          speed: '高速',
          range: '中',
          aaCutIn: 0,
          tagColor: 'oklch(0.7 0.14 150)',
          slots: [
            item('s5-1', '15.2cm連装砲改二', 2, 0, 0, 9),
            item('s5-2', '強風改', 43, 5, 2, 10, 7, true),
            item('s5-3', '夜偵(熟練)', 10, 0, 2, 10, 7, true),
            item('s5-4', '甲標的 丙型', 22, 0, 0, 4),
          ],
          exSlot: item('s5-ex', '8cm高角砲改+増設機銃', 16, 7, 0, 7),
        },
        {
          id: 'f2-2',
          masterId: 696,
          name: 'Atlanta改',
          shipType: '軽巡洋艦',
          level: 121,
          luck: 20,
          speed: '高速',
          range: '中',
          aaCutIn: 76,
          tagColor: 'oklch(0.7 0.14 150)',
          slots: [
            item('s6-1', '5inch連装両用砲(集中)', 16, 11, 0, 6),
            item('s6-2', 'GFCS Mk.37+5inch連装', 16, 9, 0, 4),
            item('s6-3', 'SG レーダー(後期型)', 11, 0, 0, 4),
            item('s6-4', '照明弾', 27, 0, 0, 0),
          ],
          exSlot: item('s6-ex', 'Bofors 40mm四連装機関砲', 15, 11, 0, 0),
        },
        {
          id: 'f2-3',
          masterId: 961,
          name: '時雨改三',
          shipType: '駆逐艦',
          level: 134,
          luck: 62,
          speed: '高速',
          range: '短',
          aaCutIn: 52,
          tagColor: 'oklch(0.7 0.14 150)',
          slots: [
            item('s7-1', '五連装(酸素)魚雷', 5, 0, 0, 10),
            item('s7-2', '四連装(酸素)魚雷後期型', 5, 0, 0, 10),
            item('s7-3', '四連装(酸素)魚雷後期型', 5, 0, 0, 10),
          ],
          exSlot: item('s7-ex', '見張員(熟練)', 32, 0, 0, 4),
        },
      ],
      nodes: [
        {
          id: 'n-c',
          label: 'C 空襲',
          kind: 'air-raid',
          enemyAirPower: 298,
          enemyFormation: '輪形陣',
          antiAirFactor: 0.72,
          enemies: [
            { masterId: 1770, name: '空母棲姫(壊)', shipType: '正規空母', hp: 390, armor: 165, airPower: 178 },
            { masterId: 1528, name: '戦艦ル級改flagship', shipType: '戦艦', hp: 130, armor: 118, airPower: 120 },
          ],
        },
        {
          id: 'n-m',
          label: 'M 道中',
          kind: 'normal',
          enemyAirPower: 146,
          enemyFormation: '警戒陣',
          antiAirFactor: 0.56,
          enemies: [
            { masterId: 1586, name: '空母ヲ級改flagship', shipType: '正規空母', hp: 160, armor: 120, airPower: 146 },
            { masterId: 1528, name: '重巡リ級改flagship', shipType: '重巡洋艦', hp: 88, armor: 80, airPower: 0 },
          ],
        },
        {
          id: 'n-z',
          label: 'Z ボス',
          kind: 'boss',
          enemyAirPower: 342,
          enemyFormation: '輪形陣',
          antiAirFactor: 0.91,
          enemies: [
            { masterId: 2147, name: '深海棲艦 旗艦', shipType: '航空戦艦', hp: 960, armor: 278, airPower: 196 },
            { masterId: 1850, name: '空母夏姫II', shipType: '正規空母', hp: 530, armor: 188, airPower: 146 },
            { masterId: 1770, name: '戦艦夏姫', shipType: '戦艦', hp: 480, armor: 196, airPower: 0 },
          ],
        },
      ],
    },
    {
      id: 'w6-5-south',
      folder: '通常海域',
      name: '6-5 下ルート 基地2隊',
      mapLabel: '6-5',
      difficulty: '通常',
      fleetType: '通常艦隊',
      legacyThemeHint: 'ice',
      formation: 'line-ahead',
      tp: 0,
      scoutScore: 68.4,
      airbases: [
        {
          id: 1,
          name: '第1航空隊',
          mode: 'sortie',
          targetNode: 'M (ボス)',
          slots: [
            item('w1-1', '隼64戦隊', 44, 11, 18, 0, 7, true, 7, 6),
            item('w1-2', '銀河', 37, 3, 18, 0, 7, true, 7, 12),
            item('w1-3', '一式陸攻(野中隊)', 37, 3, 18, 0, 7, true, 9, 12),
            item('w1-4', '六五戦隊', 37, 3, 18, 0, 7, true, 5, 10),
          ],
        },
        {
          id: 2,
          name: '第2航空隊',
          mode: 'sortie',
          targetNode: 'M (ボス)',
          slots: [
            item('w2-1', '飛燕244戦隊', 44, 9, 18, 0, 7, true, 4, 5),
            item('w2-2', '一式陸攻 三四型', 37, 4, 18, 0, 7, true, 8, 12),
            item('w2-3', '銀河(江草隊)', 37, 4, 18, 0, 7, true, 7, 13),
            item('w2-4', '一式陸攻 二二型甲', 37, 2, 18, 0, 7, true, 10, 11),
          ],
        },
      ],
      fleet1: [
        {
          id: 'w-f1-1',
          masterId: 916,
          name: '大和改二重',
          shipType: '航空戦艦',
          level: 155,
          luck: 42,
          speed: '高速',
          range: '超長',
          aaCutIn: 0,
          slots: [
            item('ws1-1', '46cm三連装砲改', 3, 0, 0, 10),
            item('ws1-2', '51cm連装砲', 3, 0, 0, 6),
            item('ws1-3', '二式水戦改(熟練)', 43, 5, 12, 10, 7, true),
            item('ws1-4', '一式徹甲弾改', 13, 0, 0, 10),
          ],
          exSlot: item('ws1-ex', '15m二重測距儀+21号電探改二', 11, 8, 0, 4),
        },
        {
          id: 'w-f1-2',
          masterId: 668,
          name: '矢矧改二乙',
          shipType: '軽巡洋艦',
          level: 145,
          luck: 48,
          speed: '高速',
          range: '中',
          aaCutIn: 0,
          slots: [
            item('ws2-1', '強風改', 43, 5, 2, 10, 7, true),
            item('ws2-2', '強風改', 43, 5, 2, 10, 7, true),
            item('ws2-3', '夜偵(熟練)', 10, 0, 2, 10, 7, true),
            item('ws2-4', '甲標的 丙型', 22, 0, 0, 4),
          ],
        },
        {
          id: 'w-f1-3',
          masterId: 696,
          name: 'Atlanta改',
          shipType: '軽巡洋艦',
          level: 121,
          luck: 20,
          speed: '高速',
          range: '中',
          aaCutIn: 76,
          slots: [
            item('ws3-1', '5inch連装両用砲(集中)', 16, 11, 0, 6),
            item('ws3-2', 'GFCS Mk.37+5inch連装', 16, 9, 0, 4),
            item('ws3-3', '22号対水上電探改四', 11, 0, 0, 4),
          ],
        },
      ],
      fleet2: [],
      nodes: [
        {
          id: 'w-m',
          label: 'M ボス',
          kind: 'boss',
          enemyAirPower: 256,
          enemyFormation: '輪形陣',
          antiAirFactor: 0.78,
          enemies: [
            { masterId: 1770, name: '空母棲姫', shipType: '正規空母', hp: 350, armor: 150, airPower: 156 },
            { masterId: 1586, name: '空母ヲ級改flagship', shipType: '正規空母', hp: 160, armor: 120, airPower: 100 },
          ],
        },
      ],
    },
    {
      id: 'w5-5-touch',
      folder: '通常海域',
      name: '5-5 中央下 大和タッチ',
      mapLabel: '5-5',
      difficulty: '通常',
      fleetType: '通常艦隊',
      legacyThemeHint: 'pink',
      formation: 'line-ahead',
      tp: 0,
      scoutScore: 92.6,
      airbases: [],
      fleet1: [
        {
          id: 't-f1-1',
          masterId: 911,
          name: '大和改二',
          shipType: '高速戦艦',
          level: 155,
          luck: 42,
          speed: '高速',
          range: '超長',
          aaCutIn: 0,
          slots: [
            item('ts1-1', '46cm三連装砲改', 3, 0, 0, 10),
            item('ts1-2', '試製51cm三連装砲', 3, 0, 0, 6),
            item('ts1-3', '零式水上偵察機11型乙改', 10, 1, 3, 4, 7, true),
            item('ts1-4', '一式徹甲弾改', 13, 0, 0, 10),
          ],
        },
        {
          id: 't-f1-2',
          masterId: 594,
          name: '赤城改二',
          shipType: '装甲空母',
          level: 142,
          luck: 50,
          speed: '高速',
          range: '中',
          aaCutIn: 0,
          slots: [
            item('ts2-1', '烈風改二', 6, 13, 21, 0, 7, true),
            item('ts2-2', 'F6F-5', 6, 10, 21, 10, 7, true),
            item('ts2-3', '流星改(一航戦/熟練)', 8, 3, 32, 4, 7, true),
            item('ts2-4', '彩雲(東カロリン空)', 9, 0, 12, 0, 7, true),
          ],
        },
        {
          id: 't-f1-3',
          masterId: 961,
          name: '時雨改三',
          shipType: '駆逐艦',
          level: 134,
          luck: 62,
          speed: '高速',
          range: '短',
          aaCutIn: 52,
          slots: [
            item('ts3-1', '四式水中聴音機', 18, 0, 0, 10),
            item('ts3-2', '三式爆雷投射機 集中配備', 17, 0, 0, 6),
            item('ts3-3', '二式爆雷', 17, 0, 0, 4),
          ],
        },
      ],
      fleet2: [],
      nodes: [
        {
          id: 't-o',
          label: 'O ボス',
          kind: 'boss',
          enemyAirPower: 278,
          enemyFormation: '複縦陣',
          antiAirFactor: 0.65,
          enemies: [
            { masterId: 1850, name: '戦艦レ級elite', shipType: '航空戦艦', hp: 270, armor: 130, airPower: 148 },
            { masterId: 1586, name: '空母ヲ級改flagship', shipType: '正規空母', hp: 160, armor: 120, airPower: 130 },
          ],
        },
      ],
    },
  ];
}
