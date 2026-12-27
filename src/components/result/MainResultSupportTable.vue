<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import { buildSupportFleetRows } from '@/composables/mainResultLogic';

interface Props {
  fleetInfo: FleetInfo;
  enemyFleet: EnemyFleet | undefined;
}

const props = defineProps<Props>();

const { t } = useI18n();

const rows = computed(() =>
  buildSupportFleetRows(
    props.fleetInfo,
    props.enemyFleet,
    (key) => t(`Result.${key}`),
    t('Result.支援不可(攻撃機なし)'),
  ),
);
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.支援艦隊') }}</h4>
    <div class="overflow-x-auto rounded-md border border-border-subtle">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
            <th class="px-2 py-1 text-left">{{ t('Result.艦隊') }}</th>
            <th class="px-2 py-1 text-left">{{ t('Result.種別') }}</th>
            <th class="px-2 py-1">{{ t('Common.制空値') }}</th>
            <th class="px-2 py-1">{{ t('Result.対潜支援制空') }}</th>
            <th class="px-2 py-1">
              {{ t('Common.敵制空値') }}( {{ t('Common.確保') }} / {{ t('Common.優勢') }} / {{ t('Common.拮抗') }} / {{ t('Common.劣勢') }} )
            </th>
            <th class="px-2 py-1">{{ t('Common.確保') }}</th>
            <th class="px-2 py-1">{{ t('Common.優勢') }}</th>
            <th class="px-2 py-1">{{ t('Common.拮抗') }}</th>
            <th class="px-2 py-1">{{ t('Common.劣勢') }}</th>
            <th class="px-2 py-1">{{ t('Common.喪失') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, i) in rows"
            :key="i"
            class="border-b border-border-subtle last:border-b-0 hover:bg-subtle/40"
          >
            <td class="px-2 py-1.5 text-left text-text-primary">
              {{ t('Fleet.第x艦隊', { number: row.number }) }}
            </td>
            <td class="px-2 py-1.5 text-left text-text-secondary">{{ row.typeName }}</td>
            <td class="px-2 py-1.5">{{ row.airPower }}</td>
            <td class="px-2 py-1.5">{{ row.aswAirPower }}</td>
            <td class="px-2 py-1.5 text-text-secondary">{{ row.enemyAirPower }}</td>
            <td v-for="(rate, j) in row.rates" :key="j" class="px-2 py-1.5">
              {{ rate ? `${rate} %` : '-' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="flex flex-col gap-0.5 text-[10px] text-text-muted">
      <p>※ {{ t('Result.制空値は航空支援専用の制空値です。熟練度や改修値に影響されません。') }}</p>
      <p>※ {{ t('Result.敵制空値は本隊航空戦終了時点での制空値の平均です。') }}</p>
    </div>
  </div>
</template>
