export type ItemPresetScope = 'ship' | 'airbase';

export interface PresetItem {
  /** 装備id */
  id: number;
  /** 改修値 */
  remodel: number;
  /** 理想id */
  assumedId?: number;
}

/**
 * 旧装備プリセットデータ構造
 * @interface OldItemPreset
 */
export interface OldItemPreset {
  /** id */
  id: number;

  /** プリセット名称 */
  name: string;

  /** プリセット装備 */
  itemIds: number[];

  /** プリセット補強増設装備 */
  exItemId: number;
}

function clonePresetItem(item?: PresetItem | null): PresetItem {
  if (!item) return { id: 0, remodel: 0 };
  const cloned: PresetItem = {
    id: Number(item.id) || 0,
    remodel: Number(item.remodel) || 0,
  };
  if (item.assumedId) {
    cloned.assumedId = Number(item.assumedId);
  }
  return cloned;
}

/**
 * 装備プリセット
 * @export
 * @class ItemPreset
 */
export default class ItemPreset {
  /** id */
  public id = 0;

  /** プリセット名称 */
  public name = '';

  /** プリセット装備 */
  public items = [] as PresetItem[];

  /** プリセット補強増設装備 */
  public exItem: PresetItem = { id: 0, remodel: 0 };

  /** 足りないかどうか */
  public isLack = false;

  /** 用途（艦娘用 / 基地用）。未設定時は中身から自動判定 */
  public scope?: ItemPresetScope;

  /** ピン留め状態 */
  public pinned?: boolean;

  /** メモ */
  public memo?: string;

  /**
   * 旧プリセデータを変換
   * @static
   * @param {(ItemPreset | OldItemPreset)[]} oldPresets
   * @return {*}  {ItemPreset[]}
   * @memberof ItemPreset
   */
  public static convertOldItemPresets(oldPresets: (ItemPreset | OldItemPreset)[]): ItemPreset[] {
    if (!oldPresets || !oldPresets.length) {
      return [];
    }
    const presets: ItemPreset[] = [];
    for (let i = 0; i < oldPresets.length; i += 1) {
      const old = oldPresets[i];
      if (!old || typeof old !== 'object') continue;
      if ('items' in old && 'exItem' in old) {
        const preset = new ItemPreset();
        preset.id = Number(old.id) || 0;
        preset.name = typeof old.name === 'string' ? old.name : '';
        preset.items = Array.isArray(old.items) ? old.items.map((item) => clonePresetItem(item)) : [];
        preset.exItem = clonePresetItem(old.exItem);
        if (old.scope === 'ship' || old.scope === 'airbase') {
          preset.scope = old.scope;
        }
        if (old.pinned) {
          preset.pinned = true;
        }
        if (typeof old.memo === 'string' && old.memo.length > 0) {
          preset.memo = old.memo;
        }
        presets.push(preset);
      } else if ('itemIds' in old && 'exItemId' in old) {
        const newPreset = new ItemPreset();
        newPreset.id = Number(old.id) || 0;
        newPreset.name = typeof old.name === 'string' ? old.name : '';
        if (Array.isArray(old.itemIds)) {
          for (let j = 0; j < old.itemIds.length; j += 1) {
            newPreset.items.push({ id: Number(old.itemIds[j]) || 0, remodel: 0 });
          }
        }
        newPreset.exItem = { id: Number(old.exItemId) || 0, remodel: 0 };
        presets.push(newPreset);
      }
    }

    const seen = new Set<number>();
    let needsRenumber = false;
    for (let i = 0; i < presets.length; i += 1) {
      const id = presets[i].id;
      if (id <= 0 || seen.has(id)) {
        needsRenumber = true;
        break;
      }
      seen.add(id);
    }
    if (needsRenumber) {
      for (let i = 0; i < presets.length; i += 1) {
        presets[i].id = i + 1;
      }
    }

    return presets;
  }
}
