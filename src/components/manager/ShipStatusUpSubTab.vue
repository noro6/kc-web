<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconFilterVariant from '~icons/mdi/filter-variant';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import {
  buildStatusUpRows,
  STATUS_UP_TARGETS,
  supportsLuckMode,
  type StatusUpRowData,
  type StatusUpTargetKey,
} from '@/lib/shipStatusUpHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import {
  UiButton,
  UiCard,
  UiDataTable,
  UiDialog,
  UiInput,
  UiNumberInput,
  UiSelect,
  UiSlider,
  UiSwitch,
  UiTooltip,
  type SelectOption,
  type UiDataTableColumn,
} from '@/components/ui';

interface Props {
  shipStock: readonly ShipStock[];
  isMobile: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'hover-row': [row: StatusUpRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const targetKey = ref<StatusUpTargetKey>('asw');
const manualByKey = ref<Record<StatusUpTargetKey, number>>({
  asw: 85,
  LoS: 80,
  avoid: 80,
  acc: 30,
  ci: 40,
});
const rangeByKey = ref<Record<StatusUpTargetKey, [number, number]>>({
  asw: [1, 150],
  LoS: [1, 150],
  avoid: [1, 180],
  acc: [1, 50],
  ci: [1, 100],
});
const levelRange = ref<[number, number]>([1, Const.MAX_LEVEL]);
const luckRange = ref<[number, number]>([1, 200]);
const typeIndex = ref(5);
const keyword = ref('');
const isFinalOnly = ref(true);
const enabledOnly = ref(false);
const onlyBookmarked = ref(false);
const luckMode = ref(false);
const showDiff = ref(true);
const showEXP = ref(false);
const filterDialogOpen = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const isNotJapanese = computed(() => locale.value !== 'ja');
const enabledLuckMode = computed(() => supportsLuckMode(targetKey.value));
const isLuckResult = computed(() => enabledLuckMode.value && luckMode.value);

const currentTargetDef = computed(
  () => STATUS_UP_TARGETS.find((v) => v.value === targetKey.value) ?? STATUS_UP_TARGETS[0],
);
const targetOptions = computed<SelectOption[]>(() =>
  STATUS_UP_TARGETS.map((def) => ({
    value: def.value,
    label: String(t(`Common.${def.text}`)),
  })),
);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

const rows = computed(() =>
  buildStatusUpRows({
    allShips: masterStore.ships,
    shipStock: props.shipStock,
    targetKey: targetKey.value,
    manualTarget: manualByKey.value[targetKey.value],
    typeIndex: typeIndex.value,
    keyword: keyword.value,
    isFinalOnly: isFinalOnly.value,
    enabledOnly: enabledOnly.value,
    onlyBookmarked: onlyBookmarked.value,
    bookmarkedShipIds: settingStore.setting.bookmarkedShipIds,
    luckMode: luckMode.value,
    showEXP: showEXP.value,
    levelRange: levelRange.value,
    luckRange: luckRange.value,
    targetRange: rangeByKey.value[targetKey.value],
    maxLevel: Const.MAX_LEVEL,
    translateShipName: needTrans.value ? getShipName : undefined,
  }),
);

const targetLabel = computed(() => String(t(`Common.${currentTargetDef.value.text}`)));

function renderTargetCell(
  row: StatusUpRowData,
  value: number,
  diffText: string,
) {
  let content;
  if (isLuckResult.value) {
    content = h('div', { class: 'inline-flex items-baseline gap-0.5 tabular-nums' }, [
      h('span', { class: 'text-[10px] text-text-muted' }, String(t('Common.運'))),
      h('span', { class: value > row.master.maxLuck ? 'text-status-danger' : '' }, String(value)),
    ]);
  } else if (showEXP.value) {
    content = h(
      'div',
      { class: ['tabular-nums', value < 0 ? 'text-status-danger' : ''].filter(Boolean).join(' ') },
      value > 0 ? value.toLocaleString() : '-',
    );
  } else {
    content = h('div', { class: 'inline-flex items-baseline gap-0.5 tabular-nums' }, [
      h('span', { class: 'text-[10px] text-text-muted' }, 'Lv.'),
      h('span', { class: value > Const.MAX_LEVEL ? 'text-status-danger' : '' }, String(value)),
    ]);
  }

  return h('div', { class: 'flex flex-col items-end leading-tight' }, [
    showDiff.value && !showEXP.value
      ? h('span', { class: 'text-[10px] text-text-muted tabular-nums' }, diffText)
      : null,
    content,
  ]);
}

const columns = computed<UiDataTableColumn<StatusUpRowData>[]>(() => [
  {
    id: 'name',
    header: '',
    accessorFn: (row) => row.master.sort,
    enableSorting: false,
    cell: ({ row }) => {
      const item = row.original;
      return h(
        'div',
        {
          class: 'flex items-center gap-1.5',
          onMouseenter: (e: MouseEvent) => emit('hover-row', item, e),
          onMouseleave: () => emit('leave-row'),
        },
        [
          h(
            'div',
            {
              class: props.isMobile
                ? 'relative h-[30px] w-[120px] shrink-0'
                : 'relative h-[35px] w-[140px] shrink-0',
            },
            [
              h('img', {
                src: assetUrl(`img/ship/banner/${item.master.id}.png`),
                alt: item.master.name,
                class: 'h-full w-full object-contain',
                loading: 'lazy',
              }),
              item.stock.releaseExpand
                ? h('img', {
                    src: assetUrl('img/util/slot_ex.png'),
                    alt: 'ex-slot',
                    class: props.isMobile
                      ? 'pointer-events-none absolute right-0 bottom-0 h-[25px] w-[25px] object-contain'
                      : 'pointer-events-none absolute right-0 bottom-0 h-[30px] w-[30px] object-contain',
                  })
                : null,
            ],
          ),
          !props.isMobile
            ? h('span', { class: 'max-w-[9rem] truncate text-xs' }, getShipName(item.master))
            : null,
        ],
      );
    },
    meta: { align: 'left', cellClass: 'py-1 px-1.5' },
  },
  {
    id: 'level',
    header: 'Lv',
    accessorFn: (row) => row.stock.level,
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'luck',
    header: () => t('Common.運'),
    accessorKey: 'luck',
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'target',
    header: () => targetLabel.value,
    accessorKey: 'target',
    cell: ({ row }) => (row.original.target ? String(row.original.target) : '-'),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'target1',
    header: () => `${targetLabel.value} +1`,
    accessorKey: 'target1',
    cell: ({ row }) =>
      renderTargetCell(row.original, row.original.target1, `+${row.original.target1 - row.original.diffBase}`),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'target2',
    header: () => `${targetLabel.value} +2`,
    accessorKey: 'target2',
    enableSorting: false,
    cell: ({ row }) =>
      renderTargetCell(row.original, row.original.target2, `+${row.original.target2 - row.original.diffBase}`),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'target3',
    header: () => `${targetLabel.value} +3`,
    accessorKey: 'target3',
    enableSorting: false,
    cell: ({ row }) =>
      renderTargetCell(row.original, row.original.target3, `+${row.original.target3 - row.original.diffBase}`),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'manual',
    header: () => `${t('Database.任意')}(${manualByKey.value[targetKey.value]})`,
    accessorKey: 'manual',
    cell: ({ row }) =>
      renderTargetCell(row.original, row.original.manual, row.original.manualDiffString),
    meta: { align: 'right', numeric: true },
  },
  {
    id: 'nextExp',
    header: 'Next EXP',
    accessorKey: 'nextExp',
    cell: ({ row }) =>
      isLuckResult.value || row.original.isMaximum ? '-' : row.original.nextExp.toLocaleString(),
    meta: { align: 'right', numeric: true },
  },
]);

function rowClass(row: StatusUpRowData): string {
  return row.isMaximum ? 'bg-rose-400/15 hover:bg-rose-400/20' : '';
}

function getRowId(row: StatusUpRowData, index: number): string {
  return `su-${row.stock.uniqueId}-${index}`;
}

function setManualTarget(val: number): void {
  manualByKey.value = {
    ...manualByKey.value,
    [targetKey.value]: Math.max(0, Math.min(200, Math.round(val))),
  };
}

function setActiveTargetRange(vals: number[]): void {
  if (vals.length < 2) return;
  const maxBound = currentTargetDef.value.rangeMax;
  const a = Math.max(1, Math.min(maxBound, Math.round(vals[0])));
  const b = Math.max(a, Math.min(maxBound, Math.round(vals[1])));
  rangeByKey.value = { ...rangeByKey.value, [targetKey.value]: [a, b] };
}

function setActiveTargetRangeBound(index: 0 | 1, val: number): void {
  const maxBound = currentTargetDef.value.rangeMax;
  const current = rangeByKey.value[targetKey.value];
  const clamped = Math.max(1, Math.min(maxBound, Math.round(val)));
  const next: [number, number] = index === 0
    ? [Math.min(clamped, current[1]), current[1]]
    : [current[0], Math.max(clamped, current[0])];
  rangeByKey.value = { ...rangeByKey.value, [targetKey.value]: next };
}
</script>

<template>
  <UiCard class="space-y-3 p-3 text-xs">
    <!-- Top row controls -->
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex items-center gap-1.5">
        <div class="w-40">
          <UiSelect
            :model-value="targetKey"
            :options="targetOptions"
            :placeholder="t('Database.計算したい項目')"
            class="h-8"
            @update:model-value="(val) => { targetKey = val as StatusUpTargetKey; }"
          />
        </div>
        <UiTooltip side="top">
          <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
            <IconHelpCircleOutline class="h-4 w-4" />
          </button>
          <template #content>
            <span class="text-[11px]">{{ t('Database.選択した項目と、次にその項目が1繰り上がるのは何Lvであるかを表示します。') }}</span>
          </template>
        </UiTooltip>
      </div>

      <UiSwitch
        v-if="!luckMode"
        v-model="showEXP"
        :label="String(t('Database.必要経験値表示'))"
      />
      <UiSwitch
        v-if="!showEXP"
        v-model="showDiff"
        :label="String(t('Extra.差分表示'))"
      />
      <div v-if="enabledLuckMode" class="flex items-center gap-1.5">
        <UiSwitch
          v-model="luckMode"
          :label="String(t('Database.運改修モード'))"
        />
        <UiTooltip side="top">
          <button type="button" class="inline-flex cursor-help text-text-muted hover:text-text-primary">
            <IconHelpCircleOutline class="h-3.5 w-3.5" />
          </button>
          <template #content>
            <span class="text-[11px]">{{ t('Database.Lvはそのままに、運の改修によってステータスを上昇させようとした場合の結果を計算します。') }}</span>
          </template>
        </UiTooltip>
      </div>
    </div>

    <!-- Search & filter row -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="relative w-full sm:w-64">
        <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          v-model="keyword"
          :placeholder="String(t('Database.空白区切りで複数指定可'))"
          class="h-8 pr-7 pl-7 text-xs"
        />
        <button
          v-if="keyword"
          type="button"
          class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
          @click="keyword = ''"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <UiButton
        variant="outline"
        size="sm"
        :disabled="Boolean(keyword.trim())"
        @click="filterDialogOpen = true"
      >
        <IconFilterVariant class="mr-1 h-4 w-4" />
        {{ t('Common.絞り込み') }}
      </UiButton>

      <label class="ml-auto flex items-center gap-1.5">
        <span class="text-[11px] text-text-muted">{{ t('Database.任意') }}</span>
        <UiNumberInput
          :model-value="manualByKey[targetKey]"
          :min="0"
          :max="200"
          class="h-8 w-20 text-xs tabular-nums"
          @update:model-value="setManualTarget"
        />
      </label>
    </div>

    <UiDataTable
      :data="rows"
      :columns="columns"
      :page-size="30"
      :page-size-options="[30, 50, 100]"
      max-height="60vh"
      :sticky-header="true"
      :compact="true"
      :row-class="rowClass"
      :get-row-id="getRowId"
      :empty-text="String(t('Common.探したけど見つからなかったよ'))"
    />

    <!-- Filter Dialog -->
    <UiDialog
      v-model:open="filterDialogOpen"
      :title="String(t('Common.絞り込み'))"
      class="w-[min(94vw,44rem)]"
      body-class="space-y-4 p-4 text-xs"
    >
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(item, idx) in Const.SHIP_TYPES_ALT2"
          :key="`su-type-${idx}`"
          type="button"
          class="h-7 cursor-pointer rounded-md border px-2 text-[11px] transition-colors"
          :class="typeIndex === idx
            ? 'border-accent/60 bg-accent-soft font-medium text-accent'
            : 'border-border-subtle bg-elevated text-text-secondary hover:bg-subtle'"
          @click="typeIndex = idx"
        >
          {{ isNotJapanese ? t(`SType.${item.text}`) : item.text }}
        </button>
      </div>

      <div class="space-y-3">
        <div class="flex items-center gap-2.5">
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv下限') }}</span>
            <UiNumberInput
              :model-value="levelRange[0]"
              :min="1"
              :max="levelRange[1]"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => { levelRange = [Math.max(1, Math.min(levelRange[1], Math.round(v))), levelRange[1]]; }"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="levelRange"
              :min="1"
              :max="Const.MAX_LEVEL"
              @update:model-value="(v) => { if (v.length >= 2) levelRange = [v[0], v[1]]; }"
            />
          </div>
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.Lv上限') }}</span>
            <UiNumberInput
              :model-value="levelRange[1]"
              :min="levelRange[0]"
              :max="Const.MAX_LEVEL"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => { levelRange = [levelRange[0], Math.max(levelRange[0], Math.min(Const.MAX_LEVEL, Math.round(v)))]; }"
            />
          </label>
        </div>

        <div class="flex items-center gap-2.5">
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.運下限') }}</span>
            <UiNumberInput
              :model-value="luckRange[0]"
              :min="1"
              :max="luckRange[1]"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => { luckRange = [Math.max(1, Math.min(luckRange[1], Math.round(v))), luckRange[1]]; }"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="luckRange"
              :min="1"
              :max="200"
              @update:model-value="(v) => { if (v.length >= 2) luckRange = [v[0], v[1]]; }"
            />
          </div>
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ t('Database.運上限') }}</span>
            <UiNumberInput
              :model-value="luckRange[1]"
              :min="luckRange[0]"
              :max="200"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => { luckRange = [luckRange[0], Math.max(luckRange[0], Math.min(200, Math.round(v)))]; }"
            />
          </label>
        </div>

        <div class="flex items-center gap-2.5">
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ targetLabel }} (min)</span>
            <UiNumberInput
              :model-value="rangeByKey[targetKey][0]"
              :min="1"
              :max="rangeByKey[targetKey][1]"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => setActiveTargetRangeBound(0, v)"
            />
          </label>
          <div class="flex-1 pt-3">
            <UiSlider
              :model-value="rangeByKey[targetKey]"
              :min="1"
              :max="currentTargetDef.rangeMax"
              @update:model-value="setActiveTargetRange"
            />
          </div>
          <label class="w-24 shrink-0">
            <span class="mb-0.5 block text-[10px] text-text-muted">{{ targetLabel }} (max)</span>
            <UiNumberInput
              :model-value="rangeByKey[targetKey][1]"
              :min="rangeByKey[targetKey][0]"
              :max="currentTargetDef.rangeMax"
              class="h-7 text-xs tabular-nums"
              @update:model-value="(v) => setActiveTargetRangeBound(1, v)"
            />
          </label>
        </div>
      </div>

      <div class="flex flex-wrap gap-4 border-t border-border-subtle pt-3">
        <UiSwitch v-model="isFinalOnly" :label="String(t('Fleet.最終改造'))" />
        <UiSwitch v-model="enabledOnly" :label="String(t('Database.成長限界に到達した艦娘を省略'))" />
        <UiSwitch v-model="onlyBookmarked" :label="String(t('Fleet.お気に入り'))" />
      </div>

      <template #footer>
        <UiButton variant="primary" size="sm" @click="filterDialogOpen = false">
          {{ t('Common.閉じる') }}
        </UiButton>
      </template>
    </UiDialog>
  </UiCard>
</template>
