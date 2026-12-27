<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconChevronDoubleUp from '~icons/mdi/chevron-double-up';
import IconChevronTripleUp from '~icons/mdi/chevron-triple-up';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconHeart from '~icons/mdi/heart';
import { useVirtualizer } from '@tanstack/vue-virtual';
import { onBeforeUnmount, onMounted, watch } from 'vue';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import {
  flattenShipGroupsToVirtualRows,
  SHIP_PICKER_SORT_KEYS,
  type ShipPickerGroup,
  type ViewShip,
} from '@/composables/shipPickerFilter';
import type { DisplayHintTier } from '@/classes/fleet/fleetSpecialAttackPartnerHint';
import { UiTooltip } from '@/components/ui';
import ShipTooltip from './ShipTooltip.vue';

interface Props {
  groups: ShipPickerGroup[];
  sortKey: string;
  multiLine: boolean;
  isStockOnly: boolean;
  isBatchMode: boolean;
  isMobile: boolean;
  tooltipDisabled: boolean;
  tooltipDelay: number;
  translateShipName: (ship: ShipMaster) => string;
  translateTypeHeader: (name: string) => string;
  getSpecialHintTier: (masterId: number) => DisplayHintTier;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  select: [ship: ViewShip, event: MouseEvent];
  openFilter: [];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();

const scrollEl = ref<HTMLElement | null>(null);
const containerWidth = ref(960);
let resizeObserver: ResizeObserver | null = null;

function syncWidth(): void {
  if (scrollEl.value) {
    containerWidth.value = scrollEl.value.clientWidth;
  }
}

onMounted(() => {
  syncWidth();
  if (typeof ResizeObserver !== 'undefined' && scrollEl.value) {
    resizeObserver = new ResizeObserver(() => syncWidth());
    resizeObserver.observe(scrollEl.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});

watch(scrollEl, (el, prev) => {
  if (prev && resizeObserver) resizeObserver.unobserve(prev);
  if (el) {
    syncWidth();
    resizeObserver?.observe(el);
  }
});

const gridColumns = computed(() => {
  if (!props.multiLine) return 1;
  const w = containerWidth.value;
  if (w >= 1020) return 4;
  if (w >= 760) return 3;
  if (w >= 500) return 2;
  return 1;
});

const rows = computed(() => flattenShipGroupsToVirtualRows(props.groups, gridColumns.value, props.multiLine));

const virtualizer = useVirtualizer(computed(() => ({
  count: rows.value.length,
  getScrollElement: () => scrollEl.value,
  estimateSize: (index: number) => {
    const kind = rows.value[index]?.kind;
    if (kind === 'header') return 28;
    return props.multiLine ? 44 : 40;
  },
  // 行数が同じまま見出しの位置だけ変わったときも行の高さを計算し直させるため、毎回新しい関数を渡す
  getItemKey: (index: number) => rows.value[index]?.key ?? index,
  overscan: 10,
})));

const visibleRows = computed(() => (
  virtualizer.value.getVirtualItems().flatMap((v) => {
    const row = rows.value[v.index];
    return row ? [{ row, size: v.size, start: v.start }] : [];
  })
));

const displayLuck = computed(() => (
  !props.sortKey
  || props.sortKey === 'level'
  || props.sortKey === 'luck'
  || props.sortKey === 'range'
  || props.sortKey === 'luckRemodel'
  || props.sortKey === 'yomi'
));

const selectedSortLabel = computed(() => {
  if (!props.sortKey) return '';
  const def = SHIP_PICKER_SORT_KEYS.find((v) => v.value === props.sortKey);
  return def ? t(`Common.${def.text}`) : '';
});

function buildPreviewShip(vs: ViewShip): Ship {
  const baseAsw = Ship.getStatusFromLevel(vs.level, vs.ship.maxAsw, vs.ship.minAsw);
  return new Ship({
    master: vs.ship,
    hp: vs.hp,
    level: vs.level,
    luck: vs.luck,
    asw: baseAsw + vs.asw,
    slots: vs.slots,
  });
}

function cardClass(data: ViewShip): string[] {
  const classes = [
    'relative flex cursor-pointer items-center gap-1.5 rounded border px-1.5 py-1 text-left transition-colors select-none',
  ];
  if (data.batchListIndex >= 0) {
    classes.push('border-accent bg-accent-soft/40 opacity-100');
  } else if (props.isBatchMode) {
    classes.push('border-transparent opacity-75 hover:opacity-100 hover:bg-subtle');
  } else if (data.spEffectItemId === 1) {
    classes.push('border-blue-500/80 hover:bg-subtle');
  } else if (data.spEffectItemId === 2) {
    classes.push('border-border-strong hover:bg-subtle');
  } else if (data.expandedSlotTotal > 0) {
    classes.push('border-teal-500/80 hover:bg-subtle');
  } else {
    classes.push('border-transparent hover:bg-subtle');
  }
  if (!data.count && !props.isBatchMode) {
    classes.push('hover:bg-status-danger-soft/50');
  }
  if (!props.isBatchMode && props.getSpecialHintTier(data.ship.id) > 0) {
    classes.push('ring-1 ring-inset ring-status-info/80');
  }
  return classes;
}

function hintIcon(masterId: number) {
  const tier = props.getSpecialHintTier(masterId);
  if (tier === 3) return IconChevronTripleUp;
  if (tier === 2) return IconChevronDoubleUp;
  return IconChevronUp;
}

function handleClick(data: ViewShip, event: MouseEvent): void {
  if (event.ctrlKey) {
    window.open(ShipMaster.getWikiURL(data.ship), '_blank', 'noopener,noreferrer');
    return;
  }
  emit('select', data, event);
}
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
    <!-- Single-line sticky column header -->
    <div
      v-if="!props.multiLine && props.groups.length > 0"
      class="flex shrink-0 items-center justify-end border-b border-border-strong bg-elevated px-3 py-1.5 text-[10px] font-medium text-text-secondary"
    >
      <div v-for="i in 5" :key="i" class="w-12 shrink-0 text-right">
        {{ t('Fleet.搭載') }}{{ i }}
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-if="props.groups.length === 0"
      class="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-xs text-text-muted"
    >
      <p>{{ t('Common.探したけど見つからなかったよ') }}</p>
      <button
        type="button"
        class="cursor-pointer rounded border border-border-strong px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent-soft"
        @click="emit('openFilter')"
      >
        {{ t('Common.検索条件') }}
      </button>
    </div>

    <!-- Virtualized scroll container -->
    <div v-else ref="scrollEl" class="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
      <div class="relative w-full" :style="{ height: `${virtualizer.getTotalSize()}px` }">
        <div
          v-for="{ row, size, start } in visibleRows"
          :key="row.key"
          class="absolute left-0 top-0 w-full"
          :style="{ height: `${size}px`, transform: `translateY(${start}px)` }"
        >
          <!-- Group header -->
          <div v-if="row.kind === 'header'" class="flex h-full items-end gap-2 px-1 pb-1 text-[10px] font-medium text-text-muted">
            <span class="shrink-0">
              <template v-if="props.sortKey">
                {{ selectedSortLabel }} {{ row.title }}<span v-if="row.needOrOver" class="ml-0.5">{{ t('ItemList.以上') }}</span>
              </template>
              <template v-else>{{ props.translateTypeHeader(row.title) }}</template>
            </span>
            <span class="mb-1 h-px flex-1 bg-border-subtle"></span>
          </div>

          <!-- Grid row -->
          <div
            v-else-if="row.kind === 'grid'"
            class="grid h-full gap-1 py-0.5"
            :style="{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, 1fr))` }"
          >
            <UiTooltip
              v-for="(data, idx) in row.items"
              :key="`${data.ship.id}-${data.uniqueId}-${idx}`"
              :disabled="props.tooltipDisabled || props.isMobile"
              :delay-duration="props.tooltipDelay"
              side="bottom"
              align="start"
              follow-cursor
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <button
                type="button"
                class="h-full w-full"
                :class="cardClass(data)"
                @click="handleClick(data, $event)"
              >
                <div class="relative h-[30px] w-[120px] shrink-0">
                  <img
                    :src="assetUrl(`img/ship/banner/${data.ship.id}.png`)"
                    :alt="props.translateShipName(data.ship)"
                    class="h-[30px] w-[120px] rounded-xs object-contain"
                    loading="lazy"
                  />
                  <img
                    v-if="data.area > 0 && data.area <= masterStore.areaCount"
                    :src="assetUrl(`img/tags/area${data.area}.webp`)"
                    alt=""
                    class="pointer-events-none absolute -top-1.5 left-5 h-[36px] w-[26px] object-contain"
                  />
                  <img
                    v-if="data.expanded"
                    :src="assetUrl('img/util/slot_ex.png')"
                    alt=""
                    class="pointer-events-none absolute bottom-0 object-contain"
                    :class="data.spEffectItemId ? 'right-2.5 h-4 w-4' : 'right-0 h-5 w-5'"
                  />
                  <img
                    v-if="data.spEffectItemId"
                    :src="assetUrl(`img/util/${data.spEffectItemId === 1 ? 'miiro_min' : 'tasuki_min'}.png`)"
                    alt=""
                    class="pointer-events-none absolute bottom-0 right-0 h-[30px] w-[18px] object-contain"
                  />
                  <span
                    v-if="data.expandedSlotTotal > 0"
                    class="pointer-events-none absolute bottom-0 left-0 inline-flex items-center gap-0.5 rounded-tr bg-teal-700/90 px-1 text-[9px] font-semibold leading-tight text-white tabular-nums"
                  >
                    <IconAirplane class="h-2.5 w-2.5" />+{{ data.expandedSlotTotal }}
                  </span>
                  <IconHeart
                    v-if="data.isBookmarked"
                    class="pointer-events-none absolute -left-1.5 -top-1.5 h-3.5 w-3.5 text-pink-400 drop-shadow"
                  />
                </div>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 text-[10px] leading-tight tabular-nums">
                    <span class="shrink-0 font-medium text-accent">
                      <template v-if="props.isStockOnly">Lv {{ data.level }}</template>
                      <template v-else>id {{ data.ship.id }}</template>
                    </span>
                    <span v-if="displayLuck" class="truncate text-text-muted">{{ t('Common.運') }} {{ data.luck }}</span>
                    <span v-else class="truncate text-text-secondary">{{ selectedSortLabel }} {{ data.sortValue }}</span>
                  </div>
                  <div class="flex items-center gap-0.5">
                    <span
                      class="min-w-0 flex-1 truncate text-[11px] font-medium"
                      :class="!data.count ? 'text-status-danger' : 'text-text-primary'"
                    >
                      {{ props.translateShipName(data.ship) }}
                    </span>
                    <component
                      :is="hintIcon(data.ship.id)"
                      v-if="!props.isBatchMode && props.getSpecialHintTier(data.ship.id) > 0"
                      class="h-3.5 w-3.5 shrink-0 text-status-info"
                    />
                  </div>
                </div>

                <span
                  v-if="props.isStockOnly"
                  class="shrink-0 self-end text-[10px] font-bold text-status-danger tabular-nums"
                >
                  ×{{ data.count }}
                </span>

                <span
                  v-if="data.batchListIndex >= 0"
                  class="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground tabular-nums"
                >
                  {{ data.batchListIndex + 1 }}
                </span>
              </button>

              <template #content>
                <ShipTooltip :ship="buildPreviewShip(data)" />
              </template>
            </UiTooltip>
          </div>

          <!-- Single-line row -->
          <div v-else class="h-full py-0.5">
            <UiTooltip
              :disabled="props.tooltipDisabled || props.isMobile"
              :delay-duration="props.tooltipDelay"
              side="bottom"
              align="start"
              follow-cursor
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <button
                type="button"
                class="h-full w-full pr-2"
                :class="cardClass(row.item)"
                @click="handleClick(row.item, $event)"
              >
                <div class="relative h-[30px] w-[120px] shrink-0">
                  <img
                    :src="assetUrl(`img/ship/banner/${row.item.ship.id}.png`)"
                    :alt="props.translateShipName(row.item.ship)"
                    class="h-[30px] w-[120px] rounded-xs object-contain"
                    loading="lazy"
                  />
                  <img
                    v-if="row.item.area > 0 && row.item.area <= masterStore.areaCount"
                    :src="assetUrl(`img/tags/area${row.item.area}.webp`)"
                    alt=""
                    class="pointer-events-none absolute -top-1.5 left-5 h-[36px] w-[26px] object-contain"
                  />
                  <img
                    v-if="row.item.expanded"
                    :src="assetUrl('img/util/slot_ex.png')"
                    alt=""
                    class="pointer-events-none absolute bottom-0 object-contain"
                    :class="row.item.spEffectItemId ? 'right-2.5 h-4 w-4' : 'right-0 h-5 w-5'"
                  />
                  <img
                    v-if="row.item.spEffectItemId"
                    :src="assetUrl(`img/util/${row.item.spEffectItemId === 1 ? 'miiro_min' : 'tasuki_min'}.png`)"
                    alt=""
                    class="pointer-events-none absolute bottom-0 right-0 h-[30px] w-[18px] object-contain"
                  />
                  <span
                    v-if="row.item.expandedSlotTotal > 0"
                    class="pointer-events-none absolute bottom-0 left-0 inline-flex items-center gap-0.5 rounded-tr bg-teal-700/90 px-1 text-[9px] font-semibold leading-tight text-white tabular-nums"
                  >
                    <IconAirplane class="h-2.5 w-2.5" />+{{ row.item.expandedSlotTotal }}
                  </span>
                  <IconHeart
                    v-if="row.item.isBookmarked"
                    class="pointer-events-none absolute -left-1.5 -top-1.5 h-3.5 w-3.5 text-pink-400 drop-shadow"
                  />
                </div>

                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 text-[10px] leading-tight tabular-nums">
                    <span class="shrink-0 font-medium text-accent">
                      <template v-if="props.isStockOnly">Lv {{ row.item.level }}</template>
                      <template v-else>id {{ row.item.ship.id }}</template>
                    </span>
                    <span v-if="displayLuck" class="text-text-muted">{{ t('Common.運') }} {{ row.item.luck }}</span>
                    <span v-else class="text-text-secondary">{{ selectedSortLabel }} {{ row.item.sortValue }}</span>
                  </div>
                  <div class="flex items-center gap-1">
                    <span
                      class="truncate text-xs font-medium"
                      :class="!row.item.count ? 'text-status-danger' : 'text-text-primary'"
                    >
                      {{ props.translateShipName(row.item.ship) }}
                    </span>
                    <component
                      :is="hintIcon(row.item.ship.id)"
                      v-if="!props.isBatchMode && props.getSpecialHintTier(row.item.ship.id) > 0"
                      class="h-3.5 w-3.5 shrink-0 text-status-info"
                    />
                  </div>
                </div>

                <span
                  v-if="props.isStockOnly"
                  class="w-7 shrink-0 text-right text-[10px] font-bold text-status-danger tabular-nums"
                >
                  ×{{ row.item.count }}
                </span>

                <span
                  v-if="row.item.batchListIndex >= 0"
                  class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground tabular-nums"
                >
                  {{ row.item.batchListIndex + 1 }}
                </span>

                <span
                  v-for="sIdx in 5"
                  :key="sIdx"
                  class="w-12 shrink-0 text-right text-[11px] tabular-nums"
                  :class="row.item.expandedSlotDiffs[sIdx - 1] > 0 ? 'font-semibold text-teal-600 dark:text-teal-400' : 'text-text-primary'"
                >
                  {{ row.item.slots[sIdx - 1] || '' }}
                </span>
              </button>

              <template #content>
                <ShipTooltip :ship="buildPreviewShip(row.item)" />
              </template>
            </UiTooltip>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
