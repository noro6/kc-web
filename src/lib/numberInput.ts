export interface IntegerInputRange {
  min?: number;
  max?: number;
  /** true のとき min / max は入力補助（スピナー）だけに使い、手入力の値は補正しない */
  soft?: boolean;
}

/**
 * 数値入力欄の文字列を整数へ変換する。
 * 空欄や数値でない途中入力は「まだ値が決まっていない」とみなして null を返す。
 */
export function parseIntegerInput(raw: string, range: IntegerInputRange = {}): number | null {
  if (!raw.trim()) return null;
  const value = Math.floor(Number(raw));
  if (!Number.isFinite(value)) return null;
  if (range.soft) return Math.max(0, value);
  return Math.max(range.min ?? -Infinity, Math.min(range.max ?? Infinity, value));
}
