<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconCheck from '~icons/mdi/check';
import IconCheckAll from '~icons/mdi/check-all';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import {
  SHIP_NATIONALITIES,
  type ShipManagerFilterState,
  type TriStateFilter,
} from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';
import {
  UiButton,
  UiDialog,
  UiInput,
  UiNumberInput,
  UiSlider,
} from '@/components/ui';

interface Props {
  open: boolean;
  filter: ShipManagerFilterState;
  maxAreas: number;
  filteredCount: number;
  allCount: number;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'update:filter': [value: ShipManagerFilterState];
  reset: [];
}>();

const { t } = useI18n();

function patch(partial: Partial<ShipManagerFilterState>): void {
  emit('update:filter', { ...props.filter, ...partial });
}

function cycleTriState(current: TriStateFilter): TriStateFilter {
  if (current === 'all') return 'only';
  if (current === 'only') return 'without';
  return 'all';
}

function setRange(
  key: 'levelRange' | 'luckRange' | 'aswRange' | 'luckImpRange' | 'aswImpRange',
  values: number[],
): void {
  if (values.length < 2) return;
  const a = Math.round(values[0]);
  const b = Math.round(values[1]);
  patch({ [key]: [Math.min(a, b), Math.max(a, b)] } as Partial<ShipManagerFilterState>);
}

function setRangeBound(
  key: 'levelRange' | 'luckRange' | 'aswRange' | 'luckImpRange' | 'aswImpRange',
  index: 0 | 1,
  val: number,
  minBound: number,
  maxBound: number,
): void {
  const current = props.filter[key];
  const clamped = Math.max(minBound, Math.min(maxBound, Math.round(val)));
  const next: [number, number] = index === 0
    ? [Math.min(clamped, current[1]), current[1]]
    : [current[0], Math.max(clamped, current[0])];
  patch({ [key]: next } as Partial<ShipManagerFilterState>);
}

function toggleType(idx: number): void {
  const set = new Set(props.filter.selectedTypeIndices);
  if (set.has(idx)) set.delete(idx);
  else set.add(idx);
  patch({ selectedTypeIndices: Array.from(set).sort((a, b) => a - b) });
}

function toggleAllTypes(): void {
  const allSelected = props.filter.selectedTypeIndices.length === Const.SHIP_TYPES_ALT.length;
  patch({
    selectedTypeIndices: allSelected ? [] : Const.SHIP_TYPES_ALT.map((_, i) => i),
  });
}

function toggleNationality(value: number): void {
  const set = new Set(props.filter.selectedNationalityValues);
  if (set.has(value)) set.delete(value);
  else set.add(value);
  patch({ selectedNationalityValues: Array.from(set).sort((a, b) => a - b) });
}

function toggleAllNationalities(): void {
  const allSelected = props.filter.selectedNationalityValues.length === SHIP_NATIONALITIES.length;
  patch({
    selectedNationalityValues: allSelected ? [] : SHIP_NATIONALITIES.map((n) => n.value),
  });
}

function toggleArea(area: number): void {
  if (area === -1) {
    patch({ visibleNoArea: !props.filter.visibleNoArea });
    return;
  }
  const set = new Set(props.filter.selectedAreas);
  if (set.has(area)) set.delete(area);
  else set.add(area);
  patch({ selectedAreas: Array.from(set).sort((a, b) => a - b) });
}

function toggleAllAreas(): void {
  const allSelected = props.filter.selectedAreas.length === props.maxAreas && props.filter.visibleNoArea;
  patch({
    selectedAreas: allSelected ? [] : Array.from({ length: props.maxAreas }, (_, i) => i + 1),
    visibleNoArea: !allSelected,
  });
}

function triStateBtnClass(state: TriStateFilter): string {
  if (state === 'only') return 'border-status-success/60 bg-status-success-soft text-status-success';
  if (state === 'without') return 'border-status-danger/60 bg-status-danger-soft text-status-danger';
  return 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle';
}

function toggleChipClass(active: boolean): string {
  return active
    ? 'border-accent/60 bg-accent-soft font-medium text-accent'
    : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle';
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.絞り込み')"
    class="w-[min(96vw,50rem)]"
    body-class="max-h-[72vh] space-y-5 p-4 text-xs"
    @update:open="(val) => emit('update:open', val)"
  >
    <!-- 基本条件 -->
    <section class="space-y-2.5">
      <div class="flex items-center gap-3">
        <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Database.基本条件') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div class="relative w-full sm:w-52">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            :model-value="props.filter.searchWord"
            :placeholder="t('Database.名称検索')"
            class="h-8 pr-7 pl-7 text-xs"
            @update:model-value="(val) => patch({ searchWord: String(val) })"
          />
          <button
            v-if="props.filter.searchWord"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            @click="patch({ searchWord: '' })"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3">
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors disabled:opacity-40"
            :class="toggleChipClass(props.filter.onlyStock)"
            :disabled="props.filter.onlyNoStock"
            @click="patch({ onlyStock: !props.filter.onlyStock })"
          >
            <IconCheck v-if="props.filter.onlyStock" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Database.未着任艦非表示') }}</span>
          </button>
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors disabled:opacity-40"
            :class="toggleChipClass(props.filter.onlyNoStock)"
            :disabled="props.filter.onlyStock"
            @click="patch({ onlyNoStock: !props.filter.onlyNoStock })"
          >
            <IconCheck v-if="props.filter.onlyNoStock" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Database.未着任艦のみ') }}</span>
          </button>
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors"
            :class="toggleChipClass(props.filter.onlyBookmarked)"
            @click="patch({ onlyBookmarked: !props.filter.onlyBookmarked })"
          >
            <IconCheck v-if="props.filter.onlyBookmarked" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Fleet.お気に入り') }}</span>
          </button>
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors"
            :class="toggleChipClass(props.filter.onlyMarriage)"
            @click="patch({ onlyMarriage: !props.filter.onlyMarriage })"
          >
            <IconCheck v-if="props.filter.onlyMarriage" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Fleet.ケッコン艦') }}</span>
          </button>
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors"
            :class="triStateBtnClass(props.filter.exSlotFilter)"
            @click="patch({ exSlotFilter: cycleTriState(props.filter.exSlotFilter) })"
          >
            <IconCheck v-if="props.filter.exSlotFilter === 'only'" class="h-3 w-3 shrink-0" />
            <IconClose v-else-if="props.filter.exSlotFilter === 'without'" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Fleet.補強増設') }}</span>
          </button>
          <button
            type="button"
            class="flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-[11px] transition-colors"
            :class="triStateBtnClass(props.filter.slotExpandedFilter)"
            @click="patch({ slotExpandedFilter: cycleTriState(props.filter.slotExpandedFilter) })"
          >
            <IconCheck v-if="props.filter.slotExpandedFilter === 'only'" class="h-3 w-3 shrink-0" />
            <IconClose v-else-if="props.filter.slotExpandedFilter === 'without'" class="h-3 w-3 shrink-0" />
            <span class="truncate">{{ t('Fleet.格納庫増設') }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- 改造状態・実装期・速力 -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <section class="space-y-2">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Fleet.改造状態') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.includeInitial)"
            @click="patch({ includeInitial: !props.filter.includeInitial })"
          >
            {{ t('Fleet.未改造') }}
          </button>
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.includeIntermediate)"
            @click="patch({ includeIntermediate: !props.filter.includeIntermediate })"
          >
            {{ t('Fleet.中間改造') }}
          </button>
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.includeFinal)"
            @click="patch({ includeFinal: !props.filter.includeFinal })"
          >
            {{ t('Fleet.最終改造') }}
          </button>
        </div>
      </section>

      <section class="space-y-2">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Fleet.実装') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.phase1)"
            @click="patch({ phase1: !props.filter.phase1 })"
          >
            {{ t('Fleet.第1期') }}
          </button>
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.phase2)"
            @click="patch({ phase2: !props.filter.phase2 })"
          >
            {{ t('Fleet.第2期') }}
          </button>
        </div>
      </section>

      <section class="space-y-2">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Common.速力') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.includeFast)"
            @click="patch({ includeFast: !props.filter.includeFast })"
          >
            {{ t('Fleet.高速') }}
          </button>
          <button
            type="button"
            class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
            :class="toggleChipClass(props.filter.includeSlow)"
            @click="patch({ includeSlow: !props.filter.includeSlow })"
          >
            {{ t('Fleet.低速') }}
          </button>
        </div>
      </section>
    </div>

    <!-- ステータス範囲 -->
    <section class="space-y-2.5">
      <div class="flex items-center gap-3">
        <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Fleet.ステータス') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
      </div>

      <div class="space-y-2.5">
        <div
          v-for="row in ([
            { key: 'levelRange', minLabel: 'Database.Lv下限', maxLabel: 'Database.Lv上限', min: 1, max: Const.MAX_LEVEL },
            { key: 'luckRange', minLabel: 'Database.運下限', maxLabel: 'Database.運上限', min: 1, max: 200 },
            { key: 'aswRange', minLabel: 'Database.対潜下限', maxLabel: 'Database.対潜上限', min: 0, max: 200 },
            { key: 'luckImpRange', minLabel: 'Database.運改修下限', maxLabel: 'Database.運改修上限', min: 0, max: 100 },
            { key: 'aswImpRange', minLabel: 'Database.対潜改修下限', maxLabel: 'Database.対潜改修上限', min: 0, max: 9 },
          ] as const)"
          :key="row.key"
          class="flex items-center gap-2.5"
        >
          <label class="w-20 shrink-0 sm:w-24">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t(row.minLabel) }}</span>
            <UiNumberInput
              :model-value="props.filter[row.key][0]"
              :min="row.min"
              :max="props.filter[row.key][1]"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(val) => setRangeBound(row.key, 0, val, row.min, row.max)"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="props.filter[row.key]"
              :min="row.min"
              :max="row.max"
              @update:model-value="(vals) => setRange(row.key, vals)"
            />
          </div>
          <label class="w-20 shrink-0 sm:w-24">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t(row.maxLabel) }}</span>
            <UiNumberInput
              :model-value="props.filter[row.key][1]"
              :min="props.filter[row.key][0]"
              :max="row.max"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(val) => setRangeBound(row.key, 1, val, row.min, row.max)"
            />
          </label>
        </div>
      </div>
    </section>

    <!-- 耐久・装備搭載可否 -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
      <section class="space-y-2">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Common.耐久') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.HPIs4n1)" @click="patch({ HPIs4n1: !props.filter.HPIs4n1 })">4n - 1</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.HPIs4n2)" @click="patch({ HPIs4n2: !props.filter.HPIs4n2 })">4n - 2</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.HPIs4n3)" @click="patch({ HPIs4n3: !props.filter.HPIs4n3 })">4n - 3</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.HPIs4n)" @click="patch({ HPIs4n: !props.filter.HPIs4n })">4n</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.addHP0)" @click="patch({ addHP0: !props.filter.addHP0 })">{{ t('Database.耐久改修2') }} +0</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.addHP1)" @click="patch({ addHP1: !props.filter.addHP1 })">{{ t('Database.耐久改修2') }} +1</button>
          <button type="button" class="h-7 cursor-pointer rounded-md border px-2 text-[11px]" :class="toggleChipClass(props.filter.addHP2)" @click="patch({ addHP2: !props.filter.addHP2 })">{{ t('Database.耐久改修2') }} +2</button>
        </div>
      </section>

      <section class="space-y-2">
        <div class="flex items-center gap-2">
          <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Fleet.装備搭載可否') }}</span>
          <div class="h-px flex-1 bg-border-subtle"></div>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2"
            :class="triStateBtnClass(props.filter.daihatsuFilter)"
            @click="patch({ daihatsuFilter: cycleTriState(props.filter.daihatsuFilter) })"
          >
            <img :src="assetUrl('img/type/type24.png')" alt="daihatsu" class="h-5 w-5 object-contain" />
            <IconCheck v-if="props.filter.daihatsuFilter === 'only'" class="h-3.5 w-3.5" />
            <IconClose v-else-if="props.filter.daihatsuFilter === 'without'" class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border px-2"
            :class="triStateBtnClass(props.filter.tankFilter)"
            @click="patch({ tankFilter: cycleTriState(props.filter.tankFilter) })"
          >
            <img :src="assetUrl('img/type/type46.png')" alt="tank" class="h-5 w-5 object-contain" />
            <IconCheck v-if="props.filter.tankFilter === 'only'" class="h-3.5 w-3.5" />
            <IconClose v-else-if="props.filter.tankFilter === 'without'" class="h-3.5 w-3.5" />
          </button>
        </div>
      </section>
    </div>

    <!-- 艦種 -->
    <section class="space-y-2">
      <div class="flex items-center gap-2">
        <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Database.艦種') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
        <UiButton variant="outline" size="xs" @click="toggleAllTypes">
          <IconCheckAll class="mr-1 h-3.5 w-3.5" />
          {{ t('Database.一括チェック') }}
        </UiButton>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(item, idx) in Const.SHIP_TYPES_ALT"
          :key="`stype-${idx}`"
          type="button"
          class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
          :class="toggleChipClass(props.filter.selectedTypeIndices.includes(idx))"
          @click="toggleType(idx)"
        >
          {{ t(`SType.${item.text}`) }}
        </button>
      </div>
    </section>

    <!-- 国籍 -->
    <section class="space-y-2">
      <div class="flex items-center gap-2">
        <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Database.国籍') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
        <UiButton variant="outline" size="xs" @click="toggleAllNationalities">
          <IconCheckAll class="mr-1 h-3.5 w-3.5" />
          {{ t('Database.一括チェック') }}
        </UiButton>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="item in SHIP_NATIONALITIES"
          :key="`nat-${item.value}`"
          type="button"
          class="h-7 cursor-pointer rounded-md border px-2 text-[11px]"
          :class="toggleChipClass(props.filter.selectedNationalityValues.includes(item.value))"
          @click="toggleNationality(item.value)"
        >
          {{ t(`Database.${item.text}`) }}
        </button>
      </div>
    </section>

    <!-- お札 -->
    <section class="space-y-2">
      <div class="flex items-center gap-2">
        <span class="shrink-0 text-[11px] font-medium text-text-secondary">{{ t('Database.お札') }}</span>
        <div class="h-px flex-1 bg-border-subtle"></div>
        <UiButton variant="outline" size="xs" @click="toggleAllAreas">
          <IconCheckAll class="mr-1 h-3.5 w-3.5" />
          {{ t('Database.一括チェック') }}
        </UiButton>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="area in props.maxAreas"
          :key="`area-${area}`"
          type="button"
          class="cursor-pointer rounded transition-opacity"
          :class="props.filter.selectedAreas.includes(area) ? 'opacity-100 ring-2 ring-accent/60' : 'opacity-35 hover:opacity-70'"
          @click="toggleArea(area)"
        >
          <img :src="assetUrl(`img/tags/area${area}.webp`)" :alt="`area-${area}`" class="h-[60px] w-[44px] object-contain" />
        </button>
        <button
          type="button"
          class="ml-2 cursor-pointer rounded border-2 px-2 py-2 text-[11px] transition-opacity [writing-mode:vertical-rl]"
          :class="props.filter.visibleNoArea
            ? 'border-accent bg-accent-soft font-medium text-accent opacity-100'
            : 'border-border-strong text-text-muted opacity-45 hover:opacity-75'"
          @click="toggleArea(-1)"
        >
          {{ t('Database.札なし') }}
        </button>
      </div>
    </section>

    <template #footer>
      <span class="mr-auto text-[11px] text-text-muted tabular-nums">
        {{ props.filteredCount }}{{ props.isNotJapanese ? '' : '隻' }} / {{ props.allCount }}{{ props.isNotJapanese ? '' : '隻' }}
      </span>
      <UiButton variant="ghost" size="sm" @click="emit('reset')">
        {{ t('Common.リセット') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
