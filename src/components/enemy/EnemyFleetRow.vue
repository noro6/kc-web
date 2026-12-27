<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type Enemy from '@/classes/enemy/enemy';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiPopover, UiTooltip } from '@/components/ui';
import EnemyTooltip from './EnemyTooltip.vue';

interface Props {
  enemy: Enemy;
  enemyIndex: number;
  fleetIndex: number;
  isUnion?: boolean;
  capturing?: boolean;
  popoverOpen: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isUnion: false,
  capturing: false,
});

const emit = defineEmits<{
  'update:popoverOpen': [open: boolean];
  'select-enemy': [enemyIndex: number];
  'remove-enemy': [enemyIndex: number];
  'toggle-disabled-stage2': [enemyIndex: number];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const enemyName = computed(() => formatEnemyDisplayName(props.enemy.data.name, needTrans.value, t));
const isEscort = computed(() => props.isUnion && props.enemyIndex >= 6);
const slotNumber = computed(() => (props.isUnion ? props.enemyIndex % 6 : props.enemyIndex) + 1);

const hasAirPower = computed(() => props.enemy.fullAirPower > 0 || props.enemy.fullLBAirPower > 0);
const isAirbaseOnly = computed(() => props.enemy.fullAirPower === 0 && props.enemy.fullLBAirPower > 0);
const airPowerText = computed(() => (
  props.enemy.fullAirPower === props.enemy.fullLBAirPower
    ? String(props.enemy.fullAirPower)
    : `(${props.enemy.fullLBAirPower})`
));

const airPowerBadgeClass = computed(() => {
  if (props.enemy.data.isUnknown) {
    return 'border-status-warning/50 bg-status-warning-soft/70 text-status-warning';
  }
  if (isAirbaseOnly.value) {
    return 'border-status-info/40 bg-status-info-soft/50 text-status-info';
  }
  return 'border-border-strong/70 bg-elevated text-text-primary';
});
</script>

<template>
  <!-- Empty slot -->
  <button
    v-if="props.enemy.data.id === 0 && !props.capturing"
    type="button"
    class="flex h-[30px] w-full cursor-pointer items-center gap-1.5 rounded px-1.5 text-left transition-colors"
    @click="emit('select-enemy', props.enemyIndex)"
  >
    <span
      class="w-3.5 shrink-0 text-center text-[10px] font-semibold tabular-nums"
      :class="isEscort ? 'text-status-success' : 'text-accent'"
    >
      {{ slotNumber }}
    </span>
    <span
      class="flex h-[24px] flex-1 items-center justify-center rounded border border-dashed border-border-subtle/80 text-[10px] text-text-muted transition-colors hover:border-accent/50 hover:bg-accent-soft/20 hover:text-text-secondary"
    >
      {{ t('Enemies.敵艦選択') }}
    </span>
  </button>

  <!-- Filled slot -->
  <UiPopover
    v-else-if="props.enemy.data.id > 0"
    :open="props.popoverOpen"
    align="start"
    side="bottom"
    class="w-56 p-2"
    @update:open="(val) => emit('update:popoverOpen', val)"
  >
    <template #trigger>
      <!-- UiTooltip は受け取った属性を中の要素へ渡さないため、Popover のトリガーは button を直接置く -->
      <button
        type="button"
        class="group relative block w-full cursor-pointer overflow-hidden rounded border border-transparent bg-surface/65 text-left transition-colors hover:border-border-strong/70 hover:bg-subtle/75"
        :class="props.enemy.disabledMainAerialPhase ? 'opacity-40 grayscale-[40%]' : ''"
      >
        <UiTooltip
          :disabled="props.popoverOpen || props.capturing"
          :delay-duration="Math.max(settingStore.setting.popUpCount, 10)"
          side="bottom"
          align="start"
          follow-cursor
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex h-[30px] w-full items-center gap-1.5 px-1.5">
            <span
              class="w-3.5 shrink-0 text-center text-[10px] font-semibold tabular-nums"
              :class="isEscort ? 'text-status-success' : 'text-accent'"
            >
              {{ slotNumber }}
            </span>
            <div class="relative h-[30px] w-[120px] shrink-0 overflow-hidden rounded-[3px]">
              <img
                :src="assetUrl(`img/ship/banner/${props.enemy.data.id}.png`)"
                :alt="enemyName"
                class="h-[30px] w-[120px] object-contain"
                :style="{ maskImage: 'linear-gradient(to right, black 88%, transparent 100%)' }"
              />
              <img
                v-if="props.enemy.hasRadar"
                :src="assetUrl('img/type/icon11.png')"
                alt=""
                class="absolute right-0.5 top-0.5 h-[16px] w-[16px] rounded-full bg-black/75 p-0.5 ring-1 ring-white/20"
              />
            </div>
            <span
              class="hidden min-w-0 flex-1 truncate text-[11px] font-medium text-text-secondary transition-colors group-hover:text-text-primary @[260px]/list:block"
            >
              {{ enemyName }}
            </span>
            <span
              v-if="hasAirPower"
              class="ml-auto inline-flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] leading-none tabular-nums"
              :class="airPowerBadgeClass"
            >
              <span class="text-[9px] font-normal opacity-75">{{ t('Common.制空') }}</span>
              <strong class="font-bold">{{ airPowerText }}</strong>
            </span>
            <span
              v-else
              class="ml-auto inline-flex shrink-0 items-center gap-0.5 pr-1 text-[10px] leading-none text-text-muted/55 tabular-nums"
            >
              <span class="text-[9px]">{{ t('Common.制空') }}</span>
              <span>0</span>
            </span>
          </div>
          <template #content>
            <EnemyTooltip :enemy="props.enemy" />
          </template>
        </UiTooltip>
      </button>
    </template>

    <div class="flex flex-col gap-1.5 text-xs">
      <div class="truncate px-1 text-[11px] font-semibold text-text-primary">
        {{ enemyName }}
      </div>
      <UiButton variant="primary" size="sm" class="w-full" @click="emit('select-enemy', props.enemyIndex)">
        {{ t('Enemies.変更する') }}
      </UiButton>
      <UiButton variant="secondary" size="sm" class="w-full" @click="emit('remove-enemy', props.enemyIndex)">
        {{ t('Enemies.はずす') }}
      </UiButton>
      <div class="mt-1 flex items-center gap-2 text-[10px] text-text-muted">
        <span>{{ t('Enemies.詳細設定') }}</span>
        <span class="h-px flex-1 bg-border-subtle"></span>
      </div>
      <UiButton
        variant="secondary"
        size="sm"
        class="h-auto w-full whitespace-normal py-1.5 text-[11px]"
        :class="!props.enemy.disabledMainAerialPhase ? 'border-status-danger/50 text-status-danger' : 'border-status-success/50 text-status-success'"
        @click="emit('toggle-disabled-stage2', props.enemyIndex)"
      >
        {{ props.enemy.disabledMainAerialPhase ? t('Enemies.基地航空隊フェーズで撃沈しない') : t('Enemies.基地航空隊フェーズで撃沈する') }}
      </UiButton>
    </div>
  </UiPopover>
</template>
