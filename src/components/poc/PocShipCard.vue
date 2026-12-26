<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import { calcShipAirPower, calcSlotAirPower, type PocShip } from '@/data/pocSampleData';
import { assetUrl } from '@/lib/utils';
import { UiBadge } from '@/components/ui';

interface Props {
  ship: PocShip;
  bannerStyle?: 'remodel' | 'banner';
}

const props = withDefaults(defineProps<Props>(), {
  bannerStyle: 'remodel',
});

const emit = defineEmits<{
  edit: [ship: PocShip];
}>();

const fallbackBanner = ref(false);
watch(
  () => props.ship.masterId,
  () => {
    fallbackBanner.value = false;
  },
);

const useRemodelBanner = computed(() => props.bannerStyle === 'remodel' && !fallbackBanner.value);
const airPower = computed(() => calcShipAirPower(props.ship));
</script>

<template>
  <article
    class="group relative flex flex-col overflow-hidden rounded-md border border-border-subtle bg-elevated/55 transition-colors hover:border-border-strong hover:bg-elevated"
    :style="props.ship.tagColor ? { borderLeftWidth: '3px', borderLeftColor: props.ship.tagColor } : undefined"
  >
    <!-- Ship Banner Header: Remodel (high-res transparent) -->
    <div
      v-if="useRemodelBanner"
      class="relative flex h-[54px] items-center overflow-hidden border-b border-border-subtle bg-surface"
      :style="{
        background: 'linear-gradient(115deg, color-mix(in oklch, var(--accent) 12%, var(--bg-surface)) 0%, var(--bg-surface) 58%)',
      }"
    >
      <img
        :src="assetUrl(`img/ship/remodel/${props.ship.masterId}.png`)"
        :alt="props.ship.name"
        class="pointer-events-none absolute inset-y-0 left-0 h-full w-auto max-w-none select-none object-contain object-left transition-transform duration-300 group-hover:scale-[1.03]"
        @error="fallbackBanner = true"
      />
      <div
        class="pointer-events-none absolute inset-0"
        :style="{
          background: 'linear-gradient(to right, transparent 0%, transparent 94px, color-mix(in oklch, var(--bg-surface) 82%, transparent) 138px, var(--bg-surface) 196px)',
        }"
      ></div>
      <div class="relative z-10 flex min-w-0 flex-1 items-center gap-1.5 pl-[114px] pr-2">
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-text-primary">
              {{ props.ship.name }}
            </span>
            <UiBadge v-if="airPower > 0" variant="as" size="xs" class="shrink-0">{{ airPower }}</UiBadge>
          </div>
          <div class="flex flex-nowrap items-center gap-1.5 overflow-hidden whitespace-nowrap text-[10px] leading-tight text-text-muted tabular-nums">
            <span>Lv.{{ props.ship.level }}</span>
            <span>運{{ props.ship.luck }}</span>
            <span>{{ props.ship.speed }}</span>
            <span>{{ props.ship.range }}</span>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
          :aria-label="`${props.ship.name} を編集`"
          @click="emit('edit', props.ship)"
        >
          <IconPencilOutline class="h-3.5 w-3.5" />
        </button>
      </div>
    </div>

    <!-- Ship Banner Header: Legacy 120x30 Banner -->
    <div v-else class="flex items-center gap-2 border-b border-border-subtle bg-surface px-2 py-1.5">
      <img
        :src="assetUrl(`img/ship/banner/${props.ship.masterId}.png`)"
        :alt="props.ship.name"
        class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
      />
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-text-primary">
            {{ props.ship.name }}
          </span>
          <UiBadge v-if="airPower > 0" variant="as" size="xs" class="shrink-0">{{ airPower }}</UiBadge>
        </div>
        <div class="flex flex-nowrap items-center gap-1.5 overflow-hidden whitespace-nowrap text-[10px] leading-tight text-text-muted tabular-nums">
          <span>Lv.{{ props.ship.level }}</span>
          <span>運{{ props.ship.luck }}</span>
          <span>{{ props.ship.speed }}</span>
          <span>{{ props.ship.range }}</span>
        </div>
      </div>
      <button
        type="button"
        class="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
        :aria-label="`${props.ship.name} を編集`"
        @click="emit('edit', props.ship)"
      >
        <IconPencilOutline class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- High-density Equipment Slots -->
    <div class="flex flex-col divide-y divide-border-subtle/60 px-1.5 py-1">
      <div
        v-for="slot in props.ship.slots"
        :key="slot.id"
        class="density-row flex items-center gap-1.5 px-1"
      >
        <img :src="assetUrl(`img/type/icon${slot.iconId}.png`)" alt="" class="h-3.5 w-3.5 shrink-0 object-contain" />
        <span class="min-w-0 flex-1 truncate text-text-primary">{{ slot.name }}</span>
        <span v-if="slot.remodel > 0" class="shrink-0 text-[10px] font-medium text-remodel tabular-nums">
          ★{{ slot.remodel }}
        </span>
        <span v-if="slot.rank > 0" class="shrink-0 text-[10px] font-bold text-rank">
          {{ slot.rank >= 7 ? '>>' : `>${slot.rank}` }}
        </span>
        <template v-if="slot.isPlane && slot.slotMax > 0">
          <div class="hidden h-1 w-8 shrink-0 overflow-hidden rounded-full bg-subtle sm:block">
            <div
              class="h-full bg-accent/80"
              :style="{ width: `${Math.min(100, (slot.slotSize / slot.slotMax) * 100)}%` }"
            ></div>
          </div>
          <span class="w-5 shrink-0 text-right font-mono text-[10px] text-text-secondary tabular-nums">
            {{ slot.slotSize }}
          </span>
        </template>
        <span
          v-if="calcSlotAirPower(slot) > 0"
          class="w-6 shrink-0 text-right font-mono text-[10px] text-text-muted tabular-nums"
        >
          {{ calcSlotAirPower(slot) }}
        </span>
      </div>

      <!-- Ex Slot -->
      <div
        v-if="props.ship.exSlot"
        class="density-row flex items-center gap-1.5 bg-subtle/40 px-1 text-text-secondary"
      >
        <img :src="assetUrl(`img/type/icon${props.ship.exSlot.iconId}.png`)" alt="" class="h-3.5 w-3.5 shrink-0 object-contain opacity-90" />
        <span class="shrink-0 rounded bg-border-subtle px-1 text-[9px] font-semibold text-text-muted">増</span>
        <span class="min-w-0 flex-1 truncate">{{ props.ship.exSlot.name }}</span>
        <span v-if="props.ship.exSlot.remodel > 0" class="shrink-0 text-[10px] font-medium text-remodel tabular-nums">
          ★{{ props.ship.exSlot.remodel }}
        </span>
      </div>
    </div>
  </article>
</template>
