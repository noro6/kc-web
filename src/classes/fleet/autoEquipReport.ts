import { hasRocketBarrage } from './aaGunEquip';
import { AutoEquipRequirement, shipHasRequirement } from './autoEquip';
import { dayAttackTriggers } from './dayAttackEquip';
import { nightAttackTriggers } from './nightAttackEquip';
import { hasOpeningTorpedo } from './openingTorpedoEquip';
import Ship from './ship';

export type AutoEquipCheck = {
  /** ダイアログのどの入力か。必須装備は requirement id */
  key: string;
  labelKey: string;
  met: boolean;
};

/** 実行時に指定していた条件。並びはダイアログの上から */
export type AutoEquipCheckRequest = {
  dayAttackId: string;
  dayAttackLabelKey: string;
  nightAttackId: string;
  nightAttackLabelKey: string;
  openingAsw: boolean;
  openingTorpedo: boolean;
  rocketBarrage: boolean;
  speed: number;
  speedLabelKey: string;
  requirements: AutoEquipRequirement[];
};

/**
 * 載せた結果が、指定した条件を満たしているか
 * 昼戦特殊攻撃、夜間特殊攻撃、先制対潜、先制雷撃、噴進弾幕、速力、搭載必須の順
 */
export function listAutoEquipChecks(ship: Ship, request: AutoEquipCheckRequest): AutoEquipCheck[] {
  const checks: AutoEquipCheck[] = [];
  if (request.dayAttackId) {
    checks.push({
      key: 'day',
      labelKey: request.dayAttackLabelKey,
      met: dayAttackTriggers(ship, request.dayAttackId),
    });
  }
  if (request.nightAttackId) {
    checks.push({
      key: 'night',
      labelKey: request.nightAttackLabelKey,
      met: nightAttackTriggers(ship, request.nightAttackId),
    });
  }
  if (request.openingAsw) {
    checks.push({ key: 'openingAsw', labelKey: 'Fleet.先制対潜', met: ship.enabledTSBK });
  }
  if (request.openingTorpedo) {
    checks.push({ key: 'openingTorpedo', labelKey: 'Fleet.先制雷撃', met: hasOpeningTorpedo(ship) });
  }
  if (request.rocketBarrage) {
    checks.push({ key: 'rocketBarrage', labelKey: 'Fleet.噴進', met: hasRocketBarrage(ship) });
  }
  if (request.speed > 0) {
    checks.push({ key: 'speed', labelKey: request.speedLabelKey, met: ship.speed >= request.speed });
  }
  for (let i = 0; i < request.requirements.length; i += 1) {
    const requirement = request.requirements[i];
    checks.push({
      key: requirement.id,
      labelKey: requirement.labelKey,
      met: shipHasRequirement(ship, requirement),
    });
  }
  return checks;
}
