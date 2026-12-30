<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowRightThin from '~icons/mdi/arrow-right-thin';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  buildShipImportDiffRows,
  formatSignedDiff,
} from '@/lib/shipCompareHelper';
import { formatShipName } from '@/lib/shipDisplayHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiBadge, UiButton, UiDialog, UiSwitch } from '@/components/ui';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const open = ref(false);
const showNewcomers = ref(true);
const showDiffs = ref(true);
const showExpulsions = ref(true);
const showExpMode = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

watch(
  () => stockStore.shipStockDiff,
  (diff) => {
    if (!diff.diffs.length && !diff.newcomers.length && !diff.expulsionShips.length) {
      return;
    }
    const preview = buildShipImportDiffRows({
      allShips: masterStore.ships,
      currentStock: stockStore.shipStock,
      diff,
      showNewcomers: true,
      showDiffs: true,
      showExpulsions: true,
      showExpMode: false,
      translateShipName: getShipName,
      labels: {
        luckImp: String(t('Database.運改修')),
        hpImp: String(t('Database.耐久改修')),
        aswImp: String(t('Database.対潜改修')),
      },
    });
    if (preview.rows.length > 0) {
      showNewcomers.value = true;
      showDiffs.value = true;
      showExpulsions.value = true;
      showExpMode.value = false;
      open.value = true;
    }
  },
);

const result = computed(() =>
  buildShipImportDiffRows({
    allShips: masterStore.ships,
    currentStock: stockStore.shipStock,
    diff: stockStore.shipStockDiff,
    showNewcomers: showNewcomers.value,
    showDiffs: showDiffs.value,
    showExpulsions: showExpulsions.value,
    showExpMode: showExpMode.value,
    translateShipName: getShipName,
    labels: {
      luckImp: String(t('Database.運改修')),
      hpImp: String(t('Database.耐久改修')),
      aswImp: String(t('Database.対潜改修')),
    },
  }),
);

const effectiveExpMode = computed(() => result.value.effectiveExpMode);

function chipClass(active: boolean, activeClasses: string): string {
  return active
    ? activeClasses
    : 'border-border-subtle bg-transparent text-text-muted hover:bg-subtle';
}
</script>

<template>
  <UiDialog
    v-model:open="open"
    :title="String(t('Database.成長の記録'))"
    class="w-[min(96vw,50rem)]"
    body-class="flex max-h-[78vh] flex-col p-0 text-xs"
  >
    <!-- Filter bar -->
    <div class="flex flex-wrap items-center gap-2 border-b border-border-subtle px-3 py-2.5">
      <span class="text-[11px] text-text-muted">{{ t('Database.表示') }}</span>
      <button
        type="button"
        class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors"
        :class="chipClass(showNewcomers, 'border-status-danger/60 bg-status-danger-soft text-status-danger')"
        @click="showNewcomers = !showNewcomers"
      >
        <span>{{ t('Database.新規') }}</span>
        <span class="opacity-80 tabular-nums">{{ result.counts.newcomers }}</span>
      </button>
      <button
        type="button"
        class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors"
        :class="chipClass(showDiffs, 'border-status-success/60 bg-status-success-soft text-status-success')"
        @click="showDiffs = !showDiffs"
      >
        <span>{{ t('Database.更新') }}</span>
        <span class="opacity-80 tabular-nums">{{ result.counts.diffs }}</span>
      </button>
      <button
        type="button"
        class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-colors"
        :class="chipClass(showExpulsions, 'border-border-strong bg-subtle font-semibold text-text-primary')"
        @click="showExpulsions = !showExpulsions"
      >
        <span>{{ t('Database.除籍') }}</span>
        <span class="opacity-80 tabular-nums">{{ result.counts.expulsions }}</span>
      </button>

      <div class="ml-auto flex flex-wrap items-center gap-3">
        <div v-if="effectiveExpMode" class="flex items-center gap-1 text-[11px] tabular-nums">
          <span class="text-text-muted">{{ t('Database.増加経験値合計') }}</span>
          <span class="font-semibold text-text-primary">{{ result.totalDiffExp.toLocaleString() }}</span>
        </div>
        <UiSwitch
          :model-value="effectiveExpMode"
          :disabled="result.noDiff"
          :label="String(t('Database.経験値表示モード'))"
          @update:model-value="(val) => { showExpMode = val; }"
        />
      </div>
    </div>

    <!-- Diff rows table -->
    <div class="overflow-auto">
      <table class="w-full border-collapse text-xs">
        <tbody class="divide-y divide-border-subtle/70">
          <tr v-if="!result.rows.length">
            <td colspan="3" class="px-4 py-8 text-center text-text-muted">
              {{ t('UI.データがありません') }}
            </td>
          </tr>
          <tr v-for="(row, i) in result.rows" :key="`diff-${i}`">
            <td class="w-[130px] px-2 py-1.5 sm:w-[220px] sm:px-3">
              <div class="flex items-center gap-1.5">
                <img
                  :src="assetUrl(`img/ship/banner/${row.ship.id}.png`)"
                  :alt="row.ship.name"
                  class="h-[30px] w-[120px] shrink-0 object-contain"
                />
                <div class="hidden min-w-0 flex-1 sm:block">
                  <div class="text-[11px] font-bold text-accent tabular-nums">Lv {{ row.level }}</div>
                  <div class="truncate text-xs text-text-primary">{{ getShipName(row.ship) }}</div>
                </div>
              </div>
            </td>

            <td class="hidden px-2 py-1.5 text-center sm:table-cell">
              <UiBadge v-if="row.type === 1" variant="danger">{{ t('Database.新規') }}</UiBadge>
              <UiBadge v-else-if="row.type === 2" variant="success">{{ t('Database.更新') }}</UiBadge>
              <UiBadge v-else variant="neutral">{{ t('Database.除籍') }}</UiBadge>
            </td>

            <td class="px-2 py-1.5 text-[11px] sm:px-3">
              <div class="mb-0.5 sm:hidden">
                <UiBadge v-if="row.type === 1" variant="danger">{{ t('Database.新規') }}</UiBadge>
                <UiBadge v-else-if="row.type === 2" variant="success">{{ t('Database.更新') }}</UiBadge>
                <UiBadge v-else variant="neutral">{{ t('Database.除籍') }}</UiBadge>
              </div>
              <div v-if="row.type === 1 && !effectiveExpMode">{{ t('Database.着任しました。') }}</div>
              <div v-if="row.type === 3 && !effectiveExpMode">{{ t('Database.除籍されました。') }}</div>

              <div
                v-for="(log, logIdx) in row.logs"
                :key="`${log.title}-${logIdx}`"
                class="flex flex-wrap items-center gap-1"
              >
                <template v-if="log.title === '改造'">
                  <span>{{ t('Database.xから改造されました。', { base: log.old }) }}</span>
                </template>
                <template v-else-if="log.title === '補強増設'">
                  <span>{{ t('Database.補強増設を使用しました。') }}</span>
                  <img :src="assetUrl('img/util/slot_ex.png')" alt="slot_ex" class="h-5 w-5 object-contain" />
                </template>
                <template v-else-if="log.title === 'ケッコン'">
                  <span>{{ t('Database.ケッコンカッコカリしました。') }}</span>
                  <span>{{ t('Database.おめでとうございます！') }}</span>
                </template>
                <template v-else-if="log.title === '最大Lv'">
                  <span>{{ t('Database.上限Lvに達しました。') }}</span>
                  <span>{{ t('Database.おめでとうございます！') }}</span>
                </template>
                <template v-else-if="log.title === 'Lv99折り返し'">
                  <span>{{ t('Database.Lv99までの折り返し地点を超えました。') }}</span>
                  <span>{{ t('Database.後半戦もガンバレ！！！！') }}</span>
                </template>
                <template v-else-if="log.title === 'カンスト拡張折り返し'">
                  <span>{{ t('Database.LvoldからLvcurrentまでの折り返し地点を超えました。', { old: log.old, current: log.current }) }}</span>
                  <span>{{ t('Database.後半戦もガンバレ！！！！') }}</span>
                </template>
                <template v-else-if="log.title === 'Lv'">
                  <span>{{ t('Database.Lvが上昇しました。') }}</span>
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <span class="w-7 text-right">{{ log.old }}</span>
                    <IconArrowRightThin class="h-4 w-4 text-text-muted" />
                    <span class="w-7 text-right">{{ log.current }}</span>
                    <span class="text-text-secondary">( {{ formatSignedDiff(log.diff) }} )</span>
                  </span>
                </template>
                <template v-else-if="effectiveExpMode && log.title === 'exp'">
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <span class="w-[72px] text-right">{{ log.old }}</span>
                    <IconArrowRightThin class="h-4 w-4 text-text-muted" />
                    <span class="w-[72px] text-right">{{ log.current }}</span>
                    <span class="text-text-secondary">( {{ formatSignedDiff(log.diff) }} )</span>
                  </span>
                </template>
                <template v-else-if="log.title === '搭載数拡張'">
                  <span>{{ t('Database.第xスロットの搭載数をy機拡張しました！', { slot: log.slot, count: log.diff }) }}</span>
                </template>
                <template v-else>
                  <span>{{ t('Database.xしました。', { x: log.title }) }}</span>
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <span class="w-7 text-right">{{ log.old }}</span>
                    <IconArrowRightThin class="h-4 w-4 text-text-muted" />
                    <span class="w-7 text-right">{{ log.current }}</span>
                    <span class="text-text-secondary">( {{ formatSignedDiff(log.diff) }} )</span>
                  </span>
                </template>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="open = false">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
