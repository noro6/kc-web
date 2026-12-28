<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { Stage2FleetAntiAirBreakdown } from '@/composables/antiAirLogic';
import { UiBadge } from '@/components/ui';

interface Props {
  breakdown: Stage2FleetAntiAirBreakdown;
  getShipName: (master: ShipMaster | EnemyMaster) => string;
}

const props = defineProps<Props>();

const { t } = useI18n();

const f = computed(() => props.breakdown.formula);
const hasItemBonus = computed(() => (
  !f.value.isEnemy && props.breakdown.ships.some((ship) => ship.itemBonusAntiAir !== 0)
));

function formatNum(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return '0';
  return Number.parseFloat(value.toFixed(digits)).toString();
}
</script>

<template>
  <div class="whitespace-normal text-left text-xs font-normal text-text-primary tabular-nums">
    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <!-- Left: Fleet AA formula steps -->
      <div class="flex flex-col gap-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[13px] text-text-primary">{{ t('Common.艦隊防空値') }}</span>
            <UiBadge :variant="f.isEnemy ? 'warning' : 'info'" size="xs" class="font-normal">
              {{ f.isEnemy ? t('Fleet.敵側式') : t('Result.味方側式') }}
            </UiBadge>
          </div>
          <span class="text-[13px] text-text-primary">{{ f.result.toFixed(2) }}</span>
        </div>

        <div class="flex flex-col divide-y divide-border-subtle/70 rounded-md border border-border-subtle bg-surface">
          <!-- 1. Sum of ship fleet AA bonuses -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Result.艦隊ボーナス計') }}</span>
              <span class="text-[13px] text-text-primary">{{ f.sumAntiAirBonus }}</span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              <template v-if="hasItemBonus">
                ⌊ Σ({{ t('Common.艦隊防空') }} + {{ t('Fleet.装備ボーナス') }}) ⌋
              </template>
              <template v-else>
                ⌊ Σ({{ t('Common.艦隊防空') }}) ⌋
              </template>
              = <span class="text-text-primary">{{ f.sumAntiAirBonus }}</span>
            </div>
          </div>

          <!-- 2. Formation & browser correction -->
          <div class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">
                {{ t('Result.陣形補正') }} × {{ f.formationCorrection }}
              </span>
              <span class="text-[13px] text-text-primary">{{ formatNum(f.beforeAvoid) }}</span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              <template v-if="!f.isEnemy">
                ⌊ {{ f.sumAntiAirBonus }} × {{ t('Result.陣形補正') }}({{ formatNum(f.formationCorrection) }}) ⌋
                <span class="text-text-muted">[={{ f.beforeDivisor }}]</span>
                ÷ {{ formatNum(f.browserDivisor) }}
                = <span class="text-text-primary">{{ formatNum(f.beforeAvoid) }}</span>
              </template>
              <template v-else>
                ⌊ {{ f.sumAntiAirBonus }} × {{ t('Result.陣形補正') }}({{ formatNum(f.formationCorrection) }}) ⌋
                = <span class="text-text-primary">{{ formatNum(f.beforeAvoid) }}</span>
              </template>
            </div>
          </div>

          <!-- 3. Anti-air shooting avoid correction (only when applied) -->
          <div v-if="f.hasAvoid" class="flex flex-col gap-1 px-3 py-2">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-text-secondary">{{ t('Fleet.対空射撃回避') }}</span>
              <span class="text-[13px] text-text-primary">{{ f.result.toFixed(2) }}</span>
            </div>
            <div class="text-[13px] leading-relaxed text-text-secondary">
              ⌊ {{ formatNum(f.beforeAvoid) }} × {{ t('Fleet.艦隊防空補正') }}({{ formatNum(f.avoid2) }}) ⌋
              = <span class="text-text-primary">{{ f.result.toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Per-ship contribution table -->
      <div class="flex flex-col gap-1.5">
        <span class="text-[13px] text-text-primary">{{ t('Result.艦別内訳') }}</span>

        <div class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
          <table class="w-full border-collapse text-right text-xs font-normal tabular-nums">
            <thead class="bg-subtle text-[11px] text-text-secondary">
              <tr class="border-b border-border-strong">
                <th class="whitespace-nowrap px-2 py-1.5 text-left font-normal">{{ t('Fleet.艦娘') }}</th>
                <th class="whitespace-nowrap px-2 py-1.5 font-normal">{{ t('Common.艦隊防空') }}</th>
                <th v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 font-normal">
                  {{ t('Fleet.装備ボーナス') }}
                </th>
                <th v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 font-normal">
                  {{ t('Common.合計') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="ship in props.breakdown.ships"
                :key="ship.shipIndex"
                class="border-b border-border-subtle/60"
              >
                <td class="max-w-[14rem] px-2 py-1.5 text-left">
                  <div class="flex items-center gap-1.5">
                    <span v-if="ship.isEnemy" class="shrink-0 text-[11px] text-accent">id {{ ship.id }}</span>
                    <span class="truncate text-text-primary">{{ props.getShipName(ship.data) }}</span>
                  </div>
                </td>
                <td class="whitespace-nowrap px-2 py-1.5 text-text-primary">{{ ship.antiAirBonus }}</td>
                <td v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 text-text-secondary">
                  {{ ship.itemBonusAntiAir }}
                </td>
                <td v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 text-text-primary">
                  {{ ship.total }}
                </td>
              </tr>
            </tbody>
            <tfoot class="border-t border-border-strong bg-elevated/70 font-normal text-text-primary">
              <tr>
                <td class="whitespace-nowrap px-2 py-1.5 text-left text-xs text-text-secondary">
                  {{ t('Common.合計') }}
                </td>
                <td v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 text-text-secondary">
                  {{ props.breakdown.ships.reduce((acc, s) => acc + s.antiAirBonus, 0) }}
                </td>
                <td v-if="hasItemBonus" class="whitespace-nowrap px-2 py-1.5 text-text-secondary">
                  {{ props.breakdown.ships.reduce((acc, s) => acc + s.itemBonusAntiAir, 0) }}
                </td>
                <td class="whitespace-nowrap px-2 py-1.5">{{ f.sumAntiAirBonus }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
