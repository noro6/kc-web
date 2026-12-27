<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlert from '~icons/mdi/alert';
import IconInformationOutline from '~icons/mdi/information-outline';
import Const from '@/classes/const';
import type Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import { assetUrl } from '@/lib/utils';
import { UiSwitch, UiTooltip } from '@/components/ui';
import EnemyTooltip from './EnemyTooltip.vue';

interface Props {
  fleetPatterns: EnemyFleet[];
  tabNames: string[];
  activeTabIndex: number;
  isAirRaid: boolean;
  showHp: boolean;
  needTrans: boolean;
  tooltipDelay: number;
  isMobile: boolean;
  cellIconPath?: string;
  isBoss?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  cellIconPath: '',
  isBoss: false,
});

const emit = defineEmits<{
  'update:activeTabIndex': [index: number];
  'dblclick-tab': [];
  'open-detail': [fleet: EnemyFleet];
  'update:showHp': [value: boolean];
}>();

const { t } = useI18n();

const activeFleet = computed(() => props.fleetPatterns[props.activeTabIndex]);

const borderItems = [
  { labelKey: 'Common.確保', colorClass: 'border-air-as-plus/40 bg-air-as-plus/10 text-air-as-plus' },
  { labelKey: 'Common.優勢', colorClass: 'border-air-as/40 bg-air-as/10 text-air-as' },
  { labelKey: 'Common.拮抗', colorClass: 'border-air-ap/40 bg-air-ap/10 text-air-ap' },
  { labelKey: 'Common.劣勢', colorClass: 'border-air-ad/40 bg-air-ad/10 text-air-ad' },
];

const displayAirPower = computed(() => {
  const fleet = activeFleet.value;
  if (!fleet) return 0;
  return props.isAirRaid ? fleet.fullAirbaseAirPower : fleet.fullAirPower;
});

const escortSubAirPowerText = computed(() => {
  const fleet = activeFleet.value;
  if (!fleet || (fleet.escortAirPower <= 0 && fleet.escortAirbaseAirPower <= 0)) return '';
  return fleet.escortAirPower === fleet.escortAirbaseAirPower
    ? String(fleet.escortAirPower)
    : `(${fleet.escortAirbaseAirPower})`;
});

const mainSubAirPowerText = computed(() => {
  const fleet = activeFleet.value;
  if (!fleet || (fleet.mainAirPower <= 0 && fleet.mainAirbaseAirPower <= 0)) return '';
  return fleet.mainAirPower === fleet.mainAirbaseAirPower
    ? String(fleet.mainAirPower)
    : `(${fleet.mainAirbaseAirPower})`;
});

function getFormationName(val: number): string {
  const found = Const.FORMATIONS.find((v) => v.value === val);
  return found ? t(`Common.${found.text}`) : '';
}

function getCellName(val: number): string {
  const found = Const.CELL_TYPES.find((v) => v.value === val);
  return found ? t(`Common.${found.text}`) : '';
}

function getEnemyName(enemy: Enemy): string {
  return formatEnemyDisplayName(enemy.data.name, props.needTrans, t);
}

function getPatternLabel(name: string, index: number): string {
  return name ? t(`Enemies.${name}`) : `#${index + 1}`;
}
</script>

<template>
  <div v-if="activeFleet" class="@container/preview flex min-h-0 flex-1 flex-col gap-2">
    <!-- Node & pattern header bar -->
    <div class="flex shrink-0 flex-wrap items-start gap-2 sm:flex-nowrap">
      <div
        class="order-1 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold"
        :class="props.isBoss
          ? 'border-status-danger/45 bg-status-danger-soft/35 text-status-danger'
          : 'border-border-subtle bg-elevated text-text-primary'"
      >
        <img
          v-if="props.cellIconPath"
          :src="assetUrl(props.cellIconPath)"
          alt=""
          class="h-3.5 w-auto max-w-[22px] shrink-0 object-contain"
        />
        <span>{{ activeFleet.nodeName || '-' }}</span>
      </div>

      <div
        v-if="props.tabNames.length"
        class="order-3 min-w-0 basis-full sm:order-2 sm:basis-auto sm:flex-1"
      >
        <div class="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-md border border-border-subtle bg-subtle/60 p-0.5">
          <button
            v-for="(name, i) in props.tabNames"
            :key="i"
            type="button"
            class="cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
            :class="i === props.activeTabIndex
              ? 'bg-accent text-accent-foreground shadow-xs'
              : 'text-text-secondary hover:bg-surface/80 hover:text-text-primary'"
            @click="emit('update:activeTabIndex', i)"
            @dblclick="emit('dblclick-tab')"
          >
            {{ getPatternLabel(name, i) }}
          </button>
        </div>
      </div>

      <button
        type="button"
        class="order-2 ml-auto inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 text-[11px] font-medium text-text-primary transition-colors hover:bg-subtle sm:order-3"
        @click.stop="emit('open-detail', activeFleet)"
      >
        <IconInformationOutline class="h-3.5 w-3.5 text-accent" />
        <span>{{ t('Enemies.詳細') }}</span>
      </button>
    </div>

    <!-- 5-column KPI strip -->
    <div class="grid shrink-0 grid-cols-5 divide-x divide-border-subtle/60 rounded-lg border border-border-subtle bg-subtle/30 tabular-nums">
      <div class="flex min-w-0 flex-col items-center px-1 py-1.5 text-center">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Enemies.戦闘形式') }}</span>
        <strong class="max-w-full truncate text-[11px] font-semibold leading-tight text-text-primary sm:text-xs">
          {{ getCellName(activeFleet.cellType) || '-' }}
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1.5 text-center">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Enemies.陣形') }}</span>
        <strong class="max-w-full truncate text-[11px] font-semibold leading-tight text-text-primary sm:text-xs">
          {{ getFormationName(activeFleet.formation) || '-' }}
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1.5 text-center">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.艦隊防空値') }}</span>
        <strong
          class="max-w-full truncate text-[11px] font-bold leading-tight sm:text-xs"
          :class="activeFleet.fleetAntiAir > 0 ? 'text-text-primary' : 'text-text-muted/55'"
        >
          {{ activeFleet.fleetAntiAir }}
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1.5 text-center">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.半径') }}</span>
        <strong
          class="max-w-full truncate text-[11px] font-bold leading-tight sm:text-xs"
          :class="activeFleet.radius[0] ? 'text-text-primary' : 'text-text-muted/55'"
        >
          {{ activeFleet.radius[0] ? activeFleet.radius.join('→') : '-' }}
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1.5 text-center">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.制空') }}</span>
        <div class="flex max-w-full items-center gap-0.5">
          <strong
            class="truncate text-[11px] font-bold leading-tight sm:text-xs"
            :class="displayAirPower > 0 ? 'text-text-primary' : 'text-text-muted/55'"
          >
            {{ displayAirPower }}
          </strong>
          <UiTooltip v-if="activeFleet.existUnknownEnemy" side="bottom" class="max-w-xs p-2 text-[11px]">
            <IconAlert class="h-3.5 w-3.5 shrink-0 text-status-warning" />
            <template #content>
              <div>{{ t('Enemies.搭載数が未確定の敵艦が含まれています。') }}</div>
              <div>{{ t('Enemies.表示制空値は目安のもので、正確な制空値ではありません。') }}</div>
            </template>
          </UiTooltip>
        </div>
      </div>
    </div>

    <!-- Air power borders & HP/Armor switch -->
    <div
      v-if="props.isAirRaid || activeFleet.fullAirPower || activeFleet.isUnion"
      class="flex shrink-0 flex-wrap items-center gap-1.5 text-xs tabular-nums"
    >
      <div class="flex flex-wrap gap-1">
        <span
          v-for="(item, k) in borderItems"
          :key="k"
          class="inline-flex h-5.5 items-center gap-1 rounded border px-1.5 text-[10px]"
          :class="item.colorClass"
        >
          <span>{{ t(item.labelKey) }}</span>
          <strong class="font-semibold">
            {{ props.isAirRaid ? activeFleet.fullAirbaseBorders[k] : activeFleet.fullBorders[k] }}
          </strong>
        </span>
      </div>
      <div v-if="activeFleet.isUnion" class="ml-auto">
        <UiSwitch
          :model-value="props.showHp"
          :label="t('Enemies.耐久装甲表示')"
          @update:model-value="(val) => emit('update:showHp', val)"
        />
      </div>
    </div>

    <!-- Enemy list (Union: 2 columns on >=430px container, 1 column on narrow mobile) -->
    <div
      v-if="activeFleet.isUnion"
      class="grid grid-cols-1 gap-2 @[430px]/preview:grid-cols-2"
    >
      <!-- Escort fleet -->
      <div class="flex min-w-0 flex-col gap-1">
        <div class="flex items-center justify-between px-1 text-[10px] font-semibold text-text-secondary">
          <span class="inline-flex items-center gap-1 truncate">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-status-success"></span>
            <span class="truncate">{{ t('Fleet.随伴艦隊') }}</span>
          </span>
          <span v-if="escortSubAirPowerText" class="shrink-0 text-text-muted tabular-nums">
            {{ t('Common.制空') }} {{ escortSubAirPowerText }}
          </span>
        </div>
        <UiTooltip
          v-for="(enemy, j) in activeFleet.escortEnemies"
          :key="`escort-${j}`"
          :disabled="props.isMobile"
          :delay-duration="Math.max(props.tooltipDelay, 10)"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex h-[36px] items-center gap-1.5 rounded border border-border-subtle/60 bg-surface/70 px-1.5 transition-colors hover:border-border-strong/70 hover:bg-subtle/60">
            <span class="w-3 shrink-0 text-center text-[10px] font-semibold text-status-success tabular-nums">
              {{ j + 1 }}
            </span>
            <div class="relative h-[27px] w-[108px] shrink-0 overflow-hidden rounded-[3px]">
              <img
                :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                alt=""
                class="h-[27px] w-full object-contain"
                :style="{ maskImage: 'linear-gradient(to right, black 88%, transparent 100%)' }"
              />
              <img
                v-if="enemy.hasRadar"
                :src="assetUrl('img/type/icon11.png')"
                alt=""
                class="absolute right-0.5 top-0.5 h-[15px] w-[15px] rounded-full bg-black/75 p-0.5 ring-1 ring-white/20"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-nowrap items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[10px] leading-[14px] tabular-nums">
                <template v-if="props.showHp">
                  <span class="shrink-0"><span class="text-text-muted">{{ t('Common.耐久') }}</span> <strong class="text-text-primary">{{ enemy.data.hp }}</strong></span>
                  <span class="shrink-0"><span class="text-text-muted">{{ t('Common.装甲') }}</span> <strong class="text-text-primary">{{ enemy.actualArmor }}</strong></span>
                </template>
                <template v-else>
                  <span class="shrink-0 font-semibold text-accent">id {{ enemy.data.id }}</span>
                  <span v-if="enemy.fullAirPower" class="shrink-0 text-text-secondary">{{ t('Common.制空') }} <strong class="text-text-primary">{{ enemy.fullAirPower }}</strong></span>
                  <span v-if="enemy.data.isUnknown && enemy.fullLBAirPower" class="shrink-0 text-status-warning">?</span>
                  <span v-if="enemy.fullLBAirPower !== enemy.fullAirPower" class="shrink-0 text-text-secondary">({{ enemy.fullLBAirPower }})</span>
                </template>
              </div>
              <div class="truncate text-[11px] leading-[15px]" :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'">
                {{ getEnemyName(enemy) }}
              </div>
            </div>
          </div>
          <template #content>
            <EnemyTooltip :enemy="enemy" />
          </template>
        </UiTooltip>
      </div>

      <!-- Main fleet -->
      <div class="flex min-w-0 flex-col gap-1">
        <div class="flex items-center justify-between px-1 text-[10px] font-semibold text-text-secondary">
          <span class="inline-flex items-center gap-1 truncate">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"></span>
            <span class="truncate">{{ t('Fleet.主力艦隊') }}</span>
          </span>
          <span v-if="mainSubAirPowerText" class="shrink-0 text-text-muted tabular-nums">
            {{ t('Common.制空') }} {{ mainSubAirPowerText }}
          </span>
        </div>
        <UiTooltip
          v-for="(enemy, j) in activeFleet.mainEnemies"
          :key="`main-${j}`"
          :disabled="props.isMobile"
          :delay-duration="Math.max(props.tooltipDelay, 10)"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex h-[36px] items-center gap-1.5 rounded border border-border-subtle/60 bg-surface/70 px-1.5 transition-colors hover:border-border-strong/70 hover:bg-subtle/60">
            <span class="w-3 shrink-0 text-center text-[10px] font-semibold text-accent tabular-nums">
              {{ j + 1 }}
            </span>
            <div class="relative h-[27px] w-[108px] shrink-0 overflow-hidden rounded-[3px]">
              <img
                :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                alt=""
                class="h-[27px] w-full object-contain"
                :style="{ maskImage: 'linear-gradient(to right, black 88%, transparent 100%)' }"
              />
              <img
                v-if="enemy.hasRadar"
                :src="assetUrl('img/type/icon11.png')"
                alt=""
                class="absolute right-0.5 top-0.5 h-[15px] w-[15px] rounded-full bg-black/75 p-0.5 ring-1 ring-white/20"
              />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-nowrap items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[10px] leading-[14px] tabular-nums">
                <template v-if="props.showHp">
                  <span class="shrink-0"><span class="text-text-muted">{{ t('Common.耐久') }}</span> <strong class="text-text-primary">{{ enemy.data.hp }}</strong></span>
                  <span class="shrink-0"><span class="text-text-muted">{{ t('Common.装甲') }}</span> <strong class="text-text-primary">{{ enemy.actualArmor }}</strong></span>
                </template>
                <template v-else>
                  <span class="shrink-0 font-semibold text-accent">id {{ enemy.data.id }}</span>
                  <span v-if="enemy.fullAirPower" class="shrink-0 text-text-secondary">{{ t('Common.制空') }} <strong class="text-text-primary">{{ enemy.fullAirPower }}</strong></span>
                  <span v-if="enemy.data.isUnknown && enemy.fullLBAirPower" class="shrink-0 text-status-warning">?</span>
                  <span v-if="enemy.fullLBAirPower !== enemy.fullAirPower" class="shrink-0 text-text-secondary">({{ enemy.fullLBAirPower }})</span>
                </template>
              </div>
              <div class="truncate text-[11px] leading-[15px]" :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'">
                {{ getEnemyName(enemy) }}
              </div>
            </div>
          </div>
          <template #content>
            <EnemyTooltip :enemy="enemy" />
          </template>
        </UiTooltip>
      </div>
    </div>

    <!-- Enemy list (Single fleet) -->
    <div v-else class="flex flex-col gap-1">
      <UiTooltip
        v-for="(enemy, j) in activeFleet.mainEnemies"
        :key="`single-${j}`"
        :disabled="props.isMobile"
        :delay-duration="Math.max(props.tooltipDelay, 10)"
        side="bottom"
        align="start"
        follow-cursor
        class="max-w-[calc(100vw-16px)] p-2.5"
      >
        <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded border border-border-subtle/60 bg-surface/70 px-1.5 py-1 transition-colors hover:border-border-strong/70 hover:bg-subtle/60 sm:flex-nowrap">
          <span class="w-3 shrink-0 text-center text-[10px] font-semibold text-accent tabular-nums">
            {{ j + 1 }}
          </span>
          <div class="relative h-[30px] w-[108px] shrink-0 overflow-hidden rounded-[3px] sm:w-[120px]">
            <img
              :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
              alt=""
              class="h-[30px] w-full object-contain"
              :style="{ maskImage: 'linear-gradient(to right, black 88%, transparent 100%)' }"
            />
            <img
              v-if="enemy.hasRadar"
              :src="assetUrl('img/type/icon11.png')"
              alt=""
              class="absolute right-0.5 top-0.5 h-[16px] w-[16px] rounded-full bg-black/75 p-0.5 ring-1 ring-white/20"
            />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-1.5 text-[10px] leading-tight tabular-nums">
              <span class="font-semibold text-accent">id {{ enemy.data.id }}</span>
              <span v-if="enemy.fullAirPower" class="text-text-secondary">{{ t('Common.制空') }} <strong class="text-text-primary">{{ enemy.fullAirPower }}</strong></span>
              <span v-if="enemy.fullLBAirPower !== enemy.fullAirPower" class="text-text-secondary">({{ enemy.fullLBAirPower }})</span>
              <span v-if="enemy.data.isUnknown && enemy.fullLBAirPower" class="text-status-warning">?</span>
              <span><span class="text-text-muted">{{ t('Common.耐久') }}</span> <strong class="text-text-primary">{{ enemy.data.hp }}</strong></span>
              <span><span class="text-text-muted">{{ t('Common.装甲') }}</span> <strong class="text-text-primary">{{ enemy.actualArmor }}</strong></span>
            </div>
            <div class="truncate text-[11px] leading-tight" :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'">
              {{ getEnemyName(enemy) }}
            </div>
          </div>
          <div class="hidden w-[160px] shrink-0 items-center justify-end gap-1.5 sm:flex">
            <div v-for="(item, k) in enemy.items" :key="k" class="relative shrink-0">
              <img
                v-if="item.data.iconTypeId"
                :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                alt=""
                :class="enemy.items.length < 5 ? 'h-6 w-6 object-contain' : 'h-5.5 w-5.5 object-contain'"
              />
              <span
                v-if="item.data.isPlane"
                class="pointer-events-none absolute -bottom-1 right-0 rounded bg-surface/90 px-0.5 text-[9px] font-semibold leading-none text-text-secondary tabular-nums"
              >
                {{ item.fullSlot }}
              </span>
            </div>
          </div>
        </div>
        <template #content>
          <EnemyTooltip :enemy="enemy" />
        </template>
      </UiTooltip>
    </div>
  </div>
</template>
