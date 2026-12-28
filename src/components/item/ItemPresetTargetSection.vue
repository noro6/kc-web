<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCrosshairsGps from '~icons/mdi/crosshairs-gps';
import IconPlus from '~icons/mdi/plus';
import IconStar from '~icons/mdi/star';
import type Airbase from '@/classes/airbase/airbase';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton } from '@/components/ui';

interface QuickSwitchShip {
  fleetIndex: number;
  shipIndex: number;
  ship: Ship;
  active: boolean;
}

interface Props {
  targetShip?: Ship | null;
  targetAirbase?: Airbase | null;
  targetLabel?: string;
  targetHasItems?: boolean;
  fleetShips?: QuickSwitchShip[];
  airbases?: Airbase[];
  selectedAirbaseIndex?: number | null;
  isDefenseMode?: boolean;
  isMobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  targetShip: null,
  targetAirbase: null,
  targetLabel: '',
  targetHasItems: false,
  fleetShips: () => [],
  airbases: () => [],
  selectedAirbaseIndex: null,
  isDefenseMode: false,
  isMobile: false,
});

const emit = defineEmits<{
  'select-ship': [fleetIndex: number, shipIndex: number];
  'select-airbase': [airbaseIndex: number];
  'create-from-target': [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const targetShipName = computed(() => {
  const ship = props.targetShip;
  if (!ship || !ship.data.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(ship.data).map((v) => (v ? String(t(v)) : '')).join('')
    : ship.data.name;
});

const targetShipMainItems = computed(() => {
  if (!props.targetShip) return [];
  return props.targetShip.items.filter((it) => it.data.id > 0);
});

const targetShipHasExItem = computed(() => (
  Boolean(props.targetShip && props.targetShip.exItem.data.id > 0)
));

const targetShipHasAnyIcon = computed(() => (
  targetShipMainItems.value.some((it) => it.data.iconTypeId > 0)
  || Boolean(props.targetShip && props.targetShip.exItem.data.iconTypeId > 0)
));

function shipShortName(ship: { data: ShipMaster }): string {
  if (!ship.data.name) return '-';
  return needTrans.value
    ? ShipMaster.getSuffix(ship.data).map((v) => (v ? String(t(v)) : '')).join('')
    : ship.data.name;
}

function itemName(name: string): string {
  if (!name) return t('Fleet.未装備');
  return needTrans.value ? String(t(name)) : name;
}
</script>

<template>
  <!-- Selected ship zone -->
  <section
    v-if="props.targetShip"
    class="flex shrink-0 flex-col gap-2"
    :class="props.isMobile
      ? 'rounded-lg border border-accent/45 bg-accent-soft/35 p-2.5'
      : 'border-b-2 border-accent/35 bg-accent-soft/40 px-3 py-2.5'"
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold leading-tight text-accent-foreground">
          <IconCrosshairsGps class="h-3 w-3" />
          <span>{{ t('UI.選択中の艦娘') }}</span>
        </span>
        <span v-if="props.targetLabel" class="truncate text-xs font-bold text-text-primary">
          {{ props.targetLabel }}
        </span>
      </div>
    </div>

    <div class="flex flex-col gap-1.5 rounded-md border border-accent/45 bg-surface p-2 shadow-xs">
      <div class="flex items-center gap-2">
        <img
          :src="assetUrl(`img/ship/banner/${props.targetShip.data.id}.png`)"
          :alt="targetShipName"
          draggable="false"
          class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain"
        />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 text-[10px] text-text-muted tabular-nums">
            <span class="font-bold text-accent">Lv {{ props.targetShip.level }}</span>
            <span>{{ props.targetShip.data.slotCount }} {{ t('UI.スロット') }}</span>
          </div>
          <div class="truncate text-xs font-semibold text-text-primary">{{ targetShipName }}</div>
        </div>
      </div>

      <!-- Current equipped icons preview -->
      <div class="flex min-h-[20px] flex-wrap items-center gap-1 rounded border border-border-subtle/75 bg-elevated/50 px-1.5 py-0.5">
        <template v-if="targetShipHasAnyIcon">
          <template v-for="(it, idx) in props.targetShip.items" :key="idx">
            <img
              v-if="it.data.iconTypeId > 0"
              :src="assetUrl(`img/type/icon${it.data.iconTypeId}.png`)"
              :alt="itemName(it.data.name)"
              :title="itemName(it.data.name)"
              draggable="false"
              class="h-3.5 w-3.5 shrink-0 object-contain"
            />
          </template>
          <template v-if="targetShipHasExItem && props.targetShip.exItem.data.iconTypeId > 0">
            <span class="mx-0.5 h-3 w-px bg-border-strong/70"></span>
            <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-accent-soft text-[8.5px] font-bold text-accent">
              {{ t('UI.増') }}
            </span>
            <img
              :src="assetUrl(`img/type/icon${props.targetShip.exItem.data.iconTypeId}.png`)"
              :alt="itemName(props.targetShip.exItem.data.name)"
              :title="itemName(props.targetShip.exItem.data.name)"
              draggable="false"
              class="h-3.5 w-3.5 shrink-0 object-contain"
            />
          </template>
        </template>
        <span v-else class="text-[10px] text-text-muted">{{ t('Fleet.未装備') }}</span>
      </div>

      <!-- Quick switch ships in same fleet -->
      <div v-if="props.fleetShips.length > 1" class="flex flex-wrap gap-1">
        <button
          v-for="item in props.fleetShips"
          :key="item.shipIndex"
          type="button"
          :disabled="item.ship.isEmpty || item.ship.isTray"
          class="inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[10px] transition-colors disabled:cursor-not-allowed disabled:opacity-35"
          :class="item.active
            ? 'bg-accent text-accent-foreground font-semibold'
            : 'bg-subtle/75 text-text-secondary hover:bg-subtle hover:text-text-primary'"
          :title="shipShortName(item.ship)"
          @click="emit('select-ship', item.fleetIndex, item.shipIndex)"
        >
          <span class="tabular-nums">#{{ item.shipIndex + 1 }}</span>
        </button>
      </div>

      <UiButton
        variant="primary"
        size="xs"
        class="w-full gap-1 text-[10.5px]"
        :class="props.isMobile ? 'h-7' : 'h-6.5'"
        :disabled="!props.targetHasItems"
        @click="emit('create-from-target')"
      >
        <IconPlus class="h-3.5 w-3.5 shrink-0" />
        <span class="truncate">{{ t('ItemList.現在の装備構成で新規登録') }}</span>
      </UiButton>
    </div>
  </section>

  <!-- Selected airbase zone -->
  <section
    v-else-if="props.targetAirbase"
    class="flex shrink-0 flex-col gap-2"
    :class="props.isMobile
      ? 'rounded-lg border border-accent/45 bg-accent-soft/35 p-2.5'
      : 'border-b-2 border-accent/35 bg-accent-soft/40 px-3 py-2.5'"
  >
    <div class="flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-1.5">
        <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold leading-tight text-accent-foreground">
          <IconCrosshairsGps class="h-3 w-3" />
          <span>{{ t('UI.選択中の基地') }}</span>
        </span>
        <span v-if="props.targetLabel" class="truncate text-xs font-bold text-text-primary">
          {{ props.targetLabel }}
        </span>
      </div>
    </div>

    <div class="flex flex-col gap-1.5 rounded-md border border-accent/45 bg-surface p-2 shadow-xs">
      <div class="grid grid-cols-3 gap-1 rounded bg-subtle/75 p-0.5">
        <button
          v-for="(ab, idx) in props.airbases"
          :key="idx"
          type="button"
          class="inline-flex h-6 cursor-pointer items-center justify-center gap-1 rounded px-1 text-[10.5px] font-medium transition-colors"
          :class="props.selectedAirbaseIndex === idx
            ? 'bg-accent text-accent-foreground shadow-2xs'
            : 'text-text-secondary hover:bg-surface/80 hover:text-text-primary'"
          @click="emit('select-airbase', idx)"
        >
          <span class="truncate">{{ t('Airbase.第x航空隊', { number: idx + 1 }) }}</span>
          <span
            v-if="ab.items.some((it) => it.data.id > 0)"
            class="h-1.5 w-1.5 shrink-0 rounded-full"
            :class="props.selectedAirbaseIndex === idx
              ? 'bg-accent-foreground/85'
              : 'bg-accent'"
          ></span>
        </button>
      </div>

      <div
        v-if="props.targetHasItems"
        class="rounded border border-border-subtle/80 bg-elevated/50 px-1.5 py-1"
      >
        <div
          v-for="(it, idx) in props.targetAirbase.items"
          :key="idx"
          class="flex h-4 items-center gap-1 text-[10px] leading-tight"
        >
          <span class="w-3.5 shrink-0 text-right text-text-muted tabular-nums">{{ it.fullSlot }}</span>
          <img
            v-if="it.data.iconTypeId > 0"
            :src="assetUrl(`img/type/icon${it.data.iconTypeId}.png`)"
            alt=""
            draggable="false"
            class="h-3.5 w-3.5 shrink-0 object-contain"
          />
          <span v-else class="h-3.5 w-3.5 shrink-0"></span>
          <span class="min-w-0 flex-1 truncate" :class="it.data.id > 0 ? 'text-text-primary' : 'text-text-muted/65'">
            {{ itemName(it.data.name) }}
          </span>
          <span v-if="it.remodel > 0" class="inline-flex shrink-0 items-center text-[9px] text-remodel tabular-nums">
            <IconStar class="h-2.5 w-2.5" />{{ it.remodel }}
          </span>
        </div>
        <div class="mt-1 flex items-center gap-2 border-t border-border-subtle/60 pt-0.5 text-[9.5px] text-text-muted tabular-nums">
          <span>
            {{ props.isDefenseMode ? t('Airbase.防空') : t('Common.制空') }}
            <strong class="font-semibold text-text-primary">
              {{ props.isDefenseMode ? props.targetAirbase.defenseAirPower : props.targetAirbase.fullAirPower }}
            </strong>
          </span>
          <span>
            {{ t('Common.半径') }}
            <strong class="font-semibold text-text-primary">{{ props.targetAirbase.radius }}</strong>
          </span>
        </div>
      </div>
      <div
        v-else
        class="rounded border border-dashed border-border-subtle/80 bg-elevated/40 px-2 py-2 text-center text-[10.5px] text-text-muted"
      >
        {{ t('UI.未配備') }}
      </div>

      <UiButton
        variant="primary"
        size="xs"
        class="w-full gap-1 text-[10.5px]"
        :class="props.isMobile ? 'h-7' : 'h-6.5'"
        :disabled="!props.targetHasItems"
        @click="emit('create-from-target')"
      >
        <IconPlus class="h-3.5 w-3.5 shrink-0" />
        <span class="truncate">{{ t('ItemList.現在の装備構成で新規登録') }}</span>
      </UiButton>
    </div>
  </section>

  <!-- No target selected bar -->
  <section
    v-else
    class="flex shrink-0 items-start gap-2"
    :class="props.isMobile
      ? 'rounded-md border border-border-subtle bg-subtle/40 px-2.5 py-2'
      : 'border-b border-border-subtle bg-subtle/40 px-3 py-2'"
  >
    <UiBadge variant="neutral" size="xs" class="mt-0.5 shrink-0">
      {{ t('UI.対象未選択') }}
    </UiBadge>
    <p class="min-w-0 flex-1 text-[10.5px] leading-snug text-text-muted">
      {{ t('UI.対象選択案内プリセット') }}
    </p>
  </section>
</template>
