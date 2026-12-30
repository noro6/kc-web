<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { AltShipTypeGroup, ShipRowData } from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';

interface Props {
  groups: readonly AltShipTypeGroup[];
  isAvoidSpoiler: boolean;
  needTrans: boolean;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'click-row': [row: ShipRowData];
  'hover-row': [row: ShipRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t } = useI18n();

function getShipName(ship: ShipMaster): string {
  if (props.needTrans) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function getShipTypeName(name: string): string {
  if (props.isNotJapanese) {
    return Convert.getShipTypeNameArray(name).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return name;
}

function detailRowClass(data: ShipRowData): string {
  const expandedBorder = data.expandedSlotTotal > 0 ? 'shadow-[inset_3px_0_0_#00897b]' : '';
  if (data.count === 0) {
    return `bg-subtle/40 text-text-muted hover:bg-subtle ${expandedBorder}`;
  }
  if (data.stockData.level === Const.MAX_LEVEL) {
    return `bg-sky-300/75 text-neutral-900 hover:bg-amber-200/90 ${expandedBorder}`;
  }
  if (data.stockData.level > 99) {
    return `bg-rose-300/75 text-neutral-900 hover:bg-amber-200/90 ${expandedBorder}`;
  }
  if (data.stockData.level === 99) {
    return `bg-emerald-300/75 text-neutral-900 hover:bg-amber-200/90 ${expandedBorder}`;
  }
  return `bg-surface/90 text-text-primary hover:bg-amber-200/80 hover:text-neutral-900 ${expandedBorder}`;
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-3">
    <section
      v-for="(typeData, x) in props.groups"
      :key="`type_row_${x}`"
      class="w-max max-w-full rounded-xl border border-border-subtle bg-surface p-2.5 shadow-xs"
    >
      <h2 class="mx-1 mb-2.5 text-sm font-medium text-text-primary sm:text-[15px]">
        {{ getShipTypeName(typeData.typeName) }}
      </h2>

      <div class="flex flex-wrap items-start gap-2">
        <div
          v-for="(outer, y) in typeData.rows"
          :key="`outer_row_${y}`"
          class="w-[160px] shrink-0 overflow-hidden rounded-lg border border-border-subtle bg-elevated sm:w-[240px]"
        >
          <div
            v-for="(row, i) in outer"
            :key="`row_${i}`"
            class="border-t border-border-subtle/80 first:border-t-0"
          >
            <div class="flex min-h-8 items-center gap-2 px-2.5 py-1.5">
              <div class="min-w-0 flex-1 truncate text-[13px] font-medium text-text-primary sm:text-sm">
                {{ getShipName(row.master) }}
              </div>
              <div v-if="row.count" class="shrink-0 whitespace-nowrap text-[11px] text-text-muted tabular-nums">
                {{ t('Database.在籍') }} {{ row.count }}
              </div>
            </div>

            <div
              class="overflow-hidden"
              :class="row.count === 0 && props.isAvoidSpoiler ? 'border-b border-border-subtle' : ''"
            >
              <img
                :src="assetUrl(`img/ship/banner/${row.master.id}.png`)"
                :alt="`ship-${row.master.id}`"
                loading="lazy"
                class="block h-auto w-full"
                :class="[
                  row.count === 0 && props.isAvoidSpoiler ? 'scale-y-75 blur-[9px] grayscale-[80%]' : '',
                  row.count === 0 && !props.isAvoidSpoiler ? 'grayscale-[60%]' : '',
                ]"
              />
            </div>

            <button
              v-for="(data, j) in row.detail"
              :key="`detail_${j}`"
              type="button"
              class="flex w-full cursor-pointer flex-col border-b border-border-subtle/70 text-left transition-colors last:border-b-0"
              :class="detailRowClass(data)"
              @click="emit('click-row', data)"
              @mouseenter="(e) => emit('hover-row', data, e)"
              @mouseleave="emit('leave-row')"
            >
              <template v-if="data.count">
                <div class="relative flex min-h-7 w-full items-center justify-between py-0.5 pr-0.5 pl-1">
                  <div class="grid grid-cols-2 items-center gap-x-1 sm:flex sm:gap-x-0 tabular-nums">
                    <div class="flex min-w-[38px] items-center justify-between text-xs sm:mr-1 sm:w-[28px] sm:min-w-0 sm:justify-end sm:text-sm">
                      <span class="sm:hidden">Lv.</span>
                      <span class="font-medium">{{ data.level }}</span>
                    </div>
                    <div class="flex min-w-[38px] items-center justify-between gap-0.5 text-xs sm:w-[48px] sm:min-w-0 sm:justify-start sm:text-sm">
                      <img :src="assetUrl('img/util/status_hp.png')" alt="hp" class="h-4 w-auto shrink-0" />
                      <span :class="data.impHP ? 'font-semibold' : ''">{{ data.hp }}</span>
                    </div>
                    <div class="flex min-w-[38px] items-center justify-between gap-0.5 text-xs sm:w-[48px] sm:min-w-0 sm:justify-start sm:text-sm">
                      <img :src="assetUrl('img/util/status_asw.png')" alt="asw" class="h-4 w-auto shrink-0" />
                      <span :class="data.impAsw ? 'font-semibold' : ''">{{ data.asw }}</span>
                    </div>
                    <div class="flex min-w-[38px] items-center justify-between gap-0.5 text-xs sm:w-[48px] sm:min-w-0 sm:justify-start sm:text-sm">
                      <img :src="assetUrl('img/util/status_luck.png')" alt="luck" class="h-4 w-auto shrink-0" />
                      <span :class="data.impLuck ? 'font-semibold' : ''">{{ data.luck }}</span>
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center">
                    <div
                      class="w-[37px] self-end"
                      :class="data.stockData.area > 0 ? 'h-[40px]' : ''"
                    >
                      <img
                        v-if="data.stockData.area > 0"
                        :src="assetUrl(`img/tags/area${data.stockData.area}_min.webp`)"
                        :alt="`area-${data.stockData.area}`"
                        class="pointer-events-none absolute right-[22px] bottom-0 h-[40px] w-[37px] object-contain"
                      />
                    </div>
                    <div class="h-6 w-6 shrink-0">
                      <img
                        v-if="data.stockData.releaseExpand"
                        :src="assetUrl('img/util/slot_ex.png')"
                        alt="ex-slot"
                        class="h-6 w-6 object-contain"
                      />
                    </div>
                    <img
                      v-if="data.stockData.spEffectItems?.length"
                      :src="assetUrl(
                        data.stockData.area > 0
                          ? `img/util/${data.stockData.spEffectItems.some((v) => v.kind === 1) ? 'miiro' : 'tasuki'}.png`
                          : `img/util/${data.stockData.spEffectItems.some((v) => v.kind === 1) ? 'miiro_min' : 'tasuki_min'}.png`,
                      )"
                      alt="sp-item"
                      class="pointer-events-none absolute top-0 object-contain"
                      :class="data.stockData.area > 0 ? 'right-[54px] h-[40px] w-[16px]' : 'right-[38px] h-6 w-[14px]'"
                    />
                  </div>
                </div>

                <div
                  v-if="data.expandedSlotTotal > 0"
                  class="flex items-center gap-1 px-1.5 pt-0.5 pb-1 text-[10px] leading-tight tabular-nums"
                >
                  <span class="inline-flex shrink-0 items-center gap-0.5 rounded bg-teal-700/90 px-1 py-px font-bold text-white">
                    <IconAirplane class="h-2.5 w-2.5" />
                    +{{ data.expandedSlotTotal }}
                  </span>
                  <span class="min-w-0 truncate">
                    <template v-for="(slot, sIdx) in data.slots" :key="`ds_${sIdx}`">
                      <span v-if="sIdx > 0">/</span>
                      <span :class="data.expandedSlotDiffs[sIdx] > 0 ? 'font-bold text-teal-800 dark:text-teal-300' : ''">
                        {{ slot }}
                      </span>
                    </template>
                  </span>
                </div>
              </template>
              <template v-else>
                <div class="w-full py-1 text-center text-[11px] text-text-muted">
                  {{ t('Database.新規登録') }}
                </div>
              </template>
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
