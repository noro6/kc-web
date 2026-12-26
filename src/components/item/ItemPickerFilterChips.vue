<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconEyeOffOutline from '~icons/mdi/eye-off-outline';
import Const from '@/classes/const';
import type { ItemStatusFilterPreset } from '@/classes/siteSetting';
import { getPickerStatusLabelKey, type ItemPickerFilterState } from '@/composables/itemPickerFilter';

interface Props {
  state: ItemPickerFilterState;
  statusFilterPresets: ItemStatusFilterPreset[];
  blacklistCount: number;
  displayBonusKey: string;
  isAirbaseMode: boolean;
  isBatchMode: boolean;
  /** 性能値を表示する一覧かどうか（改修値・シナジー無効の切替を出す） */
  showsStatus: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  patchState: [patch: Partial<ItemPickerFilterState>];
  applyPreset: [preset: ItemStatusFilterPreset];
  removePreset: [preset: ItemStatusFilterPreset];
  openBlacklist: [];
}>();

const { t, locale } = useI18n();

type BooleanKey = {
  [K in keyof ItemPickerFilterState]: ItemPickerFilterState[K] extends boolean ? K : never
}[keyof ItemPickerFilterState];

interface ToggleChip {
  key: BooleanKey;
  label: string;
}

const CHIP_CLASS = 'h-6 cursor-pointer rounded-full border px-2.5 transition-colors max-sm:h-9 max-sm:px-3.5';
const TRI_STATE_OPTIONS = [
  { value: 0, text: '指定なし' },
  { value: 1, text: 'あり' },
  { value: 2, text: 'なし' },
];

const showsDetailFilters = computed(() => !props.isBatchMode || !props.state.isCheckedOnly);

const triStates = computed(() => {
  const list: { key: 'affectingRangeState' | 'landBaseAttackState'; label: string }[] = [];
  if (!props.isAirbaseMode) list.push({ key: 'affectingRangeState', label: t('ItemList.射程増加') });
  if (props.state.type === 7 && !props.state.isEnemyMode) {
    list.push({ key: 'landBaseAttackState', label: t('ItemList.対地攻撃') });
  }
  return list;
});

const mainToggles = computed<ToggleChip[]>(() => {
  const { type, isEnemyMode } = props.state;
  const list: ToggleChip[] = [];
  if ([-1, 6, 7, 8].includes(type)) list.push({ key: 'onlyNightAircraft', label: t('ItemList.夜間機') });
  if (Const.ATTACKERS.includes(type) || type === -1 || type === 1100) {
    list.push({ key: 'onlyAAResistAircraft', label: t('ItemList.射撃回避') });
  }
  if (!isEnemyMode && props.displayBonusKey) list.push({ key: 'isSpecialOnly', label: t('ItemList.特効装備') });
  return list;
});

const subTypeToggles = computed<ToggleChip[]>(() => {
  if (props.state.type === 14) {
    return [
      { key: 'includeSonar', label: t('EType.ソナー') },
      { key: 'includeDepthCharge', label: t('EType.爆雷') },
      { key: 'includeDepthChargeLauncher', label: t('EType.爆雷投射機') },
    ];
  }
  if (props.state.type === 5) {
    return [
      { key: 'includeTorpedo', label: t('EType.魚雷') },
      { key: 'includeSPTorpedo', label: t('EType.特殊潜航艇') },
      { key: 'includeSVTorpedo', label: t('EType.潜水艦魚雷') },
    ];
  }
  return [];
});

const statusToggles = computed<ToggleChip[]>(() => {
  const list: ToggleChip[] = [];
  if (!props.showsStatus || props.state.isEnemyMode) return list;
  if (props.state.isStockOnly) list.push({ key: 'sortExcludeRemodelStatus', label: t('ItemList.改修値無効') });
  if (!props.isAirbaseMode) list.push({ key: 'sortExcludeSynergyStatus', label: t('ItemList.装備シナジー無効') });
  return list;
});

function getChipClass(active: boolean): string {
  return active
    ? 'border-accent/60 bg-accent-soft font-medium text-accent'
    : 'border-border-subtle bg-elevated text-text-secondary hover:text-text-primary';
}

function toggle(key: BooleanKey): void {
  emit('patchState', { [key]: !props.state[key] });
}

function getPresetLabel(preset: ItemStatusFilterPreset): string {
  const operator = preset.key === 'cost' ? t('ItemList.以下') : t('ItemList.以上');
  const suffix = locale.value === 'en' ? ` ${operator}` : operator;
  return `${t(getPickerStatusLabelKey(preset.key))} ${preset.value}${suffix}`;
}

function isActivePreset(preset: ItemStatusFilterPreset): boolean {
  return props.state.filterStatus === preset.key && Math.floor(props.state.filterStatusValue) === preset.value;
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5 text-[11px] max-sm:gap-2 max-sm:text-xs">
    <template v-if="showsDetailFilters">
      <button type="button" :class="[CHIP_CLASS, getChipClass(props.state.isEnemyMode)]" @click="toggle('isEnemyMode')">
        {{ t('ItemList.敵装備') }}
      </button>

      <div
        v-for="tri in triStates"
        :key="tri.key"
        class="inline-flex h-6 items-center gap-1 rounded-full border border-border-subtle bg-elevated pl-2 pr-0.5 max-sm:h-9 max-sm:pl-3"
      >
        <span class="text-[10px] text-text-muted max-sm:text-[11px]">{{ tri.label }}</span>
        <button
          v-for="opt in TRI_STATE_OPTIONS"
          :key="opt.value"
          type="button"
          class="h-5 cursor-pointer rounded-full px-1.5 text-[10px] transition-colors max-sm:h-8 max-sm:px-2.5 max-sm:text-xs"
          :class="props.state[tri.key] === opt.value
            ? 'bg-accent-soft font-medium text-accent'
            : 'text-text-muted hover:text-text-primary'"
          @click="emit('patchState', { [tri.key]: opt.value })"
        >
          {{ t(`ItemList.${opt.text}`) }}
        </button>
      </div>

      <button
        v-for="chip in mainToggles"
        :key="chip.key"
        type="button"
        :class="[CHIP_CLASS, getChipClass(props.state[chip.key])]"
        @click="toggle(chip.key)"
      >
        {{ chip.label }}
      </button>

      <span v-if="subTypeToggles.length" class="h-4 w-px bg-border-subtle"></span>
      <button
        v-for="chip in subTypeToggles"
        :key="chip.key"
        type="button"
        :class="[CHIP_CLASS, getChipClass(props.state[chip.key])]"
        @click="toggle(chip.key)"
      >
        {{ chip.label }}
      </button>
    </template>

    <!-- Saved status presets -->
    <template v-if="props.statusFilterPresets.length > 0">
      <span class="h-4 w-px bg-border-subtle"></span>
      <div
        v-for="preset in props.statusFilterPresets"
        :key="preset.id"
        class="inline-flex h-6 items-center overflow-hidden rounded-full border transition-colors max-sm:h-9"
        :class="getChipClass(isActivePreset(preset))"
      >
        <button
          type="button"
          class="h-full cursor-pointer px-2 text-[10px] hover:bg-subtle/60 max-sm:px-3 max-sm:text-xs"
          @click="emit('applyPreset', preset)"
        >
          {{ getPresetLabel(preset) }}
        </button>
        <button
          type="button"
          class="inline-flex h-full cursor-pointer items-center px-1 text-text-muted hover:bg-subtle hover:text-text-primary max-sm:px-2.5"
          :aria-label="t('Common.削除')"
          @click="emit('removePreset', preset)"
        >
          <IconClose class="h-3 w-3" />
        </button>
      </div>
    </template>

    <div class="ml-auto flex flex-wrap items-center gap-1.5 max-sm:ml-0 max-sm:gap-2">
      <button
        v-for="chip in statusToggles"
        :key="chip.key"
        type="button"
        :class="[CHIP_CLASS, getChipClass(props.state[chip.key])]"
        @click="toggle(chip.key)"
      >
        {{ chip.label }}
      </button>
      <button
        type="button"
        class="inline-flex items-center gap-1"
        :class="[CHIP_CLASS, getChipClass(props.blacklistCount > 0)]"
        :title="t('ItemList.ブラックリスト')"
        :aria-label="t('ItemList.ブラックリスト')"
        @click="emit('openBlacklist')"
      >
        <IconEyeOffOutline class="h-3.5 w-3.5" />
        <span class="tabular-nums">{{ props.blacklistCount }}</span>
      </button>
    </div>
  </div>
</template>
