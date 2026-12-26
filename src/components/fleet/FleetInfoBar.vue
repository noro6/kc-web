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
}

const props = withDefaults(defineProps<Props>(), {
  isUnion: false,
  unionFleet: undefined,
  admiralLv: 120,
  capturing: false,
});

const emit = defineEmits<{
  'open-detail': [fleet: Fleet];
}>();

const { t } = useI18n();
const showMobileStats = ref(false);

const actualFleet = computed(() => (
  props.isUnion && props.index <= 1 && props.unionFleet ? props.unionFleet : props.fleet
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
</script>

<template>
  <div class="flex min-w-0 flex-1 flex-col gap-1">
    <!-- Desktop info summary -->
    <div class="flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums" :class="props.capturing ? 'flex' : 'hidden sm:flex'">
      <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <span><span class="text-text-muted">{{ t('Common.制空') }}</span> <strong class="text-text-primary">{{ props.fleet.fullAirPower }}</strong></span>
        <span><span class="text-text-muted">{{ t('Fleet.触接') }}</span> <strong class="text-text-primary">{{ contactRate }}%</strong></span>
        <span class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/type/icon50.png')" alt="" class="h-4 w-4 object-contain" />
          <strong class="text-text-primary">{{ nightContactRate }}%</strong>
        </span>
        <span v-if="actualFleet.fleetSpeed">
          <span class="text-text-muted">{{ t('Common.速力') }}</span>
          <strong class="ml-0.5 text-text-primary">{{ t(`Fleet.${actualFleet.fleetSpeed}`) }}{{ t('Fleet.艦隊') }}</strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span v-for="(scout, i) in fleetScouts" :key="i" class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-3.5 w-3.5 object-contain" />
          <span class="text-[9px] text-text-muted">{{ i + 1 }}</span>
          <strong class="text-text-primary">{{ scout }}</strong>
        </span>
        <span v-for="(rate, i) in fleetSmoke" :key="`sm-${i}`" class="inline-flex items-center gap-0.5">
          <img :src="assetUrl(`img/type/smoke${i + 1}.png`)" alt="" class="h-4 w-5 object-contain" />
          <strong class="text-text-primary">{{ rate.toFixed(0) }}%</strong>
        </span>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5">
        <span class="inline-flex items-center gap-1">
          <img :src="assetUrl('img/type/icon25.png')" alt="" class="h-4 w-4 object-contain" />
          <span class="text-[9px] text-text-muted">TP</span>
          <strong class="text-text-primary">{{ actualFleet.tp }}</strong><span class="text-[9px] text-text-muted">S</span>
          <span class="text-text-muted">/</span>
          <strong class="text-text-primary">{{ tpA }}</strong><span class="text-[9px] text-text-muted">A</span>
        </span>
        <span class="inline-flex items-center gap-1">
          <img :src="assetUrl('img/type/icon52.png')" alt="" class="h-4 w-4 object-contain" />
          <span class="text-[9px] text-text-muted">TP</span>
          <strong class="text-text-primary">{{ actualFleet.tp2 }}</strong><span class="text-[9px] text-text-muted">S</span>
          <span class="text-text-muted">/</span>
          <strong class="text-text-primary">{{ tp2A }}</strong><span class="text-[9px] text-text-muted">A</span>
        </span>
      </div>

      <UiButton variant="ghost" size="sm" class="kc-capture-hide ml-auto h-6 px-2 text-[11px] text-accent" @click="emit('open-detail', actualFleet)">
        <IconInformationOutline class="h-3.5 w-3.5" />
        <span>{{ t('Fleet.艦隊詳細') }}</span>
      </UiButton>
    </div>

    <!-- Mobile info bar -->
    <div v-if="!props.capturing" class="flex flex-col gap-1.5 sm:hidden">
      <div class="grid grid-cols-2 gap-1.5">
        <UiButton variant="secondary" size="sm" @click="showMobileStats = !showMobileStats">
          <IconTooltipOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊情報') }}</span>
        </UiButton>
        <UiButton variant="secondary" size="sm" class="text-accent" @click="emit('open-detail', actualFleet)">
          <IconInformationOutline class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.艦隊詳細') }}</span>
        </UiButton>
      </div>
      <div v-if="showMobileStats" class="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded border border-border-subtle bg-subtle/60 p-2 text-[11px] tabular-nums">
        <span><span class="text-text-muted">{{ t('Common.制空') }}</span> {{ props.fleet.fullAirPower }}</span>
        <span><span class="text-text-muted">{{ t('Fleet.触接') }}</span> {{ contactRate }}%</span>
        <span class="inline-flex items-center gap-0.5"><img :src="assetUrl('img/type/icon50.png')" alt="" class="h-4 w-4" />{{ nightContactRate }}%</span>
        <span v-if="actualFleet.fleetSpeed">{{ t(`Fleet.${actualFleet.fleetSpeed}`) }}{{ t('Fleet.艦隊') }}</span>
        <span>TP {{ actualFleet.tp }}S / {{ tpA }}A</span>
        <span v-for="(scout, i) in fleetScouts" :key="`ms-${i}`" class="inline-flex items-center gap-0.5">
          <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-3.5 w-3.5" />{{ i + 1 }}: {{ scout }}
        </span>
        <span v-for="(rate, i) in fleetSmoke" :key="`msm-${i}`" class="inline-flex items-center gap-0.5">
          <img :src="assetUrl(`img/type/smoke${i + 1}.png`)" alt="" class="h-4 w-5" />{{ rate.toFixed(0) }}%
        </span>
      </div>
    </div>
  </div>
</template>
