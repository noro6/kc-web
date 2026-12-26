import { toRaw } from 'vue';
import KcWebDatabase from '@/classes/db';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type ItemPreset from '@/classes/item/itemPreset';
import type ItemStock from '@/classes/item/itemStock';
import type Quest from '@/classes/quest';
import type OutputHistory from '@/classes/saveData/outputHistory';
import type SaveData from '@/classes/saveData/saveData';
import type { DeckRecord, FolderRecord } from '@/classes/saveData/saveDataRecord';
import type SiteSetting from '@/classes/siteSetting';

export interface SimpleTableLike<T, K = string | number> {
  get(key: K): Promise<T | undefined>;
  put(item: T, key?: K): Promise<unknown>;
}

export interface CollectionTableLike<T> {
  toArray(): Promise<T[]>;
  clear(): Promise<void>;
  bulkAdd(items: T[]): Promise<unknown>;
}

export interface RecordTableLike<T, K = string> {
  get(key: K): Promise<T | undefined>;
  put(item: T, key?: K): Promise<unknown>;
  delete(key: K): Promise<void>;
  toArray(): Promise<T[]>;
  clear(): Promise<void>;
  bulkPut(items: T[]): Promise<unknown>;
  bulkDelete(keys: K[]): Promise<void>;
}

export interface SettingDbLike {
  setting: SimpleTableLike<SiteSetting, string>;
}

export interface SaveDataDbLike {
  savedata: SimpleTableLike<SaveData, string>;
  folders: RecordTableLike<FolderRecord, string>;
  decks: RecordTableLike<DeckRecord, string>;
}

export interface StockDbLike {
  items: CollectionTableLike<ItemStock>;
  ships: CollectionTableLike<ShipStock>;
  itemPresets: CollectionTableLike<ItemPreset>;
  manualEnemies: CollectionTableLike<EnemyMaster>;
  outputHistories: CollectionTableLike<OutputHistory>;
  quests: CollectionTableLike<Quest>;
}

export interface KcWebDatabaseLike extends SettingDbLike, SaveDataDbLike, StockDbLike {}

let dbInstance: KcWebDatabase | null = null;

/**
 * Dexie インスタンスを遅延生成して返す（Node テスト時に import だけで IndexedDB に触れないため）
 */
export function getKcWebDatabase(): KcWebDatabase {
  if (!dbInstance) {
    dbInstance = new KcWebDatabase();
  }
  return dbInstance;
}

/**
 * Vue の Proxy を剥がして IndexedDB の structuredClone 可能なプレーンオブジェクトに変換する
 */
export function toPlainRecord<T>(value: T): T {
  const raw = toRaw(value);
  return JSON.parse(JSON.stringify(raw)) as T;
}
