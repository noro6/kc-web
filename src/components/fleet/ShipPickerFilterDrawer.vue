<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCheckAll from '~icons/mdi/check-all';
import IconHeartCog from '~icons/mdi/heart-cog';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Const from '@/classes/const';
import type ShipFilter from '@/classes/fleet/shipFilter';
import type { VisibleShipEquipFilters } from '@/composables/shipPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { UiButton, UiDrawer, UiNumberInput, UiSlider } from '@/components/ui';

interface Props {
  open: boolean;
  shipFilter: ShipFilter;
  phase1: boolean;
  phase2: boolean;
  isStockOnly: boolean;
  visibleFilters: VisibleShipEquipFilters;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'update:phase1': [value: boolean];
  'update:phase2': [value: boolean];
  updateFilter: [updater: (draft: ShipFilter) => void];
  toggleAreaFilter: [];
  selectAreaTag: [area: number];
  reset: [];
  openBookmarks: [];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();

const isAllUncheckedHP = computed(() => (
  !props.shipFilter.HPIs4n && !props.shipFilter.HPIs4n1 && !props.shipFilter.HPIs4n2 && !props.shipFilter.HPIs4n3
));
const isAllUncheckedRemodel = computed(() => (
  !props.shipFilter.includeInitial && !props.shipFilter.includeIntermediate && !props.shipFilter.includeFinal
));
const isAllUncheckedSpeed = computed(() => !props.shipFilter.includeFast && !props.shipFilter.includeSlow);
const isAllUncheckedRange = computed(() => (
  !props.shipFilter.includeRange1
  && !props.shipFilter.includeRange2
  && !props.shipFilter.includeRange3
  && !props.shipFilter.includeRange4
));

function toggleBool(key: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    (draft as unknown as Record<string, boolean>)[key as string] = !(draft as unknown as Record<string, boolean>)[key as string];
  });
}

function cycleTri(okKey: keyof ShipFilter, ngKey: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    const rec = draft as unknown as Record<string, boolean>;
    if (rec[okKey as string]) {
      rec[okKey as string] = false;
      rec[ngKey as string] = true;
    } else if (rec[ngKey as string]) {
      rec[ngKey as string] = false;
    } else {
      rec[okKey as string] = true;
    }
  });
}

function triClass(ok: boolean, ng: boolean, disabled = false): string {
  if (disabled) return 'border-border-subtle opacity-35 cursor-not-allowed';
  if (ok) return 'border-status-success bg-status-success-soft text-status-success';
  if (ng) return 'border-status-danger bg-status-danger-soft text-status-danger';
  return 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle';
}

function toggleAllNationalities(): void {
  emit('updateFilter', (draft) => {
    const checked = draft.nationalities.some((n) => !n.isChecked);
    draft.nationalities.forEach((n) => { n.isChecked = checked; });
  });
}

function toggleNationality(index: number): void {
  emit('updateFilter', (draft) => {
    if (draft.nationalities[index]) {
      draft.nationalities[index].isChecked = !draft.nationalities[index].isChecked;
    }
  });
}

type RangeKey = 'levelRange' | 'luckRange' | 'aswRange' | 'HPRange' | 'fireRange' | 'torpedoRange' | 'nightRange';

const rangeConfigs = computed<{ key: RangeKey; label: string; min: number; max: number; disabled?: boolean }[]>(() => [
  { key: 'levelRange', label: 'Lv', min: 1, max: Const.MAX_LEVEL, disabled: !props.isStockOnly },
  { key: 'luckRange', label: t('Common.運'), min: 1, max: 200 },
  { key: 'aswRange', label: t('Common.対潜'), min: 0, max: 150 },
  { key: 'HPRange', label: t('Common.耐久'), min: 1, max: 120 },
  { key: 'fireRange', label: t('Common.火力'), min: 1, max: 200 },
  { key: 'torpedoRange', label: t('Common.雷装'), min: 0, max: 150 },
  { key: 'nightRange', label: t('Common.夜戦火力'), min: 1, max: 300 },
]);

function setRange(key: RangeKey, next: number[], minBound: number, maxBound: number): void {
  const a = Math.max(minBound, Math.min(maxBound, Math.floor(Number(next[0]) || minBound)));
  const b = Math.max(minBound, Math.min(maxBound, Math.floor(Number(next[1]) || maxBound)));
  emit('updateFilter', (draft) => {
    draft[key] = [Math.min(a, b), Math.max(a, b)];
  });
}

function setRangeEdge(key: RangeKey, edge: 0 | 1, value: number): void {
  emit('updateFilter', (draft) => {
    draft[key][edge] = value;
  });
}

const equipTriItems = computed(() => [
  { ok: 'landingCraftOK' as const, ng: 'landingCraftNG' as const, icon: 'type24.png', label: t('EType.上陸用舟艇'), disabled: false },
  { ok: 'tankOK' as const, ng: 'tankNG' as const, icon: 'type46.png', label: t('EType.特型内火艇'), disabled: false },
  { ok: 'spBomberOK' as const, ng: 'spBomberNG' as const, icon: 'type1100.png', label: t('EType.水上爆撃機'), disabled: !props.visibleFilters.spBomber },
  { ok: 'fighterOK' as const, ng: 'fighterNG' as const, icon: 'type4500.png', label: t('EType.水上戦闘機'), disabled: !props.visibleFilters.fighter },
  { ok: 'aswPlaneOK' as const, ng: 'aswPlaneNG' as const, icon: 'type25.png', label: t('EType.回転翼機'), disabled: false },
  { ok: 'commanderOK' as const, ng: 'commanderNG' as const, icon: 'type34.png', label: t('EType.司令部施設'), disabled: !props.visibleFilters.commander },
  { ok: 'armorOK' as const, ng: 'armorNG' as const, icon: 'type27.png', label: t('EType.追加装甲'), disabled: !props.visibleFilters.armor },
]);

const exEquipChecks: { key: keyof ShipFilter; labelKey: string }[] = [
  { key: 'canEquip13RadarOnly', labelKey: 'Fleet.13号電探系' },
  { key: 'canEquip22RadarOnly', labelKey: 'Fleet.22号電探系' },
  { key: 'canEquipMastRadarOnly', labelKey: 'Fleet.電探マスト' },
  { key: 'canEquipRadarOnly', labelKey: 'Fleet.その他電探' },
  { key: 'canEquipExSmallGunOnly', labelKey: 'EType.小口径主砲' },
  { key: 'canEquipExSubGunOnly', labelKey: 'EType.副砲' },
  { key: 'canEquipExCommanderOnly', labelKey: 'EType.司令部施設' },
  { key: 'canEquipExDepthChargeOnly', labelKey: 'EType.爆雷' },
  { key: 'canEquipExArmorOnly', labelKey: 'EType.追加装甲' },
  { key: 'canEquipExTankOnly', labelKey: 'EType.特型内火艇' },
];
</script>

<template>
  <UiDrawer
    :open="props.open"
    :title="t('Common.絞り込み')"
    class="w-[min(96vw,36rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-4 pb-6 text-xs">
      <!-- Top quick actions -->
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] text-text-muted">{{ t('UI.絞り込みトグル案内') }}</span>
        <UiButton variant="secondary" size="sm" @click="emit('reset')">
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.リセット') }}</span>
        </UiButton>
      </div>

      <!-- Area tag filter (stock mode) -->
      <section v-if="props.isStockOnly" class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Database.お札') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="cursor-pointer" @click="emit('toggleAreaFilter')">
            <img
              :src="assetUrl(`img/util/filtered${props.shipFilter.hasAreaOnly ? 1 : (props.shipFilter.hasNotAreaOnly ? 2 : 0)}.png`)"
              alt=""
              class="h-8 w-14 object-contain"
            />
          </button>
          <div v-if="props.shipFilter.hasAreaOnly" class="flex flex-wrap gap-1">
            <button
              v-for="area in masterStore.areaCount"
              :key="area"
              type="button"
              class="cursor-pointer rounded p-0.5 transition-opacity"
              :class="props.shipFilter.selectedArea === area || !props.shipFilter.selectedArea ? 'opacity-100 ring-1 ring-accent' : 'opacity-40 hover:opacity-75'"
              @click="emit('selectAreaTag', area)"
            >
              <img :src="assetUrl(`img/tags/area${area}_min.webp`)" alt="" class="h-9 w-8 object-contain" />
            </button>
          </div>
        </div>
      </section>

      <!-- Remodel stage -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Fleet.改造状態') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-3" :class="isAllUncheckedRemodel ? 'text-status-danger' : ''">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.includeInitial" class="accent-accent" @change="toggleBool('includeInitial')" />
            <span>{{ t('Fleet.未改造') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.includeIntermediate" class="accent-accent" @change="toggleBool('includeIntermediate')" />
            <span>{{ t('Fleet.中間改造') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.includeFinal" class="accent-accent" @change="toggleBool('includeFinal')" />
            <span>{{ t('Fleet.最終改造') }}</span>
          </label>
        </div>
      </section>

      <!-- Equippable items -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Fleet.装備搭載可否') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-3">
          <label class="inline-flex cursor-pointer items-center gap-1.5" :class="!props.visibleFilters.midgetSubmarine ? 'opacity-40' : ''">
            <input
              type="checkbox"
              :disabled="!props.visibleFilters.midgetSubmarine"
              :checked="props.shipFilter.midgetSubmarineOK"
              class="accent-accent"
              @change="toggleBool('midgetSubmarineOK')"
            />
            <span>{{ t('Fleet.甲標的') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.largeSearchlightOK" class="accent-accent" @change="toggleBool('largeSearchlightOK')" />
            <span>{{ t('Fleet.大型探照灯') }}</span>
          </label>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="item in equipTriItems"
            :key="item.ok"
            type="button"
            :disabled="item.disabled"
            class="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors"
            :class="triClass(props.shipFilter[item.ok], props.shipFilter[item.ng], item.disabled)"
            :title="item.label"
            @click="cycleTri(item.ok, item.ng)"
          >
            <img :src="assetUrl(`img/type/${item.icon}`)" alt="" class="h-5 w-5 object-contain" />
            <span class="text-[10px] font-semibold">
              {{ props.shipFilter[item.ok] ? 'OK' : (props.shipFilter[item.ng] ? 'NG' : '') }}
            </span>
          </button>
        </div>
      </section>

      <!-- Expansion slot -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('ItemList.補強増設') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            :disabled="!props.isStockOnly"
            class="cursor-pointer rounded-md border px-2.5 py-1 text-[11px] transition-colors"
            :class="triClass(props.shipFilter.isReleaseExSlotOnly, props.shipFilter.isNotReleaseExSlotOnly, !props.isStockOnly)"
            @click="cycleTri('isReleaseExSlotOnly', 'isNotReleaseExSlotOnly')"
          >
            {{ t('Fleet.開放') }}
            <span v-if="props.shipFilter.isReleaseExSlotOnly" class="ml-1 font-bold">OK</span>
            <span v-else-if="props.shipFilter.isNotReleaseExSlotOnly" class="ml-1 font-bold">NG</span>
          </button>
          <button
            type="button"
            :disabled="!props.isStockOnly"
            class="cursor-pointer rounded-md border px-2.5 py-1 text-[11px] transition-colors"
            :class="triClass(props.shipFilter.isSlotExpandedOnly, props.shipFilter.isNotSlotExpandedOnly, !props.isStockOnly)"
            @click="cycleTri('isSlotExpandedOnly', 'isNotSlotExpandedOnly')"
          >
            {{ t('Fleet.格納庫増設') }}
            <span v-if="props.shipFilter.isSlotExpandedOnly" class="ml-1 font-bold">OK</span>
            <span v-else-if="props.shipFilter.isNotSlotExpandedOnly" class="ml-1 font-bold">NG</span>
          </button>
        </div>
        <div class="grid grid-cols-2 gap-x-2 gap-y-1.5 sm:grid-cols-3">
          <label
            v-for="chk in exEquipChecks"
            :key="chk.key"
            class="inline-flex cursor-pointer items-center gap-1.5 text-[11px]"
          >
            <input
              type="checkbox"
              :checked="Boolean(props.shipFilter[chk.key])"
              class="accent-accent"
              @change="toggleBool(chk.key)"
            />
            <span class="truncate">{{ t(chk.labelKey) }}</span>
          </label>
        </div>
      </section>

      <!-- HP 4n / Speed / Range -->
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div class="flex flex-col gap-1.5">
          <div class="text-[11px] font-medium text-text-secondary">{{ t('Common.耐久') }}</div>
          <div class="flex flex-wrap gap-2 text-[11px]" :class="isAllUncheckedHP ? 'text-status-danger' : ''">
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.HPIs4n1" class="accent-accent" @change="toggleBool('HPIs4n1')" />4n-1</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.HPIs4n2" class="accent-accent" @change="toggleBool('HPIs4n2')" />4n-2</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.HPIs4n3" class="accent-accent" @change="toggleBool('HPIs4n3')" />4n-3</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.HPIs4n" class="accent-accent" @change="toggleBool('HPIs4n')" />4n</label>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <div class="text-[11px] font-medium text-text-secondary">{{ t('Common.速力') }}</div>
          <div class="flex flex-wrap gap-2 text-[11px]" :class="isAllUncheckedSpeed ? 'text-status-danger' : ''">
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeFast" class="accent-accent" @change="toggleBool('includeFast')" />{{ t('Fleet.高速') }}</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeSlow" class="accent-accent" @change="toggleBool('includeSlow')" />{{ t('Fleet.低速') }}</label>
          </div>
        </div>
        <div class="flex flex-col gap-1.5">
          <div class="text-[11px] font-medium text-text-secondary">{{ t('Common.射程') }}</div>
          <div class="flex flex-wrap gap-2 text-[11px]" :class="isAllUncheckedRange ? 'text-status-danger' : ''">
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeRange1" class="accent-accent" @change="toggleBool('includeRange1')" />{{ t('Common.短') }}</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeRange2" class="accent-accent" @change="toggleBool('includeRange2')" />{{ t('Common.中') }}</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeRange3" class="accent-accent" @change="toggleBool('includeRange3')" />{{ t('Common.長') }}</label>
            <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.includeRange4" class="accent-accent" @change="toggleBool('includeRange4')" />{{ t('Common.超長') }}</label>
          </div>
        </div>
      </section>

      <!-- Nationality -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Database.国籍') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
          <UiButton variant="secondary" size="sm" class="h-6 px-2 text-[10px]" @click="toggleAllNationalities">
            <IconCheckAll class="h-3.5 w-3.5" />
            <span>{{ t('Database.一括チェック') }}</span>
          </UiButton>
        </div>
        <div class="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[11px] sm:grid-cols-4">
          <label
            v-for="(nat, idx) in props.shipFilter.nationalities"
            :key="nat.value"
            class="inline-flex cursor-pointer items-center gap-1.5"
          >
            <input type="checkbox" :checked="nat.isChecked" class="accent-accent" @change="toggleNationality(idx)" />
            <span>{{ t(`Database.${nat.text}`) }}</span>
          </label>
        </div>
      </section>

      <!-- Slot counts -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Fleet.装備スロット数') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-3 text-[11px]">
          <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :disabled="props.shipFilter.slotCount3 || props.shipFilter.slotCount4 || props.shipFilter.slotCount5" :checked="props.shipFilter.slotCount2" class="accent-accent" @change="toggleBool('slotCount2')" />{{ t('Fleet.2スロ以上') }}</label>
          <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :disabled="props.shipFilter.slotCount4 || props.shipFilter.slotCount5" :checked="props.shipFilter.slotCount3" class="accent-accent" @change="toggleBool('slotCount3')" />{{ t('Fleet.3スロ以上') }}</label>
          <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :disabled="props.shipFilter.slotCount5" :checked="props.shipFilter.slotCount4" class="accent-accent" @change="toggleBool('slotCount4')" />{{ t('Fleet.4スロ以上') }}</label>
          <label class="inline-flex cursor-pointer items-center gap-1"><input type="checkbox" :checked="props.shipFilter.slotCount5" class="accent-accent" @change="toggleBool('slotCount5')" />{{ t('Fleet.5スロ以上') }}</label>
        </div>
      </section>

      <!-- Other & Bookmarks -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.その他') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
          <UiButton variant="secondary" size="sm" class="h-6 border-pink-400/60 px-2 text-[10px] text-pink-500" @click="emit('openBookmarks')">
            <IconHeartCog class="h-3.5 w-3.5" />
            <span>{{ t('Fleet.お気に入り編集') }}</span>
          </UiButton>
        </div>
        <div class="flex flex-wrap gap-3 text-[11px]">
          <label class="inline-flex cursor-pointer items-center gap-1.5" :class="!props.visibleFilters.escortCarrier ? 'opacity-40' : ''">
            <input type="checkbox" :disabled="!props.visibleFilters.escortCarrier" :checked="props.shipFilter.escortCarrierOnly" class="accent-accent" @change="toggleBool('escortCarrierOnly')" />
            <span>{{ t('Fleet.護衛空母') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.onlyAutoOASW" class="accent-accent" @change="toggleBool('onlyAutoOASW')" />
            <span>{{ t('Fleet.自動先制対潜') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.onlyBookmarked" class="accent-accent" @change="toggleBool('onlyBookmarked')" />
            <span>{{ t('Fleet.お気に入り') }}</span>
          </label>
          <label v-if="props.isStockOnly" class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.shipFilter.onlyMarriage" class="accent-accent" @change="toggleBool('onlyMarriage')" />
            <span>{{ t('Fleet.ケッコン艦') }}</span>
          </label>
        </div>
      </section>

      <!-- Implementation Phase -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Fleet.実装') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex gap-3 text-[11px]" :class="!props.phase1 && !props.phase2 ? 'text-status-danger' : ''">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.phase1" class="accent-accent" @change="emit('update:phase1', !props.phase1)" />
            <span>{{ t('Fleet.第1期') }}</span>
          </label>
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="props.phase2" class="accent-accent" @change="emit('update:phase2', !props.phase2)" />
            <span>{{ t('Fleet.第2期') }}</span>
          </label>
        </div>
      </section>

      <!-- Status ranges -->
      <section class="flex flex-col gap-2.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Fleet.ステータス') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div
          v-for="cfg in rangeConfigs"
          :key="cfg.key"
          class="flex items-center gap-2"
          :class="cfg.disabled ? 'opacity-40' : ''"
        >
          <span class="w-16 shrink-0 text-[11px] text-text-secondary">{{ cfg.label }}</span>
          <UiNumberInput
            :model-value="props.shipFilter[cfg.key][0]"
            :min="cfg.min"
            :max="props.shipFilter[cfg.key][1]"
            :disabled="cfg.disabled"
            class="h-7 w-14 shrink-0 text-right text-[11px] tabular-nums"
            @update:model-value="(v) => setRangeEdge(cfg.key, 0, v)"
          />
          <UiSlider
            :model-value="props.shipFilter[cfg.key]"
            :min="cfg.min"
            :max="cfg.max"
            :disabled="cfg.disabled"
            class="flex-1"
            @update:model-value="(v) => setRange(cfg.key, v, cfg.min, cfg.max)"
          />
          <UiNumberInput
            :model-value="props.shipFilter[cfg.key][1]"
            :min="props.shipFilter[cfg.key][0]"
            :max="cfg.max"
            :disabled="cfg.disabled"
            class="h-7 w-14 shrink-0 text-right text-[11px] tabular-nums"
            @update:model-value="(v) => setRangeEdge(cfg.key, 1, v)"
          />
        </div>
      </section>
    </div>
  </UiDrawer>
</template>
