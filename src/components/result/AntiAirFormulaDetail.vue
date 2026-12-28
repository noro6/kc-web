<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Stage2ItemFormulaRow, Stage2TableRow } from '@/composables/antiAirLogic';
import { assetUrl } from '@/lib/utils';
import { UiBadge } from '@/components/ui';

interface Props {
  row: Stage2TableRow;
  attackerSlot: number;
  shipName: string;
  needTrans: boolean;
}

const props = defineProps<Props>();

const { t } = useI18n();

const f = computed(() => props.row.formula);

const sumItemBonusBeforeFloor = computed(() => (
  props.row.itemFormulas.reduce((acc, item) => acc + item.bonus.total100, 0) / 100
));

function formatNum(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '0';
  return Number.parseFloat(value.toFixed(digits)).toString();
}

function getItemName(item: Stage2ItemFormulaRow): string {
  return props.needTrans ? String(t(item.name)) : item.name;
}

function formatWeightExpr(item: Stage2ItemFormulaRow): string {
  const base = item.weight.typeMultiplier > 0
    ? `${item.weight.baseAntiAir} × ${formatNum(item.weight.typeMultiplier)}`
    : '0';
  if (item.weight.remodel > 0 && item.weight.remodelFactor > 0) {
    return `${base} + ${formatNum(item.weight.remodelFactor)}√${item.weight.remodel}`;
  }
  return base;
}

function formatBonusExpr(item: Stage2ItemFormulaRow): string {
  const base = `${item.bonus.baseAntiAir} × ${formatNum(item.bonus.typeMultiplier)}`;
  if (item.bonus.remodel > 0 && item.bonus.remodelFactor > 0) {
    return `${base} + ${formatNum(item.bonus.remodelFactor)}√${item.bonus.remodel}`;
  }
  return base;
}
</script>

<template>
  <div class="whitespace-normal text-left text-xs font-normal text-text-primary tabular-nums">
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <!-- Left: Stage 2 formula steps -->
      <div class="flex flex-col gap-1.5">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[13px] text-text-primary">{{ props.shipName }}</span>
          <UiBadge :variant="f.isEnemyFormula ? 'warning' : 'info'" size="xs" class="font-normal">
            {{ f.isEnemyFormula ? t('Fleet.敵側式') : t('Result.味方側式') }}
          </UiBadge>
          <UiBadge v-if="f.unionFactor !== 1" variant="neutral" size="xs" class="font-normal">
            {{ t('Result.連合補正') }} × {{ formatNum(f.unionFactor) }}
          </UiBadge>
          <UiBadge v-if="f.cutInId" variant="accent" size="xs" class="font-normal">
            {{ f.cutInId }}{{ t('UI.種') }}
          </UiBadge>
        </div>

        <div class="flex flex-col divide-y divide-border-subtle/70 rounded-md border border-border-subtle bg-surface">
          <!-- 1. Weighted AA -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Common.加重対空') }}</span>
              <span class="text-[13px] text-text-primary">{{ f.antiAirWeight }}</span>
            </div>
            <div v-if="!f.isEnemyFormula" class="text-[13px] leading-relaxed text-text-secondary">
              ⌊ ⌊ {{ t('Result.素対空') }}({{ f.shipAntiAir }}) ÷ 2
              + {{ t('Result.装備加重対空') }}({{ formatNum(f.sumAntiAirWeight) }})
              <template v-if="f.itemBonusAntiAir">
                + {{ t('Fleet.装備ボーナス') }}({{ f.itemBonusAntiAir }}) × 0.8
              </template>
              ⌋
              <span class="text-text-muted">[={{ f.antiAirWeightBeforeAvoid }}]</span>
              × {{ t('Fleet.加重対空補正') }}({{ formatNum(f.avoid1) }}) ⌋
              = <span class="text-text-primary">{{ f.antiAirWeight }}</span>
            </div>
            <div v-else class="text-[13px] leading-relaxed text-text-secondary">
              ⌊ (⌊ √({{ t('Result.素対空') }}({{ f.shipAntiAir }}) + {{ t('Result.装備対空') }}({{ f.sumItemAntiAir }})) ⌋
              <span class="text-text-muted">[={{ f.enemySqrtAntiAir }}]</span>
              + {{ t('Result.装備加重対空') }}({{ formatNum(f.sumAntiAirWeight) }}))
              <span class="text-text-muted">[={{ formatNum(f.antiAirWeightBeforeAvoid) }}]</span>
              × {{ t('Fleet.加重対空補正') }}({{ formatNum(f.avoid1) }}) ⌋
              = <span class="text-text-primary">{{ f.antiAirWeight }}</span>
            </div>
          </div>

          <!-- 2. Fleet AA -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Common.艦隊防空') }}</span>
              <span class="text-[13px] text-text-primary">{{ f.fleetAATerm }}</span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              <div>
                {{ t('Result.艦隊ボーナス計') }}({{ f.sumAntiAirBonus }})
                × {{ t('Result.陣形補正') }}({{ formatNum(f.formationCorrection) }})
                = {{ formatNum(f.fleetAntiAirBeforeAvoid) }}
              </div>
              <div>
                ⌊ {{ formatNum(f.fleetAntiAirBeforeAvoid) }} × {{ t('Fleet.艦隊防空補正') }}({{ formatNum(f.avoid2) }}) ⌋
                <span class="text-text-muted">[={{ f.fleetAntiAirAfterAvoid }}]</span>
                ÷ {{ formatNum(f.browserDivisor) }}
                = {{ formatNum(f.fleetAABonus) }}
              </div>
              <div>
                ⌊ {{ formatNum(f.fleetAABonus) }}
                <template v-if="f.itemBonusAntiAir">
                  + {{ t('Fleet.装備ボーナス') }}({{ f.itemBonusAntiAir }}) × 0.6
                </template>
                ⌋ = <span class="text-text-primary">{{ f.fleetAATerm }}</span>
              </div>
            </div>
          </div>

          <!-- 3. Proportional shootdown -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Fleet.割合撃墜') }}</span>
              <span class="text-[13px] text-text-primary">
                {{ props.row.rate }} ({{ t('Common.x機', { number: props.row.rateDown }) }})
              </span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              <div>
                0.02 × 0.25 × {{ t('Common.加重対空') }}({{ f.antiAirWeight }})
                × {{ t('Result.連合補正') }}({{ formatNum(f.unionFactor) }})
                = {{ props.row.rate }}
              </div>
              <div>
                ⌊ {{ t('Fleet.攻撃機搭載数') }}({{ props.attackerSlot }}) × {{ props.row.rate }} ⌋
                = <span class="text-text-primary">{{ t('Common.x機', { number: props.row.rateDown }) }}</span>
              </div>
            </div>
          </div>

          <!-- 4. Fixed shootdown -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Fleet.固定撃墜') }}</span>
              <span class="text-[13px] text-text-primary">{{ t('Common.x機', { number: props.row.fix }) }}</span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              ⌊ ({{ t('Common.加重対空') }}({{ f.antiAirWeight }}) + {{ t('Common.艦隊防空') }}({{ f.fleetAATerm }}))
              × 0.25
              × {{ t('Result.敵味方補正') }}({{ formatNum(f.aerialCorr) }})
              × {{ t('Result.連合補正') }}({{ formatNum(f.unionFactor) }})
              × {{ t('Fleet.対空CI') }}({{ formatNum(f.cutInRateCorr) }}) ⌋
              = <span class="text-text-primary">{{ t('Common.x機', { number: props.row.fix }) }}</span>
            </div>
          </div>

          <!-- 5. Minimum & Both success -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">
                {{ t('Fleet.最低保証') }} / {{ t('Fleet.両成功') }}
              </span>
              <span class="text-[13px] text-text-primary">
                {{ props.row.min }} / {{ props.row.sum }}
              </span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              <div>
                {{ t('Fleet.最低保証') }}:
                ⌊ {{ f.cutInFixCorrA }} × {{ formatNum(f.avoid3) }} + {{ f.cutInFixCorrB }} × {{ formatNum(f.avoid4) }} ⌋
                = <span class="text-text-primary">{{ props.row.min }}</span>
              </div>
              <div>
                {{ t('Fleet.両成功') }}:
                {{ props.row.rateDown }} + {{ props.row.fix }} + {{ props.row.min }}
                = <span class="text-text-primary">{{ props.row.sum }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Per-equipment breakdown -->
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between">
          <span class="text-[13px] text-text-primary">{{ t('Result.装備内訳') }}</span>
          <span v-if="f.itemBonusAntiAir" class="text-[11px] text-accent">
            {{ t('Fleet.装備ボーナス') }} +{{ f.itemBonusAntiAir }}
          </span>
        </div>

        <div
          v-if="props.row.itemFormulas.length === 0"
          class="flex h-20 items-center justify-center rounded-md border border-dashed border-border-strong bg-surface text-xs text-text-muted"
        >
          {{ t('Result.装備なし') }}
        </div>

        <div v-else class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
          <table class="w-full border-collapse text-right text-xs font-normal tabular-nums">
            <thead class="bg-subtle text-[11px] text-text-secondary">
              <tr class="border-b border-border-strong">
                <th class="w-px whitespace-nowrap px-2 py-1.5 text-left font-normal"></th>
                <th class="whitespace-nowrap px-2 py-1.5 text-left font-normal">{{ t('ItemList.名称') }}</th>
                <th class="whitespace-nowrap px-2 py-1.5 font-normal">{{ t('Common.対空') }}</th>
                <th class="whitespace-nowrap px-2 py-1.5 font-normal">{{ t('Common.加重対空') }}</th>
                <th class="whitespace-nowrap px-2 py-1.5 font-normal">{{ t('Common.艦隊防空') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, idx) in props.row.itemFormulas"
                :key="`${item.isExSlot ? 'ex' : 'slot'}-${item.slotIndex}-${idx}`"
                class="border-b border-border-subtle/60"
              >
                <td class="w-px whitespace-nowrap px-2 py-1.5 text-left">
                  <UiBadge v-if="item.isExSlot" variant="info" size="xs" class="font-normal">
                    {{ t('Fleet.補強増設') }}
                  </UiBadge>
                  <span v-else class="inline-block w-4 text-center text-[11px] text-text-muted">
                    {{ item.slotIndex + 1 }}
                  </span>
                </td>
                <td class="max-w-[10.5rem] px-2 py-1.5 text-left">
                  <div class="flex items-center gap-1.5">
                    <img
                      :src="assetUrl(`img/type/icon${item.iconTypeId}.png`)"
                      alt=""
                      class="h-4 w-4 shrink-0 object-contain"
                    />
                    <span class="truncate text-text-primary">{{ getItemName(item) }}</span>
                    <span v-if="item.remodel > 0" class="shrink-0 text-[11px] text-[var(--remodel-color)]">
                      ★{{ item.remodel }}
                    </span>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1.5 text-text-primary">{{ item.antiAir }}</td>
                <td class="whitespace-nowrap px-2 py-1.5">
                  <div class="text-text-primary">{{ formatNum(item.weight.total) }}</div>
                  <div class="text-[11px] text-text-muted">{{ formatWeightExpr(item) }}</div>
                </td>
                <td class="whitespace-nowrap px-2 py-1.5">
                  <div class="text-text-primary">{{ formatNum(item.bonus.total) }}</div>
                  <div class="text-[11px] text-text-muted">{{ formatBonusExpr(item) }}</div>
                </td>
              </tr>
            </tbody>
            <tfoot class="border-t border-border-strong bg-elevated/70 font-normal text-text-primary">
              <tr>
                <td colspan="2" class="whitespace-nowrap px-2 py-1.5 text-left text-xs text-text-secondary">{{ t('Common.合計') }}</td>
                <td class="whitespace-nowrap px-2 py-1.5">{{ f.sumItemAntiAir }}</td>
                <td class="whitespace-nowrap px-2 py-1.5">{{ formatNum(f.sumAntiAirWeight) }}</td>
                <td class="whitespace-nowrap px-2 py-1.5">
                  <div>{{ props.row.shipAntiAirBonus }}</div>
                  <div class="text-[11px] text-text-muted">⌊{{ formatNum(sumItemBonusBeforeFloor) }}⌋</div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
