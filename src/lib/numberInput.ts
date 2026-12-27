export interface NumberInputRange {
  min?: number;
  max?: number;
  /** true のとき min / max は入力補助（スピナー）だけに使い、手入力の値は補正しない */
  soft?: boolean;
  /** false のときは小数入力を許可する（デフォルト true） */
  integer?: boolean;
}

export type IntegerInputRange = Omit<NumberInputRange, 'integer'>;

/**
 * 数値入力欄の文字列を数値へ変換する。
 * 空欄や入力途中の符号・小数点などは「まだ値が決まっていない」とみなして null を返す。
 */
export function parseNumberInput(raw: string, range: NumberInputRange = {}): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const isInteger = range.integer !== false;
  const value = isInteger ? Math.floor(parsed) : parsed;
  if (range.soft) return isInteger ? Math.max(0, value) : value;
  return Math.max(range.min ?? -Infinity, Math.min(range.max ?? Infinity, value));
}

/**
 * 数値入力欄の文字列を整数へ変換する。
 * 空欄や数値でない途中入力は「まだ値が決まっていない」とみなして null を返す。
 */
export function parseIntegerInput(raw: string, range: IntegerInputRange = {}): number | null {
  return parseNumberInput(raw, { ...range, integer: true });
}
