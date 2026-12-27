import { summarizeDamageDistribution } from '@/classes/aerialCombat/airstrikeDamage';
import CommonCalc from '@/classes/commonCalc';
import { CAP } from '@/classes/const';
import type Enemy from '@/classes/enemy/enemy';
import type Ship from '@/classes/fleet/ship';

export interface NightAttackParams {
  ship: Ship;
  enemies: readonly Enemy[];
  ciMultiplier: number;
  manualAfterCapBonus: number;
  ammo: number;
  isCritical: boolean;
}

export interface NightAttackRow {
  enemy: Enemy;
  disabled: boolean;
  minDamage: number;
  maxDamage: number;
  death: number;
  taiha: number;
  chuha: number;
  isLandBase: boolean;
}

export interface NightAttackResult {
  baseFirePower: number;
  baseFirePowerForLandBase: number;
  ciMultiplier: number;
  preCapFirePower: number;
  postCapFirePower: number;
  finalFirePower: number;
  finalFirePowerForLandBase: number;
  criticalBonus: number;
  rows: NightAttackRow[];
}

/**
 * 夜間航空攻撃の火力と防御艦ごとのダメージ予測を算出する（計算式・丸め順は旧 AircraftNightAttackPower.vue と同一）
 */
export function calculateNightAttack(params: NightAttackParams): NightAttackResult {
  const { ship, enemies, ammo, isCritical } = params;
  const baseFirePower = ship.getAircraftNightAttackPrePower(0);
  const baseFirePowerForLandBase = ship.getAircraftNightAttackPrePower(0, true);
  const criticalBonus = ship.getProfCriticalBonus();

  const ciMultiplier = params.ciMultiplier > 0 ? params.ciMultiplier : 1;
  let power = baseFirePower * ciMultiplier;
  let powerForLandBase = baseFirePowerForLandBase * ciMultiplier;

  const preCapFirePower = power;
  power = CommonCalc.softCap(power, CAP.NIGHT);
  const postCapFirePower = power;

  const bonus = Math.max(Number(params.manualAfterCapBonus) || 0, 0);
  power *= bonus;
  powerForLandBase *= bonus;

  if (isCritical) {
    power = Math.floor(power * 1.5 * criticalBonus);
    powerForLandBase = Math.floor(powerForLandBase * 1.5 * criticalBonus);
  }

  const finalFirePower = power;
  const finalFirePowerForLandBase = powerForLandBase;
  const powers = [{ power: finalFirePower, rate: 1 }];
  const powersForLandBase = [{ power: finalFirePowerForLandBase, rate: 1 }];

  const rows: NightAttackRow[] = enemies.map((enemy) => {
    const isLandBase = Boolean(enemy.data.isLandBase);
    if (enemy.isSubmarine) {
      return {
        enemy,
        disabled: true,
        minDamage: 0,
        maxDamage: 0,
        death: 0,
        taiha: 0,
        chuha: 0,
        isLandBase,
      };
    }

    const dist = CommonCalc.getDamageDistribution(
      isLandBase ? powersForLandBase : powers,
      enemy.actualArmor,
      ammo,
      enemy.data.hp,
      true,
    );
    const summary = summarizeDamageDistribution(dist, enemy.data.hp);
    return {
      enemy,
      disabled: false,
      ...summary,
      isLandBase,
    };
  });

  return {
    baseFirePower,
    baseFirePowerForLandBase,
    ciMultiplier,
    preCapFirePower,
    postCapFirePower,
    finalFirePower,
    finalFirePowerForLandBase,
    criticalBonus,
    rows,
  };
}
