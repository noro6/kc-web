<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconTooltipOutline from '~icons/mdi/tooltip-outline';
import Fleet from '@/classes/fleet/fleet';
import { assetUrl } from '@/lib/utils';
import { UiButton } from '@/components/ui';

interface Props {
  fleet: Fleet;
  index: number;
  isUnion?: boolean;
  unionFleet?: Fleet;
  admiralLv?: number;
  /** 撮影中は画面幅によらず情報欄を表示する */
  capturing?: boolean;
  /** 連合12隻の統合サマリー表示時に合計制空値を表示する */
  combinedSummary?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isUnion: false,
  unionFleet: undefined,
  admiralLv: 120,
  capturing: false,
  combinedSummary: false,
});

const emit = defineEmits<{
  'open-detail': [fleet: Fleet];
}>();

const { t } = useI18n();
const showMobileStats = ref(false);

const actualFleet = computed(() => (
  props.isUnion && props.index <= 1 && props.unionFleet ? props.unionFleet : props.fleet
));

const displayAirPower = computed(() => (
  props.combinedSummary && props.unionFleet ? props.unionFleet.fullAirPower : props.fleet.fullAirPower
));

const contactRate = computed(() => (
  props.isUnion && props.index <= 1 && props.unionFleet
    ? props.unionFleet.getContactRates(true)[0].sumRate.toFixed(1)
    : props.fleet.getContactRates()[0].sumRate.toFixed(1)
));

const nightContactRate = computed(() => (100 * actualFleet.value.nightContactRate).toFixed(1));

const fleetScouts = computed(() => (
  props.isUnion && props.index <= 1 && props.unionFleet
    ? props.unionFleet.getUnionScoutScore(props.admiralLv).map((v) => Math.floor(100 * v) / 100)
    : Fleet.getScoutScore(props.fleet.ships, props.admiralLv).map((v) => Math.floor(100 * v) / 100)
));

const fleetSmoke = computed(() => Fleet.getSmokeTriggerRate2(actualFleet.value.ships));
const tpA = computed(() => Math.floor(actualFleet.value.tp * 0.7));
const tp2A = computed(() => Math.floor(actualFleet.value.tp2 * 0.7));

const speedBadgeClass = computed(() => {
  const speed = actualFleet.value.fleetSpeed;
  if (speed === '低速') {
    return 'border-status-warning/40 bg-status-warning-soft/50 text-status-warning';
  }
  if (speed === '高速+' || speed === '最速') {
    return 'border-status-info/40 bg-status-info-soft/50 text-status-info';
  }
  return 'border-border-subtle bg-surface text-text-secondary';
});
</script>

<template>
  <div class="@container/fleet-info flex min-w-0 flex-col gap-1">
    <!-- Desktop / Capture 4-block KPI strip -->
    <div
      class="overflow-hidden rounded-lg border border-border-subtle bg-elevated/55"
      :class="props.capturing ? 'flex flex-row' : 'hidden flex-col sm:flex @[640px]/fleet-info:flex-row'"
    >
      <div
        class="grid min-w-0 flex-1 gap-px bg-border-subtle/60"
        :class="props.capturing
          ? 'grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1.05fr)]'
          : 'grid-cols-2 @[660px]/fleet-info:grid-cols-[minmax(0,1.25fr)_minmax(0,1.25fr)_minmax(0,0.9fr)_minmax(0,1.05fr)]'"
      >
        <!-- Block 1: Air power / Speed / Contact -->
        <div class="flex min-w-0 flex-col justify-center gap-1 bg-surface/85 px-2.5 py-1.5 tabular-nums">
          <div class="flex items-center justify-between gap-1.5">
            <span class="inline-flex min-w-0 items-baseline gap-1">
              <span class="shrink-0 text-[10px] text-text-muted">{{ t('Common.制空') }}</span>
              <strong
                class="truncate text-sm font-bold leading-none"
                :class="displayAirPower > 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ displayAirPower }}
              </strong>
            </span>
            <span
              v-if="actualFleet.fleetSpeed"
              class="shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none"
              :class="speedBadgeClass"
            >
              {{ t(`Fleet.${actualFleet.fleetSpeed}`) }}{{ t('Fleet.艦隊') }}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] leading-tight">
            <span class="inline-flex items-baseline gap-1">
              <span class="text-[10px] text-text-muted">{{ t('Fleet.触接') }}</span>
              <strong
                class="font-semibold"
                :class="Number(contactRate) > 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ contactRate }}%
              </strong>
            </span>
            <span class="inline-flex items-center gap-0.5" :title="t('Fleet.夜偵')">
              <img
                :src="assetUrl('img/type/icon50.png')"
                alt=""
                class="h-[18px] w-[18px] shrink-0 object-contain"
                :class="Number(nightContactRate) === 0 ? 'opacity-45' : ''"
              />
              <strong
                class="font-semibold"
                :class="Number(nightContactRate) > 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ nightContactRate }}%
              </strong>
            </span>
          </div>
        </div>

        <!-- Block 2: LoS (Cn 1-4) -->
        <div
          class="flex min-w-0 items-center gap-2 bg-surface/85 px-2.5 py-1.5 tabular-nums"
          :title="t('Common.索敵')"
        >
          <img
            :src="assetUrl('img/type/icon11.png')"
            alt=""
            class="h-5 w-5 shrink-0 object-contain"
          />
          <div class="grid min-w-0 flex-1 grid-cols-2 gap-x-2 gap-y-1">
            <div v-for="(scout, i) in fleetScouts" :key="i" class="flex min-w-0 items-center gap-1 leading-tight">
              <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs bg-subtle text-[9px] font-semibold leading-none text-text-muted">
                {{ i + 1 }}
              </span>
              <strong
                class="truncate text-[11px] font-semibold"
                :class="scout !== 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ scout }}
              </strong>
            </div>
          </div>
        </div>

        <!-- Block 3: Smoke (1-3 layers) -->
        <div
          class="flex min-w-0 flex-col justify-center bg-surface/85 px-2.5 py-1.5 tabular-nums"
          :title="t('UI.煙幕')"
        >
          <div class="grid grid-cols-3 gap-1">
            <div v-for="(rate, i) in fleetSmoke" :key="`sm-${i}`" class="flex min-w-0 flex-col items-center gap-0.5 leading-tight">
              <img
                :src="assetUrl(`img/type/smoke${i + 1}.png`)"
                alt=""
                class="h-5 w-6 object-contain"
                :class="rate <= 0 ? 'opacity-40' : ''"
              />
              <strong
                class="text-[11px] font-semibold"
                :class="rate > 0 ? 'text-text-primary' : 'text-text-muted/55'"
              >
                {{ rate.toFixed(0) }}%
              </strong>
            </div>
          </div>
        </div>

        <!-- Block 4: Transport TP (Normal & Tank) -->
        <div class="flex min-w-0 flex-col justify-center gap-1 bg-surface/85 px-2.5 py-1.5 tabular-nums">
          <div class="flex min-w-0 items-center gap-1 text-[11px] leading-tight">
            <img
              :src="assetUrl('img/type/icon25.png')"
              alt=""
              class="h-[18px] w-[18px] shrink-0 object-contain"
              :class="actualFleet.tp <= 0 ? 'opacity-45' : ''"
            />
            <span class="shrink-0 text-[9px] text-text-muted">TP</span>
            <span class="truncate">
              <strong :class="actualFleet.tp > 0 ? 'font-semibold text-text-primary' : 'font-semibold text-text-muted/55'">{{ actualFleet.tp }}</strong><span class="text-[9px] text-text-muted">S</span>
              <span class="mx-0.5 text-text-muted/70">/</span>
              <strong :class="tpA > 0 ? 'font-semibold text-text-primary' : 'font-semibold text-text-muted/55'">{{ tpA }}</strong><span class="text-[9px] text-text-muted">A</span>
            </span>
          </div>
          <div class="flex min-w-0 items-center gap-1 text-[11px] leading-tight">
            <img
              :src="assetUrl('img/type/icon52.png')"
              alt=""
              class="h-[18px] w-[18px] shrink-0 object-contain"
              :class="actualFleet.tp2 <= 0 ? 'opacity-45' : ''"
            />
            <span class="shrink-0 text-[9px] text-text-muted">TP</span>
            <span class="truncate">
              <strong :class="actualFleet.tp2 > 0 ? 'font-semibold text-text-primary' : 'font-semibold text-text-muted/55'">{{ actualFleet.tp2 }}</strong><span class="text-[9px] text-text-muted">S</span>
              <span class="mx-0.5 text-text-muted/70">/</span>
              <strong :class="tp2A > 0 ? 'font-semibold text-text-primary' : 'font-semibold text-text-muted/55'">{{ tp2A }}</strong><span class="text-[9px] text-text-muted">A</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Detail button pane -->
      <div
        v-if="!props.capturing"
        class="kc-capture-hide flex shrink-0 items-center justify-end border-t border-border-subtle/60 bg-subtle/25 px-2 py-1.5 @[640px]/fleet-info:justify-center @[640px]/fleet-info:border-l @[640px]/fleet-info:border-t-0"
      >
        <UiButton
          variant="secondary"
          size="xs"
          class="h-7 gap-1 border-accent/35 bg-accent-soft/25 px-2.5 text-[11px] text-accent hover:border-accent/60 hover:bg-accent-soft/50"
          @click="emit('open-detail', actualFleet)"
        >
          <IconInformationOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊詳細') }}</span>
        </UiButton>
      </div>
    </div>

    <!-- Mobile info bar -->
    <div v-if="!props.capturing" class="flex flex-col gap-1.5 sm:hidden">
      <div class="grid grid-cols-2 gap-1.5">
        <UiButton variant="secondary" size="sm" @click="showMobileStats = !showMobileStats">
          <IconTooltipOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊情報') }}</span>
        </UiButton>
        <UiButton variant="secondary" size="sm" class="border-accent/35 bg-accent-soft/25 text-accent" @click="emit('open-detail', actualFleet)">
          <IconInformationOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊詳細') }}</span>
        </UiButton>
      </div>
      <div
        v-if="showMobileStats"
        class="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border-subtle bg-border-subtle/60 text-[11px] tabular-nums"
      >
        <div class="flex flex-col gap-0.5 bg-surface/90 p-2">
          <div class="flex items-center justify-between gap-1">
            <span><span class="text-[10px] text-text-muted">{{ t('Common.制空') }}</span> <strong :class="displayAirPower > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ displayAirPower }}</strong></span>
            <span v-if="actualFleet.fleetSpeed" class="rounded border px-1 py-px text-[9px] font-medium leading-none" :class="speedBadgeClass">
              {{ t(`Fleet.${actualFleet.fleetSpeed}`) }}{{ t('Fleet.艦隊') }}
            </span>
          </div>
          <div class="flex items-center gap-2">
            <span><span class="text-[10px] text-text-muted">{{ t('Fleet.触接') }}</span> <strong :class="Number(contactRate) > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ contactRate }}%</strong></span>
            <span class="inline-flex items-center gap-0.5" :title="t('Fleet.夜偵')">
              <img :src="assetUrl('img/type/icon50.png')" alt="" class="h-[18px] w-[18px] object-contain" :class="Number(nightContactRate) === 0 ? 'opacity-45' : ''" />
              <strong :class="Number(nightContactRate) > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ nightContactRate }}%</strong>
            </span>
          </div>
        </div>

        <div class="flex flex-col justify-center gap-1 bg-surface/90 p-2">
          <div class="flex items-center gap-1">
            <img :src="assetUrl('img/type/icon25.png')" alt="" class="h-[18px] w-[18px] object-contain" :class="actualFleet.tp <= 0 ? 'opacity-45' : ''" />
            <span class="text-[9px] text-text-muted">TP</span>
            <strong :class="actualFleet.tp > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ actualFleet.tp }}</strong><span class="text-[9px] text-text-muted">S</span>
            <span class="text-text-muted/70">/</span>
            <strong :class="tpA > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ tpA }}</strong><span class="text-[9px] text-text-muted">A</span>
          </div>
          <div class="flex items-center gap-1">
            <img :src="assetUrl('img/type/icon52.png')" alt="" class="h-[18px] w-[18px] object-contain" :class="actualFleet.tp2 <= 0 ? 'opacity-45' : ''" />
            <span class="text-[9px] text-text-muted">TP</span>
            <strong :class="actualFleet.tp2 > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ actualFleet.tp2 }}</strong><span class="text-[9px] text-text-muted">S</span>
            <span class="text-text-muted/70">/</span>
            <strong :class="tp2A > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ tp2A }}</strong><span class="text-[9px] text-text-muted">A</span>
          </div>
        </div>

        <div class="flex items-center gap-1.5 bg-surface/90 p-2" :title="t('Common.索敵')">
          <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-[18px] w-[18px] shrink-0 object-contain" />
          <div class="grid min-w-0 flex-1 grid-cols-2 gap-x-2 gap-y-1">
            <div v-for="(scout, i) in fleetScouts" :key="`ms-${i}`" class="flex min-w-0 items-center gap-1 leading-tight">
              <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs bg-subtle text-[9px] font-semibold leading-none text-text-muted">
                {{ i + 1 }}
              </span>
              <strong class="truncate" :class="scout !== 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ scout }}</strong>
            </div>
          </div>
        </div>

        <div class="flex flex-col justify-center bg-surface/90 p-2" :title="t('UI.煙幕')">
          <div class="grid grid-cols-3 gap-1">
            <div v-for="(rate, i) in fleetSmoke" :key="`msm-${i}`" class="flex flex-col items-center gap-0.5 leading-tight">
              <img :src="assetUrl(`img/type/smoke${i + 1}.png`)" alt="" class="h-4.5 w-5.5 object-contain" :class="rate <= 0 ? 'opacity-40' : ''" />
              <strong :class="rate > 0 ? 'text-text-primary' : 'text-text-muted/55'">{{ rate.toFixed(0) }}%</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
