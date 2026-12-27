<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import ContactRatePanel from '@/components/airbase/ContactRatePanel.vue';
import AntiAirCalculatorPanel from '@/components/result/AntiAirCalculatorPanel.vue';
import { UiDialog, UiTabs, UiTabsContent, UiTabsList, UiTabsTrigger } from '@/components/ui';
import EnemyDetailCard from './EnemyDetailCard.vue';

interface Props {
  open: boolean;
  fleet: EnemyFleet | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();
const activeTab = ref('fleet');

watch(
  () => props.open,
  (open) => {
    if (open) activeTab.value = 'fleet';
  },
);

const borderItems = [
  { labelKey: 'Common.確保', colorClass: 'border-air-as-plus/40 bg-air-as-plus/10 text-air-as-plus' },
  { labelKey: 'Common.優勢', colorClass: 'border-air-as/40 bg-air-as/10 text-air-as' },
  { labelKey: 'Common.拮抗', colorClass: 'border-air-ap/40 bg-air-ap/10 text-air-ap' },
  { labelKey: 'Common.劣勢', colorClass: 'border-air-ad/40 bg-air-ad/10 text-air-ad' },
];
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦隊詳細')"
    class="flex h-[84vh] w-[min(96vw,64rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-2.5"
    @update:open="(val) => emit('update:open', val)"
  >
    <UiTabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col">
      <UiTabsList class="mb-2 flex shrink-0 flex-wrap gap-0.5 overflow-x-auto">
        <UiTabsTrigger value="fleet">{{ t('Fleet.艦隊情報') }}</UiTabsTrigger>
        <UiTabsTrigger value="stage2">{{ t('Fleet.対空砲火') }}</UiTabsTrigger>
        <UiTabsTrigger value="contact">{{ t('Fleet.触接') }}</UiTabsTrigger>
      </UiTabsList>

      <div v-if="props.fleet" class="min-h-0 flex-1 overflow-y-auto pr-0.5">
        <UiTabsContent value="fleet" class="flex flex-col gap-3">
          <!-- Air power borders -->
          <div class="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-subtle/40 px-3 py-2 text-xs tabular-nums">
            <div class="flex flex-wrap items-center gap-2">
              <span class="w-20 shrink-0 text-text-secondary">{{ t('Common.制空') }}</span>
              <strong class="w-10 shrink-0 text-right text-text-primary">{{ props.fleet.fullAirPower }}</strong>
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="(item, k) in borderItems"
                  :key="`main-${k}`"
                  class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]"
                  :class="item.colorClass"
                >
                  <span>{{ t(item.labelKey) }}</span>
                  <strong class="font-semibold">{{ props.fleet.fullBorders[k] }}</strong>
                </span>
              </div>
            </div>
            <div
              v-if="props.fleet.fullAirPower !== props.fleet.fullAirbaseAirPower"
              class="flex flex-wrap items-center gap-2"
            >
              <span class="w-20 shrink-0 text-text-secondary">{{ t('Common.基地制空') }}</span>
              <strong class="w-10 shrink-0 text-right text-text-primary">{{ props.fleet.fullAirbaseAirPower }}</strong>
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="(item, k) in borderItems"
                  :key="`ab-${k}`"
                  class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]"
                  :class="item.colorClass"
                >
                  <span>{{ t(item.labelKey) }}</span>
                  <strong class="font-semibold">{{ props.fleet.fullAirbaseBorders[k] }}</strong>
                </span>
              </div>
            </div>
          </div>

          <!-- Main Fleet -->
          <div class="flex flex-col gap-2">
            <div v-if="props.fleet.isUnion" class="flex flex-wrap items-center gap-3 px-1 text-xs tabular-nums">
              <span class="font-semibold text-accent">{{ t('Fleet.第x艦隊', { number: 1 }) }}</span>
              <span class="text-text-secondary">{{ t('Common.制空値') }} <strong class="text-text-primary">{{ props.fleet.mainAirPower }}</strong></span>
              <span class="text-text-secondary">{{ t('Common.基地制空') }} <strong class="text-text-primary">{{ props.fleet.mainAirbaseAirPower }}</strong></span>
            </div>
            <div class="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
              <EnemyDetailCard
                v-for="(enemy, i) in props.fleet.mainEnemies"
                :key="`main-${i}`"
                :enemy="enemy"
                readonly
              />
            </div>
          </div>

          <!-- Escort Fleet -->
          <template v-if="props.fleet.isUnion">
            <div class="h-px bg-border-subtle"></div>
            <div class="flex flex-col gap-2">
              <div class="flex flex-wrap items-center gap-3 px-1 text-xs tabular-nums">
                <span class="font-semibold text-status-success">{{ t('Fleet.第x艦隊', { number: 2 }) }}</span>
                <span class="text-text-secondary">{{ t('Common.制空値') }} <strong class="text-text-primary">{{ props.fleet.escortAirPower }}</strong></span>
                <span class="text-text-secondary">{{ t('Common.基地制空') }} <strong class="text-text-primary">{{ props.fleet.escortAirbaseAirPower }}</strong></span>
              </div>
              <div class="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                <EnemyDetailCard
                  v-for="(enemy, i) in props.fleet.escortEnemies"
                  :key="`escort-${i}`"
                  :enemy="enemy"
                  readonly
                />
              </div>
            </div>
          </template>
        </UiTabsContent>

        <UiTabsContent value="stage2">
          <AntiAirCalculatorPanel :fleet="props.fleet" />
        </UiTabsContent>
        <UiTabsContent value="contact">
          <ContactRatePanel
            :rates="props.fleet.getContactRates()"
            :union-rates="props.fleet.getContactRates(true)"
          />
        </UiTabsContent>
      </div>
    </UiTabs>
  </UiDialog>
</template>
