<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import {
  buildShipCompareDiffRows,
  buildShipCompareSummary,
} from '@/lib/shipCompareHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useStockStore } from '@/stores/stock';
import { UiCard, UiSwitch } from '@/components/ui';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();

const typeIndex = ref(0);
const diffOnly = ref(false);
const isNotJapanese = computed(() => locale.value !== 'ja');

const summaryRows = computed(() =>
  buildShipCompareSummary(masterStore.ships, stockStore.shipStock, stockStore.tempShipStock),
);

const allDiffRows = computed(() => {
  const typeDef = Const.SHIP_TYPES_ALT2[typeIndex.value];
  if (!typeDef) return [];
  return buildShipCompareDiffRows(
    masterStore.ships,
    stockStore.shipStock,
    stockStore.tempShipStock,
    typeDef.types,
  );
});

const diffRows = computed(() =>
  diffOnly.value ? allDiffRows.value.filter((row) => row.hasAnyDiff) : allDiffRows.value,
);

function getTypeSummaryClass(idx: number): string {
  const row = summaryRows.value[idx];
  if (typeIndex.value === idx) {
    return 'border-accent/60 bg-accent-soft font-medium text-accent';
  }
  if (row?.isWin) return 'border-emerald-500/40 bg-emerald-500/10 text-text-primary hover:bg-emerald-500/18';
  if (row?.isLose) return 'border-rose-500/40 bg-rose-500/10 text-text-primary hover:bg-rose-500/18';
  return 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle';
}

function ownCellClass(row: { isMore: boolean; isLess: boolean; stock2?: unknown }): string {
  if (!row.stock2) return 'bg-sky-400/20';
  if (row.isMore) return 'bg-emerald-400/20';
  if (row.isLess) return 'bg-rose-400/20';
  return '';
}

function tempCellClass(row: { isMore: boolean; isLess: boolean; stock1?: unknown }): string {
  if (!row.stock1) return 'bg-sky-400/20';
  if (row.isLess) return 'bg-emerald-400/20';
  if (row.isMore) return 'bg-rose-400/20';
  return '';
}
</script>

<template>
  <div class="space-y-3 py-2 text-xs">
    <!-- Summary table -->
    <UiCard class="overflow-hidden p-0">
      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead class="border-b border-border-subtle bg-subtle/80 text-[11px] text-text-secondary">
            <tr>
              <th class="whitespace-nowrap px-3 py-2 text-left font-medium">{{ t('Database.艦種') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.登録艦隊') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.現在閲覧中の艦隊') }}</th>
              <th class="whitespace-nowrap px-3 py-2 text-right font-medium">{{ t('Database.差') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/70 tabular-nums">
            <tr
              v-for="(row, i) in summaryRows"
              :key="`cmp-sum-${i}`"
              :class="row.isTotal ? 'bg-subtle/60 font-semibold' : 'hover:bg-subtle/40'"
            >
              <td class="whitespace-nowrap px-3 py-2 text-left">
                {{ isNotJapanese ? t(`SType.${row.name}`) : row.name }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right" :class="row.isWin ? 'bg-emerald-400/15' : ''">
                {{ row.sumExp.toLocaleString() }}
              </td>
              <td class="whitespace-nowrap px-3 py-2 text-right" :class="row.isLose ? 'bg-emerald-400/15' : ''">
                {{ row.tempSumExp.toLocaleString() }}
              </td>
              <td
                class="whitespace-nowrap px-3 py-2 text-right font-medium"
                :class="row.isWin ? 'text-emerald-600 dark:text-emerald-400' : (row.isLose ? 'text-rose-600 dark:text-rose-400' : '')"
              >
                {{ row.sub > 0 ? `+${row.sub.toLocaleString()}` : row.sub.toLocaleString() }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UiCard>

    <!-- Type tabs & diff-only toggle -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="(typeDef, idx) in Const.SHIP_TYPES_ALT2"
          :key="`cmp-type-${idx}`"
          type="button"
          class="h-8 cursor-pointer rounded-md border px-2.5 text-xs transition-colors"
          :class="getTypeSummaryClass(idx)"
          @click="typeIndex = idx"
        >
          {{ isNotJapanese ? t(`SType.${typeDef.text}`) : typeDef.text }}
        </button>
      </div>
      <div class="ml-auto">
        <UiSwitch v-model="diffOnly" :label="String(t('UI.差分のみ表示'))" />
      </div>
    </div>

    <!-- Side-by-side diff table -->
    <UiCard class="overflow-hidden p-0">
      <div class="max-h-[70vh] overflow-auto">
        <table class="w-full border-collapse text-xs">
          <thead class="sticky top-0 z-10 border-b border-border-subtle bg-subtle/90 text-[11px] text-text-secondary backdrop-blur-xs">
            <tr>
              <th class="whitespace-nowrap px-2 py-2 text-left font-medium">{{ t('Database.登録艦隊') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">Lv</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.経験値') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.耐久改修') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.対潜改修') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.運改修') }}</th>
              <th class="whitespace-nowrap border-l border-border-subtle px-2 py-2 text-left font-medium">{{ t('Database.現在閲覧中の艦隊') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">Lv</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.経験値') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.耐久改修') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.対潜改修') }}</th>
              <th class="whitespace-nowrap px-2 py-2 text-right font-medium">{{ t('Database.運改修') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/70 tabular-nums">
            <tr v-if="!diffRows.length">
              <td colspan="12" class="py-8 text-center text-xs text-text-muted">
                {{ t('Common.探したけど見つからなかったよ') }}
              </td>
            </tr>
            <tr v-for="(row, i) in diffRows" :key="`cmp-row-${row.id}-${i}`" class="h-10">
              <template v-if="row.stock1">
                <td class="p-0" :class="ownCellClass(row)">
                  <img
                    :src="assetUrl(`img/ship/banner/${row.id}.png`)"
                    :alt="`ship-${row.id}`"
                    class="h-[36px] w-[144px] min-w-[144px] object-contain"
                    loading="lazy"
                  />
                </td>
                <td class="whitespace-nowrap px-2 text-right" :class="ownCellClass(row)">{{ row.stock1.level }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="ownCellClass(row)">{{ row.stock1.exp.toLocaleString() }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="ownCellClass(row)">{{ row.stock1.improvement.hp || '' }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="ownCellClass(row)">{{ row.stock1.improvement.asw || '' }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="ownCellClass(row)">{{ row.stock1.improvement.luck || '' }}</td>
              </template>
              <td v-else colspan="6" class="bg-subtle/60"></td>

              <template v-if="row.stock2">
                <td class="border-l border-border-subtle p-0" :class="tempCellClass(row)">
                  <img
                    :src="assetUrl(`img/ship/banner/${row.id}.png`)"
                    :alt="`ship-${row.id}`"
                    class="h-[36px] w-[144px] min-w-[144px] object-contain"
                    loading="lazy"
                  />
                </td>
                <td class="whitespace-nowrap px-2 text-right" :class="tempCellClass(row)">{{ row.stock2.level }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="tempCellClass(row)">{{ row.stock2.exp.toLocaleString() }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="tempCellClass(row)">{{ row.stock2.improvement.hp || '' }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="tempCellClass(row)">{{ row.stock2.improvement.asw || '' }}</td>
                <td class="whitespace-nowrap px-2 text-right" :class="tempCellClass(row)">{{ row.stock2.improvement.luck || '' }}</td>
              </template>
              <td v-else colspan="6" class="border-l border-border-subtle bg-subtle/60"></td>
            </tr>
          </tbody>
        </table>
      </div>
    </UiCard>
  </div>
</template>
