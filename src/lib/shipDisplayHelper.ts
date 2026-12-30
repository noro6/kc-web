import ShipMaster from '@/classes/fleet/shipMaster';

const RANGE_LABELS = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'] as const;

export interface HpMod4Info {
  mod: 0 | 1 | 2 | 3;
  label: '4n' | '4n-1' | '4n-2' | '4n-3';
  tone: 'danger' | 'success' | 'neutral';
}

export function formatShipName(
  ship: ShipMaster,
  needTrans: boolean,
  t: (key: string) => string,
): string {
  if (!ship.id && !ship.name) return '';
  if (needTrans) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

export function formatShipRange(range: number, t: (key: string) => string): string {
  const key = RANGE_LABELS[range];
  return key ? String(t(`Common.${key}`)) : '－';
}

export function getHpMod4Info(hp: number): HpMod4Info {
  const safeHp = Number.isFinite(hp) ? Math.floor(hp) : 0;
  const mod = (((safeHp % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  if (mod === 0) return { mod, label: '4n', tone: 'danger' };
  if (mod === 3) return { mod, label: '4n-1', tone: 'success' };
  if (mod === 2) return { mod, label: '4n-2', tone: 'neutral' };
  return { mod, label: '4n-3', tone: 'neutral' };
}

/**
 * ストッパー大破率（ShipTooltip.vue と同一式）
 */
export function calcTaihaRate(hp: number): string {
  if (!Number.isFinite(hp)) return '0.0 %';
  const curHP = Math.floor(hp);
  if (curHP <= 0) return '0.0 %';
  let count = 0;
  const border = Math.floor(curHP / 4);
  for (let i = 0; i < curHP; i += 1) {
    if (curHP - Math.floor(curHP * 0.5 + i * 0.3) <= border) count += 1;
  }
  return `${((100 * count) / curHP).toFixed(1)} %`;
}
