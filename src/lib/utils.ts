import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind クラスを衝突解消しつつ結合する */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Vite の base パス（`/` または `/kc-web/`）を考慮して public 配下アセット URL を解決する */
export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalized = path.replace(/^\/+/, '');
  return `${base}${normalized}`;
}
