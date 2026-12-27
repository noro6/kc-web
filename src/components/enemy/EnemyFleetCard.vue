<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAirplane from '~icons/mdi/airplane';
import IconAlert from '~icons/mdi/alert';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconDragVertical from '~icons/mdi/drag-vertical';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconSync from '~icons/mdi/sync';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Const from '@/classes/const';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import {
  changeEnemyFleetCellType,
  removeEnemyFromFleet,
  toggleEnemyDisabledStage2,
} from '@/composables/enemyMutations';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiSelect, UiTooltip } from '@/components/ui';
import EnemyFleetRow from './EnemyFleetRow.vue';

interface DispatchedAirbaseBadge {
  index: number;
  waves: number;
}

interface Props {
  fleet: EnemyFleet;
  index: number;
  cellIconPath?: string;
  isDefense?: boolean;
  isMainBattle?: boolean;
  isBoss?: boolean;
  dispatchedAirbases?: DispatchedAirbaseBadge[];
  showMainBattleSelector?: boolean;
  capturing?: boolean;
  collapsed?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  cellIconPath: '',
  isDefense: false,
  isMainBattle: false,
  isBoss: false,
  dispatchedAirbases: () => [],
  showMainBattleSelector: false,
  capturing: false,
  collapsed: false,
});

const emit = defineEmits<{
  'update:fleet': [next: EnemyFleet];
  'select-world': [fleetIndex: number];
  'select-enemy': [fleetIndex: number, enemyIndex: number];
  'open-detail': [fleet: EnemyFleet];
  'select-main-battle': [fleetIndex: number];
  'open-airbase-target': [];
  'toggle-collapse': [];
}>();

const { t, locale } = useI18n();

const openMenuIndex = ref<number | null>(null);

const isNotJapanese = computed(() => locale.value !== 'ja');

const cellTypeOptions = computed(() => Const.CELL_TYPES.map((v) => ({
  value: String(v.value),
  label: isNotJapanese.value ? t(`Common.${v.text}`) : v.text,
})));

const formationOptions = computed(() => Const.FORMATIONS.map((v) => ({
  value: String(v.value),
  label: isNotJapanese.value ? t(`Common.${v.text}`) : v.text,
})));

const collapsible = computed(() => !props.isDefense && !props.capturing);
const effectiveCollapsed = computed(() => collapsible.value && props.collapsed);
const existEnemy = computed(() => props.fleet.enemies.some((e) => e.data.id > 0));
// 連合でなくても 7 隻以上いるマスがあるため、通常艦隊は全件表示する
const mainEnemies = computed(() => (props.fleet.isUnion ? props.fleet.enemies.slice(0, 6) : props.fleet.enemies));
const escortEnemies = computed(() => (props.fleet.isUnion ? props.fleet.enemies.slice(6, 12) : []));
const hasRadius = computed(() => props.fleet.radius.some((r) => r > 0));
const radiusText = computed(() => props.fleet.radius.join(' or ') || '0');

const cardBorderClass = computed(() => {
  if (props.isMainBattle) {
    return 'border-accent/80 ring-1 ring-accent/25 shadow-xs';
  }
  if (props.isBoss) {
    return 'border-status-danger/45 hover:border-status-danger/70';
  }
  return 'border-border-subtle hover:border-border-strong/80';
});

const headerTintClass = computed(() => {
  if (props.isMainBattle) return 'bg-accent-soft/30';
  if (props.isBoss) return 'bg-status-danger-soft/25';
  if (props.fleet.isAirRaidCell) return 'bg-status-warning-soft/20';
  return 'bg-surface/40';
});

const airbasePowerColorClass = computed(() => {
  if (props.fleet.fullAirbaseAirPower <= 0) return 'text-text-muted/55';
  if (props.fleet.fullAirbaseAirPower !== props.fleet.fullAirPower) return 'text-status-info';
  return 'text-text-primary';
});

const mainSubAirPowerText = computed(() => {
  if (props.fleet.mainAirPower <= 0 && props.fleet.mainAirbaseAirPower <= 0) return '';
  return props.fleet.mainAirPower === props.fleet.mainAirbaseAirPower
    ? String(props.fleet.mainAirPower)
    : `(${props.fleet.mainAirbaseAirPower})`;
});

const escortSubAirPowerText = computed(() => {
  if (props.fleet.escortAirPower <= 0 && props.fleet.escortAirbaseAirPower <= 0) return '';
  return props.fleet.escortAirPower === props.fleet.escortAirbaseAirPower
    ? String(props.fleet.escortAirPower)
    : `(${props.fleet.escortAirbaseAirPower})`;
});

const AIRBASE_BADGE_CLASSES = [
  'border-emerald-600/45 bg-emerald-500/15 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-500/25 dark:border-emerald-400/45 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:border-emerald-400 dark:hover:bg-emerald-500/30',
  'border-lime-600/45 bg-lime-500/15 text-lime-700 hover:border-lime-600 hover:bg-lime-500/25 dark:border-lime-400/45 dark:bg-lime-500/20 dark:text-lime-300 dark:hover:border-lime-400 dark:hover:bg-lime-500/30',
  'border-teal-600/45 bg-teal-500/15 text-teal-700 hover:border-teal-600 hover:bg-teal-500/25 dark:border-teal-400/45 dark:bg-teal-500/20 dark:text-teal-300 dark:hover:border-teal-400 dark:hover:bg-teal-500/30',
];

function getAirbaseBadgeClass(airbaseIndex: number): string {
  return AIRBASE_BADGE_CLASSES[airbaseIndex % AIRBASE_BADGE_CLASSES.length];
}

function handleCellTypeChange(val: string): void {
  emit('update:fleet', changeEnemyFleetCellType(props.fleet, Number(val)));
}

function handleFormationChange(val: string): void {
  emit('update:fleet', new EnemyFleet({ fleet: props.fleet, formation: Number(val) }));
}

function handleReset(): void {
  emit('update:fleet', new EnemyFleet());
}

function handleChangeEnemy(enemyIndex: number): void {
  openMenuIndex.value = null;
  emit('select-enemy', props.index, enemyIndex);
}

function handleRemoveEnemy(enemyIndex: number): void {
  openMenuIndex.value = null;
  emit('update:fleet', removeEnemyFromFleet(props.fleet, enemyIndex));
}

function handleToggleDisabledStage2(enemyIndex: number): void {
  openMenuIndex.value = null;
  emit('update:fleet', toggleEnemyDisabledStage2(props.fleet, enemyIndex));
}

function handlePopoverUpdate(enemyIndex: number, open: boolean): void {
  if (open) {
    openMenuIndex.value = enemyIndex;
  } else if (openMenuIndex.value === enemyIndex) {
    openMenuIndex.value = null;
  }
}
</script>

<template>
  <div
    class="@container/card flex flex-col overflow-hidden rounded-lg border bg-elevated/65 transition-all"
    :class="cardBorderClass"
  >
    <!-- Header -->
    <div
      class="flex items-center gap-1 border-b border-border-subtle px-2 py-1.5"
      :class="headerTintClass"
    >
      <IconDragVertical
        v-if="!props.isDefense && !props.capturing"
        class="kc-capture-hide enemy-fleet-drag-handle -ml-1 h-3.5 w-3.5 shrink-0 cursor-move text-text-muted/70 hover:text-text-primary"
      />
      <button
        v-if="collapsible"
        type="button"
        class="kc-capture-hide inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
        :aria-expanded="!effectiveCollapsed"
        :title="effectiveCollapsed ? t('UI.展開する') : t('UI.折りたたむ')"
        @click.stop="emit('toggle-collapse')"
      >
        <IconChevronRight v-if="effectiveCollapsed" class="h-3.5 w-3.5 shrink-0" />
        <IconChevronDown v-else class="h-3.5 w-3.5 shrink-0" />
      </button>
      <button
        type="button"
        class="enemy-fleet-drag-handle group flex shrink-0 items-center gap-1 text-left text-xs font-semibold text-text-primary"
        :class="[
          !props.isDefense && !props.capturing ? 'cursor-move' : 'cursor-default',
          props.showMainBattleSelector ? 'hover:text-accent' : '',
        ]"
        @click="props.showMainBattleSelector && emit('select-main-battle', props.index)"
      >
        <span
          v-if="props.showMainBattleSelector"
          class="h-1.5 w-1.5 shrink-0 rounded-full transition-colors"
          :class="props.isMainBattle ? 'bg-accent ring-2 ring-accent/25' : 'bg-border-strong/70 group-hover:bg-accent/60'"
          :title="t('UI.主戦選択')"
        ></span>
        <span class="whitespace-nowrap">
          {{ props.isDefense ? t('Airbase.防空') : t('Enemies.x戦目', { number: props.index + 1 }) }}
        </span>
        <img
          v-if="props.cellIconPath"
          :src="assetUrl(props.cellIconPath)"
          alt=""
          class="h-[16px] w-auto max-w-[26px] shrink-0 object-contain"
        />
      </button>

      <UiTooltip v-if="props.fleet.existUnknownEnemy" side="bottom" class="max-w-xs p-2 text-[11px]">
        <IconAlert class="h-3.5 w-3.5 shrink-0 text-status-warning" />
        <template #content>
          <div>{{ t('Enemies.搭載数が未確定の敵艦が含まれています。') }}</div>
          <div>{{ t('Enemies.表示制空値は目安のもので、正確な制空値ではありません。') }}</div>
        </template>
      </UiTooltip>

      <div class="ml-auto flex min-w-0 items-center gap-0.5">
        <div
          v-if="!props.isDefense && !props.capturing && props.dispatchedAirbases.length > 0"
          class="mr-0.5 flex min-w-0 items-center gap-0.5 overflow-hidden"
        >
          <button
            v-for="ab in props.dispatchedAirbases"
            :key="ab.index"
            type="button"
            class="inline-flex h-5 shrink-0 cursor-pointer items-center gap-0.5 rounded border px-1 text-[10px] font-semibold leading-none tabular-nums transition-colors"
            :class="getAirbaseBadgeClass(ab.index)"
            :title="`${t('Airbase.第x航空隊', { number: ab.index + 1 })} ×${ab.waves} (${t('Airbase.基地派遣先設定')})`"
            @click.stop="emit('open-airbase-target')"
          >
            <IconAirplane class="h-2.5 w-2.5 shrink-0" />
            <span>{{ ab.index + 1 }}<span v-if="ab.waves > 1" class="text-[9px] opacity-85">×{{ ab.waves }}</span></span>
          </button>
        </div>
        <span v-if="props.capturing && props.fleet.nodeName" class="mr-1 shrink-0 text-xs font-medium text-text-primary">
          {{ props.fleet.nodeName }}
        </span>
        <template v-else-if="!props.capturing">
          <button
            v-if="props.fleet.nodeName"
            type="button"
            class="hidden h-5.5 min-w-[26px] shrink-0 cursor-pointer items-center justify-center rounded border border-border-strong/70 bg-surface px-1.5 text-[11px] font-bold text-text-primary transition-colors hover:border-accent hover:text-accent sm:inline-flex"
            :title="t('Enemies.海域選択')"
            @click.stop="emit('select-world', props.index)"
          >
            {{ props.fleet.nodeName }}
          </button>
          <button
            v-else
            type="button"
            class="hidden h-5.5 shrink-0 cursor-pointer items-center justify-center rounded border border-dashed border-border-strong/70 bg-surface/60 px-2 text-[10px] font-medium text-text-muted transition-colors hover:border-accent hover:text-accent sm:inline-flex"
            @click.stop="emit('select-world', props.index)"
          >
            {{ t('Enemies.海域選択') }}
          </button>
          <UiButton
            variant="ghost"
            size="icon"
            class="h-5.5 w-5.5 shrink-0 sm:hidden"
            :title="t('Enemies.海域選択')"
            @click.stop="emit('select-world', props.index)"
          >
            <IconSync class="h-3.5 w-3.5 text-accent" />
          </UiButton>
        </template>
        <template v-if="existEnemy && !props.capturing">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-5.5 w-5.5 shrink-0"
            :title="t('Enemies.詳細')"
            @click.stop="emit('open-detail', props.fleet)"
          >
            <IconInformationOutline class="h-3.5 w-3.5 text-accent" />
          </UiButton>
          <UiButton
            variant="ghost"
            size="icon"
            class="h-5.5 w-5.5 shrink-0"
            :title="t('Common.リセット')"
            @click.stop="handleReset"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
          </UiButton>
        </template>
      </div>
    </div>

    <!-- Selectors toolbar -->
    <div
      v-if="!effectiveCollapsed"
      class="grid grid-cols-2 gap-1 border-b border-border-subtle/70 bg-subtle/20 px-2 py-1"
    >
      <UiSelect
        :model-value="String(props.fleet.cellType)"
        :options="cellTypeOptions"
        :disabled="props.capturing"
        class="h-6 rounded border-border-subtle/70 bg-surface/75 px-1.5 text-[11px] font-medium text-text-secondary hover:border-border-strong hover:text-text-primary disabled:opacity-100"
        @update:model-value="handleCellTypeChange"
      />
      <UiSelect
        :model-value="String(props.fleet.formation)"
        :options="formationOptions"
        :disabled="props.capturing"
        class="h-6 rounded border-border-subtle/70 bg-surface/75 px-1.5 text-[11px] font-medium text-text-secondary hover:border-border-strong hover:text-text-primary disabled:opacity-100"
        @update:model-value="handleFormationChange"
      />
    </div>

    <!-- 4-column KPI strip -->
    <div
      class="grid grid-cols-4 divide-x divide-border-subtle/60 bg-subtle/30 tabular-nums transition-colors"
      :class="effectiveCollapsed ? 'cursor-pointer border-b-0 hover:bg-subtle/50' : 'border-b border-border-subtle'"
      @click="effectiveCollapsed && emit('toggle-collapse')"
    >
      <div class="flex min-w-0 flex-col items-center px-1 py-1">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.制空') }}</span>
        <strong
          class="max-w-full truncate text-xs font-bold leading-tight"
          :class="props.fleet.fullAirPower > 0 ? 'text-text-primary' : 'text-text-muted/55'"
        >
          {{ props.fleet.fullAirPower }}<span v-if="props.fleet.existUnknownEnemy" class="ml-0.5 text-status-warning">?</span>
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.基地制空') }}</span>
        <strong
          class="max-w-full truncate text-xs font-bold leading-tight"
          :class="airbasePowerColorClass"
        >
          {{ props.fleet.fullAirbaseAirPower }}<span v-if="props.fleet.existUnknownEnemy" class="ml-0.5 text-status-warning">?</span>
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.艦隊防空') }}</span>
        <strong
          class="max-w-full truncate text-xs font-bold leading-tight"
          :class="props.fleet.fleetAntiAir > 0 ? 'text-text-secondary' : 'text-text-muted/55'"
        >
          {{ props.fleet.fleetAntiAir }}
        </strong>
      </div>
      <div class="flex min-w-0 flex-col items-center px-1 py-1" :title="radiusText">
        <span class="max-w-full truncate text-[9px] text-text-muted">{{ t('Common.半径') }}</span>
        <strong
          class="max-w-full truncate text-xs font-bold leading-tight"
          :class="hasRadius ? 'text-text-primary' : 'text-text-muted/55'"
        >
          {{ radiusText }}
        </strong>
      </div>
    </div>

    <!-- Enemy list (Single) -->
    <div v-if="!effectiveCollapsed && !props.fleet.isUnion" class="@container/list flex flex-col gap-0.5 p-1.5">
      <EnemyFleetRow
        v-for="(enemy, eIdx) in mainEnemies"
        :key="eIdx"
        :enemy="enemy"
        :enemy-index="eIdx"
        :fleet-index="props.index"
        :capturing="props.capturing"
        :popover-open="openMenuIndex === eIdx"
        @update:popover-open="(val) => handlePopoverUpdate(eIdx, val)"
        @select-enemy="handleChangeEnemy"
        @remove-enemy="handleRemoveEnemy"
        @toggle-disabled-stage2="handleToggleDisabledStage2"
      />
    </div>

    <!-- Enemy list (Union: main & escort) -->
    <div v-else-if="!effectiveCollapsed" class="grid grid-cols-1 gap-1.5 p-1.5 @[460px]/card:grid-cols-2">
      <div
        class="@container/list flex min-w-0 flex-col gap-0.5 @[460px]/card:order-2 @[460px]/card:border-l @[460px]/card:border-border-subtle/70 @[460px]/card:pl-1.5"
      >
        <div class="flex items-center justify-between px-1 pb-0.5 text-[10px] font-semibold text-text-secondary">
          <span class="inline-flex items-center gap-1 truncate">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"></span>
            <span class="truncate">{{ t('Fleet.主力艦隊') }}</span>
          </span>
          <span v-if="mainSubAirPowerText" class="shrink-0 text-text-muted tabular-nums">
            {{ t('Common.制空') }} {{ mainSubAirPowerText }}
          </span>
        </div>
        <EnemyFleetRow
          v-for="(enemy, idx) in mainEnemies"
          :key="idx"
          :enemy="enemy"
          :enemy-index="idx"
          :fleet-index="props.index"
          is-union
          :capturing="props.capturing"
          :popover-open="openMenuIndex === idx"
          @update:popover-open="(val) => handlePopoverUpdate(idx, val)"
          @select-enemy="handleChangeEnemy"
          @remove-enemy="handleRemoveEnemy"
          @toggle-disabled-stage2="handleToggleDisabledStage2"
        />
      </div>

      <div
        class="@container/list flex min-w-0 flex-col gap-0.5 border-t border-border-subtle/70 pt-1.5 @[460px]/card:order-1 @[460px]/card:border-t-0 @[460px]/card:pt-0"
      >
        <div class="flex items-center justify-between px-1 pb-0.5 text-[10px] font-semibold text-text-secondary">
          <span class="inline-flex items-center gap-1 truncate">
            <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-status-success"></span>
            <span class="truncate">{{ t('Fleet.随伴艦隊') }}</span>
          </span>
          <span v-if="escortSubAirPowerText" class="shrink-0 text-text-muted tabular-nums">
            {{ t('Common.制空') }} {{ escortSubAirPowerText }}
          </span>
        </div>
        <EnemyFleetRow
          v-for="(enemy, idx) in escortEnemies"
          :key="idx + 6"
          :enemy="enemy"
          :enemy-index="idx + 6"
          :fleet-index="props.index"
          is-union
          :capturing="props.capturing"
          :popover-open="openMenuIndex === idx + 6"
          @update:popover-open="(val) => handlePopoverUpdate(idx + 6, val)"
          @select-enemy="handleChangeEnemy"
          @remove-enemy="handleRemoveEnemy"
          @toggle-disabled-stage2="handleToggleDisabledStage2"
        />
      </div>
    </div>
  </div>
</template>
