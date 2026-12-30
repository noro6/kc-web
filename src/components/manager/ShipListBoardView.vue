<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import type { ShipBannerStyle } from '@/classes/siteSetting';
import { formatShipName } from '@/lib/shipDisplayHelper';
import type { AltShipTypeGroup, ShipRowData } from '@/lib/shipManagerFilter';
import { assetUrl } from '@/lib/utils';

interface Props {
  groups: readonly AltShipTypeGroup[];
  maxAreas: number;
  bannerStyle: ShipBannerStyle;
  isAvoidSpoiler: boolean;
  needTrans: boolean;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'click-row': [row: ShipRowData, event: MouseEvent];
  'hover-row': [row: ShipRowData, event: MouseEvent];
  'leave-row': [];
}>();

const { t } = useI18n();

const failedRemodelIds = ref<Set<number>>(new Set());

function markRemodelFailed(shipId: number): void {
  if (failedRemodelIds.value.has(shipId)) return;
  const next = new Set(failedRemodelIds.value);
  next.add(shipId);
  failedRemodelIds.value = next;
}

function shouldUseRemodel(shipId: number): boolean {
  return props.bannerStyle === 'remodel' && !failedRemodelIds.value.has(shipId);
}

function getShipTypeName(name: string): string {
  if (props.isNotJapanese) {
    return Convert.getShipTypeNameArray(name).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return name;
}

function getGroupOwnedCount(group: AltShipTypeGroup): number {
  let total = 0;
  for (let i = 0; i < group.rows.length; i += 1) {
    const outer = group.rows[i];
    for (let j = 0; j < outer.length; j += 1) {
      total += outer[j].count;
    }
  }
  return total;
}

function detailRowClass(data: ShipRowData): string {
  if (data.count === 0) {
    return 'bg-subtle/40 text-text-muted hover:bg-subtle';
  }
  if (data.stockData.level === Const.MAX_LEVEL) {
    return 'bg-[rgba(131,220,255,0.75)] text-neutral-900 hover:bg-[rgba(255,242,128,0.92)] hover:text-neutral-900';
  }
  if (data.stockData.level > 99) {
    return 'bg-[rgba(255,163,163,0.75)] text-neutral-900 hover:bg-[rgba(255,242,128,0.92)] hover:text-neutral-900';
  }
  if (data.stockData.level === 99) {
    return 'bg-[rgba(131,255,131,0.75)] text-neutral-900 hover:bg-[rgba(255,242,128,0.92)] hover:text-neutral-900';
  }
  return 'bg-surface/90 text-text-primary hover:bg-[rgba(255,242,128,0.92)] hover:text-neutral-900';
}
</script>

<template>
  <div class="flex flex-wrap items-start gap-3">
    <section
      v-for="typeData in props.groups"
      :key="typeData.typeName"
      class="w-max max-w-full rounded-xl border border-border-subtle bg-surface p-2.5 shadow-xs"
    >
      <div class="mx-1 mb-2.5 flex items-center gap-2">
        <h2 class="text-sm font-semibold text-text-primary sm:text-[15px]">
          {{ getShipTypeName(typeData.typeName) }}
        </h2>
        <span class="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-medium text-text-secondary tabular-nums">
          {{ getGroupOwnedCount(typeData) }}
        </span>
      </div>

      <div class="flex flex-wrap items-start gap-2">
        <div
          v-for="(outer, y) in typeData.rows"
          :key="outer[0]?.master.originalId ?? y"
          class="w-[168px] shrink-0 overflow-hidden rounded-lg border border-border-subtle bg-elevated sm:w-[252px]"
        >
          <div
            v-for="row in outer"
            :key="row.master.id"
            class="border-t border-border-subtle/80 first:border-t-0"
          >
            <div
              v-if="shouldUseRemodel(row.master.id)"
              class="relative h-[48px] overflow-hidden border-b border-border-subtle/70 sm:h-[60px]"
              :style="{
                background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 10%, var(--bg-surface)) 0%, var(--bg-surface) 75%)',
              }"
            >
              <img
                :src="assetUrl(`img/ship/remodel/${row.master.id}.png`)"
                :alt="`ship-${row.master.id}`"
                loading="lazy"
                draggable="false"
                class="pointer-events-none absolute inset-y-0 -left-2 z-0 h-full w-auto max-w-none select-none object-contain object-left"
                :class="[
                  row.count === 0 && props.isAvoidSpoiler ? 'scale-y-75 blur-[9px] grayscale-[80%]' : '',
                  row.count === 0 && !props.isAvoidSpoiler ? 'grayscale-[60%] opacity-80' : '',
                ]"
                @error="markRemodelFailed(row.master.id)"
              />
              <div
                class="pointer-events-none absolute inset-0 z-[1]"
                :style="{
                  background: 'linear-gradient(to top, rgba(16, 20, 26, 0.72) 0%, rgba(16, 20, 26, 0.24) 26%, rgba(16, 20, 26, 0) 48%), linear-gradient(115deg, rgba(16, 20, 26, 0) 42%, rgba(16, 20, 26, 0.42) 78%, rgba(16, 20, 26, 0.68) 100%)',
                }"
              ></div>
              <div
                v-if="row.count"
                class="pointer-events-none absolute top-1 right-1.5 z-[2] rounded-full bg-[rgba(16,20,26,0.58)] px-1.5 py-px text-[10px] font-semibold leading-tight text-white tabular-nums backdrop-blur-[2px] sm:right-2"
              >
                {{ t('Database.在籍') }} {{ row.count }}
              </div>
              <div
                class="pointer-events-none absolute inset-x-1.5 bottom-0.5 z-[2] truncate text-right text-[11px] font-semibold leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.9),0_0_6px_rgba(0,0,0,0.65)] sm:inset-x-2 sm:bottom-1 sm:text-xs"
                :title="formatShipName(row.master, props.needTrans, t)"
              >
                {{ formatShipName(row.master, props.needTrans, t) }}
              </div>
            </div>
            <template v-else>
              <div class="flex min-h-8 items-center gap-2 px-2.5 py-1.5">
                <div class="min-w-0 flex-1 truncate text-[13px] font-medium text-text-primary sm:text-sm">
                  {{ formatShipName(row.master, props.needTrans, t) }}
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
            </template>

            <button
              v-for="(data, j) in row.detail"
              :key="data.count > 0 ? `stock-${data.stockData.uniqueId}` : `unowned-${data.ship.id}-${j}`"
              type="button"
              class="flex w-full cursor-pointer flex-col border-b border-border-subtle/70 text-left transition-colors last:border-b-0"
              :class="detailRowClass(data)"
              @click="(e) => emit('click-row', data, e)"
              @mouseenter="(e) => emit('hover-row', data, e)"
              @mouseleave="emit('leave-row')"
            >
              <template v-if="data.count">
                <div class="flex min-h-8 w-full items-center justify-between gap-1 px-1.5 py-1">
                  <!-- Left: stats -->
                  <div class="grid flex-1 grid-cols-2 items-center gap-x-1.5 gap-y-0.5 tabular-nums sm:flex sm:gap-x-1.5">
                    <span class="text-xs font-semibold sm:min-w-[26px] sm:text-right sm:text-[13px]">
                      <span class="mr-0.5 text-[10px] font-normal opacity-75 sm:hidden">Lv</span>{{ data.level }}
                    </span>
                    <span class="inline-flex items-center gap-0.5 text-xs">
                      <img :src="assetUrl('img/util/status_hp.png')" alt="hp" class="h-3.5 w-auto shrink-0" />
                      <span :class="data.impHP ? 'font-semibold' : ''">{{ data.hp }}</span>
                    </span>
                    <span class="inline-flex items-center gap-0.5 text-xs">
                      <img :src="assetUrl('img/util/status_asw.png')" alt="asw" class="h-3.5 w-auto shrink-0" />
                      <span :class="data.impAsw ? 'font-semibold' : ''">{{ data.asw }}</span>
                    </span>
                    <span class="inline-flex items-center gap-0.5 text-xs">
                      <img :src="assetUrl('img/util/status_luck.png')" alt="luck" class="h-3.5 w-auto shrink-0" />
                      <span :class="data.impLuck ? 'font-semibold' : ''">{{ data.luck }}</span>
                    </span>
                  </div>

                  <!-- Right: icons (flex layout, zero overlap) -->
                  <div class="flex shrink-0 items-center gap-0.5">
                    <img
                      v-if="data.stockData.spEffectItems?.length"
                      :src="assetUrl(`img/util/${data.stockData.spEffectItems.some((v) => v.kind === 1) ? 'miiro_min' : 'tasuki_min'}.png`)"
                      alt="sp-item"
                      class="h-6 w-[14px] shrink-0 object-contain"
                    />
                    <img
                      v-if="data.stockData.area > 0 && data.stockData.area <= props.maxAreas"
                      :src="assetUrl(`img/tags/area${data.stockData.area}_min.webp`)"
                      :alt="`area-${data.stockData.area}`"
                      class="h-7 w-6 shrink-0 object-contain"
                    />
                    <img
                      v-if="data.stockData.releaseExpand"
                      :src="assetUrl('img/util/slot_ex.png')"
                      alt="ex-slot"
                      class="h-5 w-5 shrink-0 object-contain"
                    />
                  </div>
                </div>

                <div
                  v-if="data.expandedSlotTotal > 0"
                  class="px-1.5 pb-1.5 text-[10px] leading-tight tabular-nums"
                >
                  <div class="inline-flex max-w-full items-center gap-1.5 rounded border border-white/15 bg-[rgba(16,20,26,0.78)] px-1.5 py-0.5 text-white/60 shadow-2xs">
                    <span class="inline-flex shrink-0 items-center gap-0.5 font-bold text-teal-300">
                      <IconAirplane class="h-2.5 w-2.5" />
                      +{{ data.expandedSlotTotal }}
                    </span>
                    <span class="h-2.5 w-px shrink-0 bg-white/25" aria-hidden="true"></span>
                    <span class="min-w-0 truncate">
                      <template v-for="(slot, sIdx) in data.slots" :key="`ds_${sIdx}`">
                        <span v-if="sIdx > 0" class="mx-px text-white/35">/</span>
                        <span :class="data.expandedSlotDiffs[sIdx] > 0 ? 'font-bold text-teal-300' : ''">
                          {{ slot }}
                        </span>
                      </template>
                    </span>
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="w-full py-1.5 text-center text-[11px] text-text-muted">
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
