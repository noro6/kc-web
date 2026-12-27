<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconDotsVertical from '~icons/mdi/dots-vertical';
import IconStar from '~icons/mdi/star';
import {
  formatPickerStatus,
  getPickerBonusTier,
  getPickerBonusTone,
  getPickerNumericStatus,
  getPickerStatusBonus,
  getPickerStatusLabelKey,
  isHighAirRaidRocketHighlight,
  type ItemPickerEntry,
  type ItemPickerViewContext,
} from '@/composables/itemPickerFilter';
import { assetUrl } from '@/lib/utils';
import { UiTooltip } from '@/components/ui';
import ItemBonusBadge from './ItemBonusBadge.vue';
import ItemSpecialTags from './ItemSpecialTags.vue';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  entry: ItemPickerEntry;
  context: ItemPickerViewContext;
  isMobile: boolean;
  isSelected: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  select: [event: MouseEvent];
  preview: [];
  menu: [x: number, y: number];
}>();

const { t } = useI18n();

interface StatusCell {
  key: string;
  label: string;
  value: string;
  bonus: number;
}

const itemName = computed(() => {
  const { name } = props.entry.item.data;
  return props.context.needTrans && name ? t(name) : name;
});

const nameClass = computed(() => {
  if (!props.entry.count || props.entry.lackRemodel) return 'text-status-danger';
  return props.entry.item.data.isSpecial ? 'text-status-success' : 'text-text-primary';
});

const bonusTone = computed(() => getPickerBonusTone(props.entry, props.context.isCheckedOnly));
const bonusTier = computed(() => getPickerBonusTier(props.entry, props.context.isCheckedOnly));
const rocketHighlight = computed(() => isHighAirRaidRocketHighlight(
  props.entry,
  props.context.highlightHighAirRaidRockets,
));

const accentBarClass = computed(() => {
  const ignored = props.context.sortExcludeSynergyStatus;
  if (bonusTone.value === 'negative') return ignored ? 'bg-status-danger/40' : 'bg-status-danger';
  if (bonusTone.value === 'positive') return ignored ? 'bg-bonus/40' : 'bg-bonus';
  return 'bg-status-success';
});

const rowClass = computed(() => {
  const { entry, context } = props;
  const ignored = context.sortExcludeSynergyStatus;
  const hasBatch = entry.batchListIndexes.length > 0;
  let state: string;
  if (hasBatch) {
    state = 'rounded border-status-success/75 bg-status-success-soft/55';
  } else if (rocketHighlight.value) {
    state = props.isSelected
      ? 'rounded border-status-success bg-status-success-soft/75'
      : 'rounded border-status-success/80 bg-status-success-soft/45 hover:border-status-success hover:bg-status-success-soft/75';
  } else if (bonusTone.value === 'positive') {
    if (ignored) {
      state = 'rounded border-dashed border-bonus/45 bg-bonus-soft/15 hover:border-bonus/70 hover:bg-bonus-soft/35';
    } else {
      state = props.isSelected
        ? 'rounded border-bonus bg-bonus-soft/75'
        : 'rounded border-bonus/80 bg-bonus-soft/45 hover:border-bonus hover:bg-bonus-soft/75';
    }
  } else if (bonusTone.value === 'negative') {
    if (ignored) {
      state = 'rounded border-dashed border-status-danger/45 bg-status-danger-soft/15 hover:border-status-danger/70 hover:bg-status-danger-soft/35';
    } else {
      state = props.isSelected
        ? 'rounded border-status-danger bg-status-danger-soft/75'
        : 'rounded border-status-danger/80 bg-status-danger-soft/45 hover:border-status-danger hover:bg-status-danger-soft/75';
    }
  } else if (props.isSelected) {
    state = 'rounded-none border-transparent border-b-border-subtle/70 bg-accent-soft/50';
  } else if (!entry.count) {
    state = 'rounded-none border-transparent border-b-border-subtle/70 opacity-85 hover:bg-status-danger-soft/50';
  } else {
    state = 'rounded-none border-transparent border-b-border-subtle/70 hover:bg-subtle/80';
  }

  const extras: string[] = [];
  if (!entry.count && !hasBatch && (bonusTone.value !== 'none' || rocketHighlight.value)) {
    extras.push('opacity-80');
  }
  if (entry.disabled && !context.isCheckedOnly) {
    extras.push('ring-1 ring-inset ring-status-danger/45');
  }
  return [state, ...extras];
});

function getBonusValueClass(bonus: number): string[] {
  return [
    bonus < 0 ? 'text-status-danger' : 'text-bonus',
    props.context.sortExcludeSynergyStatus ? 'opacity-45' : '',
  ];
}

function createCell(key: string): StatusCell {
  const { entry, context } = props;
  return {
    key,
    label: t(getPickerStatusLabelKey(key)),
    value: formatPickerStatus(entry, key, context.isAircraftMode, t),
    bonus: context.isCheckedOnly ? 0 : getPickerStatusBonus(entry, key),
  };
}

const cells = computed(() => props.context.viewStatus.map(createCell));

/** モバイルで強調表示する項目（並べ替え中はその項目） */
const primaryCell = computed(() => {
  const { sortKey, viewStatus } = props.context;
  const key = sortKey && sortKey !== 'name' && sortKey !== 'id' ? sortKey : viewStatus[0];
  return key ? createCell(key) : null;
});
const secondaryCells = computed(() => (
  cells.value.filter((v) => v.key !== primaryCell.value?.key && (v.value || v.bonus)).slice(0, 3)
));

function getBarWidth(key: string): number {
  const { barKey, barMaxValue, isAircraftMode } = props.context;
  if (key !== barKey || barMaxValue <= 0) return 0;
  const value = getPickerNumericStatus(props.entry, key, isAircraftMode);
  return value > 0 ? Math.min(82, Math.round((value / barMaxValue) * 82)) : 0;
}

function formatBonus(bonus: number): string {
  return bonus > 0 ? `+${bonus}` : String(bonus);
}

function openMenuFromButton(event: MouseEvent): void {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  emit('menu', rect.left, rect.bottom);
}
</script>

<template>
  <UiTooltip
    :disabled="props.context.tooltipDisabled"
    :delay-duration="props.context.tooltipDelay"
    side="bottom"
    align="start"
    follow-cursor
    class="max-w-[calc(100vw-16px)] p-2.5"
  >
    <div
      class="h-full cursor-pointer py-[1px]"
      @click="emit('select', $event)"
      @mouseenter="emit('preview')"
      @contextmenu.prevent="emit('menu', $event.clientX, $event.clientY)"
    >
      <div
        class="relative flex h-full items-center overflow-hidden border px-1.5 text-[11px] transition-colors"
        :class="rowClass"
      >
        <span
          v-if="bonusTone !== 'none' || rocketHighlight"
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 w-[3px]"
          :class="accentBarClass"
        ></span>
        <img
          v-if="props.entry.item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.entry.item.data.iconTypeId}.png`)"
          alt=""
          class="mr-1.5 h-5 w-5 shrink-0 object-contain"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <div class="flex min-w-0 items-center gap-1">
            <span class="min-w-0 truncate" :class="[nameClass, props.isMobile ? 'text-xs' : '']">{{ itemName }}</span>
            <ItemSpecialTags v-if="props.entry.text.length" :texts="props.entry.text" />
            <ItemBonusBadge
              :tier="bonusTier"
              :ignored="props.context.sortExcludeSynergyStatus"
              :batch-selected="props.entry.batchListIndexes.length > 0"
            />
          </div>
          <div v-if="props.isMobile" class="flex min-w-0 gap-2.5 overflow-hidden whitespace-nowrap text-[10px] text-text-muted tabular-nums">
            <span v-for="cell in secondaryCells" :key="cell.key">
              {{ cell.label }} <span class="text-text-secondary">{{ cell.value }}</span>
              <span v-if="cell.bonus" :class="getBonusValueClass(cell.bonus)">{{ formatBonus(cell.bonus) }}</span>
            </span>
          </div>
        </div>

        <div v-if="props.context.isBatchMode" class="flex shrink-0 justify-end gap-0.5" :class="props.isMobile ? '' : 'w-12'">
          <span
            v-for="index in props.entry.batchListIndexes"
            :key="index"
            class="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-status-success px-1 text-[9px] font-bold text-white tabular-nums"
          >
            {{ props.context.isShipMode && index + 1 === props.context.batchMax ? t('ItemList.補') : index + 1 }}
          </span>
        </div>

        <div
          v-if="props.context.isStockOnly"
          class="w-9 shrink-0 text-right text-[10px] tabular-nums"
          :class="props.entry.lackRemodel ? 'text-status-danger' : 'text-remodel'"
        >
          <span v-if="props.entry.remodel > 0" class="inline-flex items-center">
            <IconStar class="h-2.5 w-2.5" />{{ props.entry.remodel }}
          </span>
        </div>
        <div
          v-if="props.context.isStockOnly && !props.context.isEnemyMode"
          class="w-9 shrink-0 text-right text-[10px] tabular-nums"
          :class="!props.entry.count ? 'font-bold text-status-danger' : 'text-text-muted'"
        >
          ×{{ props.entry.count }}
        </div>

        <template v-if="!props.isMobile">
          <div
            v-for="cell in cells"
            :key="cell.key"
            class="relative flex h-full w-16 shrink-0 items-center justify-end gap-0.5 pr-1 tabular-nums"
          >
            <span
              v-if="getBarWidth(cell.key) > 0"
              class="pointer-events-none absolute right-0 bottom-0.5 h-1 rounded-xs"
              :class="props.context.sortKey === cell.key ? 'bg-accent/45' : 'bg-border-strong/45'"
              :style="{ width: `${getBarWidth(cell.key)}%` }"
            ></span>
            <span class="relative z-10 text-text-primary">{{ cell.value }}</span>
            <span
              v-if="cell.bonus"
              class="relative z-10 text-[9px] font-semibold"
              :class="getBonusValueClass(cell.bonus)"
            >
              {{ formatBonus(cell.bonus) }}
            </span>
          </div>
        </template>

        <template v-else>
          <div v-if="primaryCell" class="ml-2 flex w-14 shrink-0 flex-col items-end leading-tight tabular-nums">
            <span class="max-w-full truncate text-[9px] text-text-muted">{{ primaryCell.label }}</span>
            <span class="whitespace-nowrap text-sm font-semibold text-text-primary">
              {{ primaryCell.value || '-' }}<span
                v-if="primaryCell.bonus"
                class="ml-0.5 text-[9px]"
                :class="getBonusValueClass(primaryCell.bonus)"
              >{{ formatBonus(primaryCell.bonus) }}</span>
            </span>
          </div>
          <button
            type="button"
            class="ml-1 inline-flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
            :aria-label="t('ItemList.メニュー')"
            @click.stop="openMenuFromButton"
          >
            <IconDotsVertical class="h-4 w-4" />
          </button>
        </template>
      </div>
    </div>
    <template #content>
      <ItemTooltip :item="props.entry.item" :bonus-status="props.entry.bonus" :is-airbase="props.context.isAirbaseMode" />
    </template>
  </UiTooltip>
</template>
