<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import Convert from '@/classes/convert';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { AreaTagMemo } from '@/classes/siteSetting';
import type { AreaBoardGroup } from '@/lib/shipAreaManagerHelper';
import { assetUrl } from '@/lib/utils';

interface Props {
  groups: readonly AreaBoardGroup[];
  memoMap: ReadonlyMap<number, AreaTagMemo>;
  includeEmptyAreas: boolean;
  includeMemos: boolean;
  getShipName: (ship: ShipMaster) => string;
}

const props = defineProps<Props>();
const { t } = useI18n();

const visibleGroups = computed(() => (
  props.includeEmptyAreas
    ? props.groups
    : props.groups.filter((g) => g.totalCount > 0)
));

const totalTagged = computed(() => props.groups.reduce((sum, g) => sum + g.totalCount, 0));
const usedAreas = computed(() => props.groups.filter((g) => g.totalCount > 0).length);
const dateText = computed(() => Convert.formatDate(new Date(), 'yyyy/MM/dd HH:mm'));
</script>

<template>
  <div class="w-[1600px] rounded-xl border border-border-strong bg-surface p-5 text-text-primary">
    <div class="mb-4 flex items-center justify-between border-b border-border-subtle pb-3">
      <div class="flex items-center gap-3">
        <span class="text-lg font-bold tracking-tight">{{ t('Database.札管理') }}</span>
        <span class="rounded-full bg-subtle px-2.5 py-0.5 text-xs font-semibold text-text-secondary tabular-nums">
          {{ t('UI.札使用状況', { used: usedAreas, total: props.groups.length }) }}
        </span>
        <span class="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent tabular-nums">
          {{ totalTagged }} {{ t('UI.隻') }}
        </span>
      </div>
      <div class="text-xs text-text-muted tabular-nums">{{ dateText }}</div>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <div
        v-for="group in visibleGroups"
        :key="`cap-area-${group.area}`"
        class="rounded-lg border border-border-subtle bg-elevated/40 p-3"
      >
        <div class="mb-2 flex items-start gap-2.5 border-b border-border-subtle/70 pb-2">
          <img
            :src="assetUrl(`img/tags/area${group.area}.webp`)"
            :alt="`area-${group.area}`"
            class="h-[46px] w-[34px] shrink-0 object-contain"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="text-sm font-bold text-text-primary">
                {{ props.memoMap.get(group.area)?.name || `${t('UI.札')} ${group.area}` }}
              </span>
              <span v-if="props.memoMap.get(group.area)?.name" class="text-[11px] text-text-muted tabular-nums">
                #{{ group.area }}
              </span>
              <span class="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-semibold text-text-secondary tabular-nums">
                {{ group.totalCount }}
              </span>
            </div>
            <p
              v-if="props.includeMemos && props.memoMap.get(group.area)?.memo"
              class="mt-0.5 text-[11px] leading-snug text-text-secondary whitespace-pre-wrap"
            >
              {{ props.memoMap.get(group.area)?.memo }}
            </p>
          </div>
        </div>

        <div v-if="group.totalCount === 0" class="py-3 text-center text-xs text-text-muted">
          {{ t('UI.配備中の艦娘なし') }}
        </div>

        <div v-else class="space-y-1.5">
          <div v-for="header in group.headers" :key="`cap-${group.area}-${header.text}`">
            <div class="mb-1 flex items-center gap-1.5">
              <span class="text-[11px] font-semibold text-text-secondary">{{ t(`SType.${header.text}`) }}</span>
              <span class="text-[10px] text-text-muted tabular-nums">({{ header.ships.length }})</span>
              <div class="h-px flex-1 bg-border-subtle"></div>
            </div>
            <div class="flex flex-wrap gap-1">
              <div
                v-for="ship in header.ships"
                :key="`cap-ship-${ship.stockIndex}`"
                class="flex items-center gap-1 rounded border border-border-subtle/50 bg-surface p-0.5"
              >
                <div class="relative h-[30px] w-[120px] shrink-0 overflow-hidden rounded-sm">
                  <img
                    :src="assetUrl(`img/ship/banner/${ship.master.id}.png`)"
                    :alt="ship.master.name"
                    class="block h-full w-full object-cover"
                  />
                  <img
                    v-if="ship.expand"
                    :src="assetUrl('img/util/slot_ex.png')"
                    alt="ex"
                    class="absolute right-0 bottom-0 h-[20px] w-[20px] object-contain"
                  />
                  <span
                    v-if="ship.expandedSlotTotal > 0"
                    class="absolute bottom-0.5 left-0.5 inline-flex items-center gap-0.5 rounded bg-teal-700/90 px-1 py-px text-[9px] leading-none font-bold text-white tabular-nums shadow-xs"
                  >
                    <IconAirplane class="h-2.5 w-2.5" />
                    +{{ ship.expandedSlotTotal }}
                  </span>
                </div>
                <div class="w-[88px] leading-tight">
                  <div class="flex items-center gap-0.5">
                    <span class="min-w-0 truncate text-[10px] font-medium text-text-primary">
                      {{ props.getShipName(ship.master) }}
                    </span>
                    <img
                      v-if="ship.spEffectItemId > 0"
                      :src="assetUrl(`img/util/${ship.spEffectItemId === 1 ? 'miiro_min' : 'tasuki_min'}.png`)"
                      alt="sp-item"
                      class="h-3.5 w-[9px] shrink-0 object-contain"
                    />
                  </div>
                  <div class="mt-0.5 flex items-center gap-1 text-[10px] tabular-nums">
                    <span class="font-semibold text-accent">Lv{{ ship.level }}</span>
                    <span class="text-text-secondary">{{ t('Common.運') }}{{ ship.luck }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
