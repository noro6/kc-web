<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import { UiButton, UiNumberInput, UiPopover, UiSlider } from '@/components/ui';

interface Props {
  open: boolean;
  ship: Ship;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'update:ship': [ship: Ship];
}>();

const LEVEL_PRESETS = [1, 50, 80, 99, Const.MAX_LEVEL];

const { t } = useI18n();

const level = ref(99);
const hp = ref(1);
const luck = ref(0);
const asw = ref(0);
const antiAir = ref(0);

const hasAsw = computed(() => Boolean(props.ship.data.minAsw && props.ship.data.maxAsw));
const minHp = computed(() => (level.value > 99 ? props.ship.data.hp2 : props.ship.data.hp));
const minAsw = computed(() => (hasAsw.value ? getBaseAsw(level.value) : 0));
const maxAsw = computed(() => (hasAsw.value ? minAsw.value + 9 : 200));

function getBaseAsw(lv: number): number {
  return Ship.getStatusFromLevel(lv, props.ship.data.maxAsw, props.ship.data.minAsw);
}

/** 練度の変更に合わせて、対潜は改修分を保ったまま、耐久は練度帯の範囲へ寄せる */
function setLevel(lv: number): void {
  if (lv === level.value) return;
  level.value = lv;
  asw.value = getBaseAsw(lv) + props.ship.improveAsw;
  hp.value = Math.min(lv > 99 ? 999 : props.ship.data.hp, Math.max(minHp.value, hp.value));
}

function commit(): void {
  const { ship } = props;
  if (
    level.value === ship.level
    && hp.value === ship.hp
    && luck.value === ship.luck
    && asw.value === ship.asw
    && antiAir.value === ship.antiAir
  ) return;

  emit('update:ship', new Ship({
    ship,
    level: level.value,
    hp: hp.value,
    luck: luck.value,
    antiAir: antiAir.value,
    asw: asw.value,
  }));
}

watch(
  () => props.open,
  (open) => {
    if (!open) {
      commit();
      return;
    }
    level.value = props.ship.level;
    hp.value = props.ship.hp;
    luck.value = props.ship.luck;
    asw.value = props.ship.asw;
    antiAir.value = props.ship.antiAir;
  },
);
</script>

<template>
  <UiPopover :open="props.open" align="start" side="bottom" class="w-80 p-3" @update:open="(val) => emit('update:open', val)">
    <template #trigger>
      <button
        type="button"
        class="inline-flex shrink-0 cursor-pointer items-center gap-x-1.5 whitespace-nowrap rounded-md border border-transparent bg-subtle/50 px-1.5 py-0.5 text-[10px] leading-tight transition-colors hover:border-border-strong hover:bg-subtle tabular-nums"
        @click.stop
      >
        <span
          class="rounded-xs px-1 py-px font-bold leading-none"
          :class="props.ship.level > 99 ? 'bg-status-warning-soft/80 text-status-warning' : 'bg-accent-soft/80 text-accent'"
        >Lv{{ props.ship.level }}</span>
        <span class="inline-flex items-baseline gap-0.5">
          <span class="text-text-muted">{{ t('Common.運') }}</span>
          <strong
            class="font-semibold"
            :class="props.ship.luck > props.ship.data.luck ? 'text-status-info' : 'text-text-primary'"
          >{{ props.ship.luck }}</strong>
        </span>
        <span class="inline-flex items-baseline gap-0.5">
          <span class="text-text-muted">{{ t('Common.対空') }}</span>
          <strong class="font-semibold text-text-primary">{{ props.ship.antiAir }}</strong>
        </span>
      </button>
    </template>
    <div class="flex flex-col gap-2.5 text-xs" @click.stop>
      <div class="flex justify-between gap-1">
        <UiButton
          v-for="lv in LEVEL_PRESETS"
          :key="lv"
          variant="secondary"
          size="sm"
          class="h-6 px-2 text-[10px]"
          :class="lv === Const.MAX_LEVEL ? 'text-status-danger' : ''"
          @click="setLevel(lv)"
        >
          Lv{{ lv }}
        </UiButton>
      </div>
      <div class="flex items-center gap-2">
        <UiNumberInput :model-value="level" :min="1" :max="Const.MAX_LEVEL" class="h-7 w-16 text-right text-xs tabular-nums" @update:model-value="setLevel" />
        <UiSlider :model-value="[level]" :min="1" :max="Const.MAX_LEVEL" class="flex-1" @update:model-value="(v) => setLevel(v[0] ?? 1)" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="flex flex-col gap-0.5 text-[10px] text-text-muted">
          <span>{{ t('Common.耐久') }}</span>
          <UiNumberInput v-model="hp" soft :min="minHp" :max="props.ship.data.maxHp" class="h-7 text-right text-xs tabular-nums" />
        </label>
        <label class="flex flex-col gap-0.5 text-[10px] text-text-muted">
          <span>{{ t('Common.対潜') }}</span>
          <UiNumberInput v-model="asw" soft :min="minAsw" :max="maxAsw" class="h-7 text-right text-xs tabular-nums" />
        </label>
        <label class="flex flex-col gap-0.5 text-[10px] text-text-muted">
          <span>{{ t('Common.運') }}</span>
          <UiNumberInput v-model="luck" soft :min="props.ship.data.luck" :max="props.ship.data.maxLuck" class="h-7 text-right text-xs tabular-nums" />
        </label>
        <label class="flex flex-col gap-0.5 text-[10px] text-text-muted">
          <span>{{ t('Common.対空') }}</span>
          <UiNumberInput v-model="antiAir" soft :min="0" :max="props.ship.data.antiAir" class="h-7 text-right text-xs tabular-nums" />
        </label>
      </div>
      <div class="flex justify-end">
        <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">{{ t('Common.閉じる') }}</UiButton>
      </div>
    </div>
  </UiPopover>
</template>
