<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconFunctionVariant from '~icons/mdi/function-variant';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { Stage2Summary, Stage2TableRow } from '@/composables/antiAirLogic';
import { assetUrl } from '@/lib/utils';
import { UiPopover, UiTooltip } from '@/components/ui';
import AntiAirFormulaDetail from './AntiAirFormulaDetail.vue';

interface Props {
  rows: Stage2TableRow[];
  summary: Stage2Summary;
  attackerSlot: number;
  selectedCutInId: number;
  isUnionFleet: boolean;
  needTrans: boolean;
  getShipName: (master: ShipMaster | EnemyMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'select-cut-in': [cutInId: number];
}>();

const { t } = useI18n();

const showFleetSections = computed(() => (
  props.isUnionFleet
  && props.rows.some((r) => !r.isEscort)
  && props.rows.some((r) => r.isEscort)
));

const groupedSections = computed(() => {
  if (!showFleetSections.value) {
    return [{ key: 'all', title: '', rows: props.rows }];
  }
  return [
    {
      key: 'main',
      title: t('Fleet.第x艦隊', { number: 1 }),
      rows: props.rows.filter((r) => !r.isEscort),
    },
    {
      key: 'escort',
      title: t('Fleet.第x艦隊', { number: 2 }),
      rows: props.rows.filter((r) => r.isEscort),
    },
  ];
});

function getRowHighlightClass(row: Stage2TableRow): string {
  if (props.attackerSlot > 0 && row.sum >= props.attackerSlot) {
    return 'bg-status-danger-soft/55 hover:bg-status-danger-soft/80';
  }
  if (props.attackerSlot > 0 && row.sum >= props.attackerSlot / 2) {
    return 'bg-status-warning-soft/55 hover:bg-status-warning-soft/80';
  }
  return 'hover:bg-subtle/40';
}

function getRatioWidth(sum: number): string {
  if (props.attackerSlot <= 0) return '0%';
  return `${Math.min(100, (sum / props.attackerSlot) * 100).toFixed(1)}%`;
}

function getBarColorClass(sum: number): string {
  if (props.attackerSlot > 0 && sum >= props.attackerSlot) return 'bg-status-danger';
  if (props.attackerSlot > 0 && sum >= props.attackerSlot / 2) return 'bg-status-warning';
  return 'bg-accent';
}

function handleCutInBadgeClick(cutInId: number): void {
  emit('select-cut-in', cutInId === props.selectedCutInId ? 0 : cutInId);
}
</script>

<template>
  <div class="overflow-x-auto rounded-lg border border-border-subtle bg-surface">
    <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
      <thead class="sticky top-0 z-10 bg-subtle text-[10px] text-text-secondary">
        <tr class="border-b border-border-strong">
          <th class="px-2 py-1.5 text-left font-medium">{{ t('Fleet.艦娘') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Common.加重対空') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Fleet.割合撃墜') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Fleet.固定撃墜') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Fleet.最低保証') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Result.期待撃墜') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Fleet.両成功') }}</th>
          <th class="px-2 py-1.5 text-center font-medium">{{ t('Result.計算式') }}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="section in groupedSections" :key="section.key">
          <tr v-if="section.title" class="border-b border-border-subtle bg-elevated/80">
            <td colspan="8" class="px-2 py-1 text-left text-[10px] font-semibold text-accent">
              {{ section.title }}
            </td>
          </tr>
          <tr
            v-for="item in section.rows"
            :key="`${section.key}-${item.shipIndex}`"
            class="border-b border-border-subtle/70 transition-colors"
            :class="getRowHighlightClass(item)"
          >
            <td class="px-2 py-0.5 text-left">
              <div class="flex items-center gap-2">
                <img
                  :src="assetUrl(`img/ship/banner/${item.id}.png`)"
                  :alt="props.getShipName(item.data)"
                  class="h-[28px] w-[112px] shrink-0 object-contain"
                />
                <div class="hidden min-w-0 sm:block">
                  <div v-if="item.isEnemy" class="text-[9px] leading-tight text-accent">id {{ item.id }}</div>
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="max-w-[9rem] truncate text-xs text-text-primary">
                      {{ props.getShipName(item.data) }}
                    </span>
                    <button
                      v-for="ciId in item.cutInIds"
                      :key="ciId"
                      type="button"
                      class="inline-flex cursor-pointer items-center rounded border px-1 py-0 text-[9px] font-medium leading-4 transition-colors tabular-nums"
                      :class="ciId === props.selectedCutInId
                        ? 'border-accent bg-accent text-accent-foreground'
                        : 'border-border-strong/70 bg-elevated text-text-secondary hover:border-accent hover:text-text-primary'"
                      @click="handleCutInBadgeClick(ciId)"
                    >
                      {{ ciId }}{{ t('UI.種') }}
                    </button>
                  </div>
                </div>
              </div>
            </td>
            <td class="px-2 py-1">{{ item.antiAirWeight }}</td>
            <td class="px-2 py-1">{{ item.rate }} ( {{ t('Common.x機', { number: item.rateDown }) }} )</td>
            <td class="px-2 py-1">{{ item.fix }}</td>
            <td class="px-2 py-1">{{ item.min }}</td>
            <td class="px-2 py-1">
              <UiTooltip side="left" :delay-duration="120" class="min-w-[10.5rem] p-2">
                <span class="inline-block cursor-help border-b border-dotted border-border-strong px-0.5 text-text-primary">
                  {{ item.expected.toFixed(1) }}
                </span>
                <template #content>
                  <div class="flex flex-col gap-1 text-[11px] tabular-nums">
                    <div class="border-b border-border-subtle pb-1 text-[10px] font-semibold text-text-secondary">
                      {{ props.getShipName(item.data) }} (25% × 4)
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-text-secondary">{{ t('Fleet.両成功') }}</span>
                      <strong class="text-text-primary">{{ t('Common.x機', { number: item.patterns.bothSuccess }) }}</strong>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-text-secondary">{{ t('Result.割合のみ') }}</span>
                      <span>{{ t('Common.x機', { number: item.patterns.rateOnly }) }}</span>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-text-secondary">{{ t('Result.固定のみ') }}</span>
                      <span>{{ t('Common.x機', { number: item.patterns.fixOnly }) }}</span>
                    </div>
                    <div class="flex items-center justify-between gap-3">
                      <span class="text-text-secondary">{{ t('Result.両失敗') }}</span>
                      <span>{{ t('Common.x機', { number: item.patterns.bothFail }) }}</span>
                    </div>
                    <div class="mt-0.5 flex items-center justify-between gap-3 border-t border-border-subtle pt-1">
                      <span class="text-text-secondary">{{ t('Result.全滅率') }}</span>
                      <strong :class="item.annihilationRate > 0 ? 'text-status-danger' : 'text-text-primary'">
                        {{ item.annihilationRate.toFixed(0) }}%
                      </strong>
                    </div>
                  </div>
                </template>
              </UiTooltip>
            </td>
            <td class="min-w-[4.5rem] px-2 py-1">
              <div class="flex flex-col items-end gap-0.5">
                <span class="font-semibold text-text-primary">{{ item.sum }}</span>
                <div class="h-1 w-14 overflow-hidden rounded-full bg-subtle">
                  <div
                    class="h-full rounded-full transition-all duration-150"
                    :class="getBarColorClass(item.sum)"
                    :style="{ width: getRatioWidth(item.sum) }"
                  ></div>
                </div>
              </div>
            </td>
            <td class="px-1.5 py-1 text-center">
              <UiPopover
                side="left"
                align="center"
                class="max-h-[78vh] w-[min(96vw,64rem)]"
              >
                <template #trigger>
                  <button
                    type="button"
                    class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-border-subtle bg-elevated text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary data-[state=open]:border-accent data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
                    :title="t('Result.計算式')"
                  >
                    <IconFunctionVariant class="h-3.5 w-3.5" />
                  </button>
                </template>
                <AntiAirFormulaDetail
                  :row="item"
                  :attacker-slot="props.attackerSlot"
                  :ship-name="props.getShipName(item.data)"
                  :need-trans="props.needTrans"
                />
              </UiPopover>
            </td>
          </tr>
        </template>
      </tbody>
      <tfoot v-if="props.rows.length > 0">
        <tr class="border-t border-border-strong bg-elevated font-semibold text-text-primary">
          <td class="px-2 py-1.5 text-left text-[11px]">{{ t('Result.艦隊平均') }}</td>
          <td class="px-2 py-1.5">{{ props.summary.avgAntiAirWeight.toFixed(1) }}</td>
          <td class="px-2 py-1.5">
            {{ props.summary.avgRate.toFixed(1) }}% ( {{ t('Common.x機', { number: props.summary.avgRateDown.toFixed(1) }) }} )
          </td>
          <td class="px-2 py-1.5">{{ props.summary.avgFix.toFixed(1) }}</td>
          <td class="px-2 py-1.5">{{ props.summary.avgMin.toFixed(1) }}</td>
          <td class="px-2 py-1.5">{{ props.summary.avgExpected.toFixed(1) }}</td>
          <td class="px-2 py-1.5">{{ props.summary.avgSum.toFixed(1) }}</td>
          <td class="px-1.5 py-1.5"></td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>
