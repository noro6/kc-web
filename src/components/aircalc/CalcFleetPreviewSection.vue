<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAnchor from '~icons/mdi/anchor';
import IconMinus from '~icons/mdi/minus';
import Const, { FLEET_TYPE } from '@/classes/const';
import FleetInfo from '@/classes/fleet/fleetInfo';
import type Ship from '@/classes/fleet/ship';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiBadge, UiButton, UiCard, UiTooltip } from '@/components/ui';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const settingStore = useSettingStore();
const ui = useUiStore();

// 計算結果は同じインスタンスへ書き戻される。computed では参照が同じだと通知が止まるため getter を使う
const fleetInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.fleetInfo;
});

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const bannerStyle = computed(() => settingStore.setting.shipBannerStyle);
const fallbackBannerIds = ref<Set<number>>(new Set());

watch(bannerStyle, () => {
  fallbackBannerIds.value = new Set();
});

const activeFleetIndex = computed(() => fleetInfo.value.mainFleetIndex);
const isUnionDisplay = computed(() => fleetInfo.value.isUnion && activeFleetIndex.value <= 1);

const activeFleet = computed(() => fleetInfo.value.fleets[activeFleetIndex.value]);
const displayShips = computed(() => {
  const ships = activeFleet.value?.ships ?? [];
  return ships.filter((s) => !s.isEmpty);
});

const fleetTabs = computed(() =>
  fleetInfo.value.fleets.map((fleet, idx) => ({
    idx,
    label: fleetInfo.value.fleetNames[idx] || t('Fleet.第x艦隊', { number: idx + 1 }),
    airPower: fleet.fullAirPower,
    count: fleet.ships.filter((s) => !s.isEmpty).length,
  })),
);

function selectFleetTab(index: number): void {
  if (index === fleetInfo.value.mainFleetIndex) return;
  const nextInfo = new FleetInfo({ info: fleetInfo.value, mainFleetIndex: index });
  void airCalcStore.updateFleet(nextInfo);
}

function toggleUnion(): void {
  const nextIsUnion = !fleetInfo.value.isUnion;
  const nextInfo = new FleetInfo({
    info: fleetInfo.value,
    isUnion: nextIsUnion,
    fleetType: nextIsUnion ? FLEET_TYPE.CTF : FLEET_TYPE.SINGLE,
  });
  void airCalcStore.updateFleet(nextInfo);
}

function getShipName(ship: Ship): string {
  if (!ship.data.id) return '';
  return needTrans.value ? t(ship.data.name) : ship.data.name;
}

const RANGE_TEXT = ['', '短', '中', '長', '超長', '超長+', '極', '極+', '極長', '極長+'];

function getRangeText(ship: Ship): string {
  const key = RANGE_TEXT[ship.displayStatus.range];
  return key ? t(`Common.${key}`) : '－';
}

function getSpeedText(ship: Ship): string {
  if (ship.speed >= 20) return t('Fleet.最速');
  if (ship.speed >= 15) return t('Fleet.高速+');
  if (ship.speed >= 10) return t('Fleet.高速');
  return t('Fleet.低速');
}

function useRemodel(shipId: number): boolean {
  return bannerStyle.value === 'remodel' && !fallbackBannerIds.value.has(shipId);
}

function onRemodelError(shipId: number): void {
  const next = new Set(fallbackBannerIds.value);
  next.add(shipId);
  fallbackBannerIds.value = next;
}

function handleSlotSelect(): void {
  ui.notify(t('UI.艦娘・装備編集UIはStep2-3で接続予定です。'), 'info');
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex min-w-0 flex-wrap items-center gap-1.5">
        <IconAnchor class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Fleet.自艦隊') }}</h3>
        <div class="flex flex-wrap items-center gap-0.5 rounded border border-border-subtle bg-subtle p-0.5">
          <button
            v-for="tab in fleetTabs"
            :key="tab.idx"
            type="button"
            class="inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[10px] font-medium transition-colors"
            :class="tab.idx === activeFleetIndex
              ? 'bg-surface text-text-primary shadow-xs'
              : 'text-text-secondary hover:text-text-primary'"
            @click="selectFleetTab(tab.idx)"
          >
            <span class="max-w-20 truncate">{{ tab.label }}</span>
            <span v-if="tab.airPower > 0" class="text-[9px] text-text-muted tabular-nums">{{ tab.airPower }}</span>
          </button>
        </div>
      </div>
    </template>

    <template #actions>
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          class="inline-flex h-6 cursor-pointer items-center rounded border px-2 text-[10px] font-medium transition-colors"
          :class="fleetInfo.isUnion
            ? 'border-accent bg-accent-soft text-text-primary'
            : 'border-border-subtle bg-elevated text-text-muted hover:text-text-primary'"
          @click="toggleUnion"
        >
          {{ t('Fleet.連合艦隊') }}
        </button>

        <UiBadge variant="neutral" size="xs" class="tabular-nums">
          {{ t('Common.制空') }} {{ isUnionDisplay ? (fleetInfo.unionFleet?.fullAirPower ?? 0) : (activeFleet?.fullAirPower ?? 0) }}
        </UiBadge>

        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <!-- Fleet stats strip -->
    <div v-if="activeFleet" class="mb-2 flex flex-wrap items-center gap-2.5 text-[10px] text-text-muted tabular-nums">
      <span>{{ t('Common.速力') }} <strong class="text-text-primary">{{ activeFleet.fleetSpeed || '-' }}</strong></span>
      <span>{{ t('Common.TP') }} <strong class="text-text-primary">{{ activeFleet.tp }}</strong></span>
      <span>{{ t('Common.艦隊防空') }} <strong class="text-text-primary">{{ Math.floor(activeFleet.fleetAntiAir) }}</strong></span>
      <span v-if="isUnionDisplay" class="text-accent">
        ({{ t('UI.第1+第2連合計算中') }})
      </span>
    </div>

    <div v-if="displayShips.length === 0" class="flex h-28 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted">
      {{ t('UI.この艦隊に艦娘が配備されていません。') }}
    </div>

    <div v-else class="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="(ship, idx) in displayShips"
        :key="`${ship.data.id}-${idx}`"
        class="group flex flex-col overflow-hidden rounded-md border border-border-subtle bg-elevated/55 transition-colors hover:border-border-strong"
      >
        <UiTooltip
          :disabled="settingStore.setting.disabledShipTooltip"
          :delay-duration="settingStore.setting.popUpCount"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <!-- Remodel style header -->
          <div
            v-if="useRemodel(ship.data.id)"
            class="relative flex h-[52px] items-center overflow-hidden border-b border-border-subtle bg-surface"
            :style="{
              background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 12%, var(--bg-surface)) 0%, var(--bg-surface) 58%)',
            }"
          >
            <img
              :src="assetUrl(`img/ship/remodel/${ship.data.id}.png`)"
              :alt="getShipName(ship)"
              class="pointer-events-none absolute inset-y-0 left-0 h-full w-auto max-w-none select-none object-contain object-left"
              @error="onRemodelError(ship.data.id)"
            />
            <div
              class="pointer-events-none absolute inset-0"
              :style="{
                background: 'linear-gradient(to right, transparent 0%, transparent 78px, color-mix(in oklch, var(--bg-surface) 88%, transparent) 114px, var(--bg-surface) 160px)',
              }"
            ></div>
            <div class="relative z-10 flex min-w-0 flex-1 flex-col gap-0.5 pl-[110px] pr-2">
              <div class="flex min-w-0 items-center gap-1.5">
                <span class="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-text-primary">
                  {{ getShipName(ship) }}
                </span>
                <UiBadge v-if="ship.fullAirPower > 0" variant="as" size="xs" class="shrink-0 tabular-nums">
                  {{ ship.fullAirPower }}
                </UiBadge>
              </div>
              <div class="flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[10px] text-text-secondary tabular-nums">
                <span>Lv.{{ ship.level }}</span>
                <span>{{ t('Common.運') }}{{ ship.luck }}</span>
                <span>{{ getSpeedText(ship) }}</span>
                <span>{{ getRangeText(ship) }}</span>
                <span v-if="ship.allPlaneDeathRate > 0" class="text-status-warning">
                  {{ ship.allPlaneDeathRate }}%
                </span>
              </div>
            </div>
          </div>

          <!-- Legacy banner style header -->
          <div v-else class="flex items-center gap-2 border-b border-border-subtle bg-surface px-2 py-1.5">
            <img
              :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
              :alt="getShipName(ship)"
              class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
              <div class="flex min-w-0 items-center gap-1.5">
                <span class="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-text-primary">
                  {{ getShipName(ship) }}
                </span>
                <UiBadge v-if="ship.fullAirPower > 0" variant="as" size="xs" class="shrink-0 tabular-nums">
                  {{ ship.fullAirPower }}
                </UiBadge>
              </div>
              <div class="flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[10px] text-text-secondary tabular-nums">
                <span>Lv.{{ ship.level }}</span>
                <span>{{ t('Common.運') }}{{ ship.luck }}</span>
                <span>{{ getRangeText(ship) }}</span>
              </div>
            </div>
          </div>

          <template #content>
            <ShipTooltip :ship="ship" />
          </template>
        </UiTooltip>

        <!-- Real equipment slot rows -->
        <div class="flex flex-col px-1 py-1">
          <ItemSlotRow
            v-for="(item, slotIdx) in ship.items"
            :key="`${slotIdx}-${item.deathRate}`"
            :item="item"
            :index="slotIdx"
            :max-slot="ship.data.slots[slotIdx] ?? 0"
            :init-slot="ship.data.slots[slotIdx] ?? 0"
            readonly
            @select="handleSlotSelect"
          />
          <ItemSlotRow
            v-if="ship.releaseExpand || ship.exItem.data.id > 0"
            :item="ship.exItem"
            :index="Const.EXPAND_SLOT_INDEX"
            is-expand-slot
            :is-released="ship.releaseExpand"
            readonly
            @select="handleSlotSelect"
          />
        </div>
      </article>
    </div>
  </UiCard>
</template>
