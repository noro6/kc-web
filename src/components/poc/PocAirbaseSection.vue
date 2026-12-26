<script setup lang="ts">
import IconAirplaneTakeoff from '~icons/mdi/airplane-takeoff';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import {
  AIRBASE_MODE_LABELS,
  AIRBASE_PLANE_POOL,
  calcAirbaseAirPower,
  calcAirbaseBauxiteCost,
  calcAirbaseRadius,
  calcSlotAirPower,
  type AirbaseMode,
} from '@/data/pocSampleData';
import { assetUrl } from '@/lib/utils';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiCard, UiPopover } from '@/components/ui';

const ui = useUiStore();
const modes: AirbaseMode[] = ['sortie', 'defense', 'evac', 'rest'];

function modeClass(current: AirbaseMode, target: AirbaseMode): string {
  if (current !== target) {
    return 'text-text-muted hover:bg-subtle hover:text-text-primary';
  }
  switch (target) {
    case 'sortie':
      return 'bg-status-danger-soft text-status-danger font-semibold';
    case 'defense':
      return 'bg-status-info-soft text-status-info font-semibold';
    case 'evac':
      return 'bg-status-warning-soft text-status-warning font-semibold';
    default:
      return 'bg-accent-soft text-text-primary font-semibold';
  }
}
</script>

<template>
  <UiCard v-if="ui.activePreset.airbases.length > 0" compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconAirplaneTakeoff class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">基地航空隊</h3>
        <UiBadge variant="neutral" size="xs">{{ ui.activePreset.airbases.length }} 隊</UiBadge>
      </div>
    </template>
    <template #actions>
      <span class="text-[10px] text-text-muted">機体行クリックで差し替え</span>
    </template>

    <div class="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
      <div
        v-for="unit in ui.activePreset.airbases"
        :key="unit.id"
        class="rounded-md border border-border-subtle bg-elevated/60 p-2"
      >
        <div class="mb-1.5 flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="truncate text-xs font-semibold text-text-primary">{{ unit.name }}</span>
            <span class="truncate text-[10px] text-text-muted">{{ unit.targetNode }}</span>
          </div>
          <div class="flex shrink-0 items-center gap-1 rounded border border-border-subtle bg-surface p-0.5">
            <button
              v-for="m in modes"
              :key="m"
              type="button"
              class="cursor-pointer rounded px-1.5 py-0.5 text-[10px] transition-colors"
              :class="modeClass(unit.mode, m)"
              @click="ui.setAirbaseMode(unit.id, m)"
            >
              {{ AIRBASE_MODE_LABELS[m] }}
            </button>
          </div>
        </div>

        <!-- Slots -->
        <div class="flex flex-col gap-0.5">
          <UiPopover
            v-for="(slot, idx) in unit.slots"
            :key="slot.id"
            align="start"
            class="w-64 p-1.5"
          >
            <template #trigger>
              <button
                type="button"
                class="density-row group flex w-full cursor-pointer items-center gap-1.5 rounded px-1.5 py-0.5 text-left transition-colors hover:bg-subtle"
              >
                <img
                  :src="assetUrl(`img/type/icon${slot.iconId}.png`)"
                  alt=""
                  class="h-4 w-4 shrink-0 object-contain"
                />
                <span class="min-w-0 flex-1 truncate text-text-primary">{{ slot.name }}</span>
                <span v-if="slot.remodel > 0" class="shrink-0 text-[10px] font-medium text-remodel tabular-nums">
                  ★{{ slot.remodel }}
                </span>
                <span v-if="slot.rank > 0" class="shrink-0 text-[10px] font-bold text-rank">
                  {{ slot.rank >= 7 ? '>>' : `>${slot.rank}` }}
                </span>
                <span class="w-5 shrink-0 text-right font-mono text-[10px] text-text-muted tabular-nums">
                  {{ slot.slotSize }}
                </span>
                <span class="w-6 shrink-0 text-right font-mono text-[10px] text-text-secondary tabular-nums">
                  {{ calcSlotAirPower(slot, true) }}
                </span>
                <IconSwapHorizontal class="h-3 w-3 shrink-0 text-text-muted opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            </template>

            <div class="flex flex-col gap-0.5">
              <div class="px-1.5 pb-1 text-[10px] font-semibold text-text-muted">機体差し替え（{{ unit.name }} #{{ idx + 1 }}）</div>
              <button
                v-for="plane in AIRBASE_PLANE_POOL"
                :key="plane.id"
                type="button"
                class="flex cursor-pointer items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[11px] transition-colors hover:bg-subtle"
                @click="ui.replaceAirbasePlane(unit.id, idx, plane.id)"
              >
                <span class="flex min-w-0 items-center gap-1.5">
                  <img :src="assetUrl(`img/type/icon${plane.iconId}.png`)" alt="" class="h-3.5 w-3.5 shrink-0" />
                  <span class="truncate text-text-primary">{{ plane.name }}</span>
                </span>
                <span class="shrink-0 font-mono text-[10px] text-text-muted tabular-nums">
                  対空{{ plane.antiAir }} / R{{ plane.radius }}
                </span>
              </button>
            </div>
          </UiPopover>
        </div>

        <!-- Footer stats -->
        <div class="mt-1.5 flex items-center justify-between border-t border-border-subtle pt-1 text-[10px] text-text-muted tabular-nums">
          <span>制空 <strong class="font-mono text-text-primary">{{ calcAirbaseAirPower(unit) }}</strong></span>
          <span>半径 <strong class="font-mono text-text-primary">{{ calcAirbaseRadius(unit) }}</strong></span>
          <span>コスト <strong class="font-mono text-text-primary">{{ calcAirbaseBauxiteCost(unit) }}</strong></span>
        </div>
      </div>
    </div>
  </UiCard>
</template>
