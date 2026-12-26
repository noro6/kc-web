<script setup lang="ts">
import { useUiStore } from '@/stores/ui';
import PocResultSummary from '@/components/poc/PocResultSummary.vue';
import PocAirbaseSection from '@/components/poc/PocAirbaseSection.vue';
import PocFleetSection from '@/components/poc/PocFleetSection.vue';
import PocEnemySection from '@/components/poc/PocEnemySection.vue';

const ui = useUiStore();
</script>

<template>
  <div class="flex flex-col density-gap p-2.5 sm:p-3">
    <!-- PoC Preset switcher (sidebar now shows real SaveData tree) -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5">
      <div class="flex flex-wrap items-center gap-1">
        <span class="mr-1 text-[11px] font-medium text-text-secondary">PoC サンプル:</span>
        <button
          v-for="preset in ui.presets"
          :key="preset.id"
          type="button"
          :class="[
            'inline-flex h-6 cursor-pointer items-center gap-1 rounded border px-2 text-[10px] font-medium transition-colors',
            ui.activePresetId === preset.id
              ? 'border-accent bg-accent-soft text-text-primary'
              : 'border-border-subtle bg-elevated text-text-muted hover:border-border-strong hover:text-text-primary',
          ]"
          @click="ui.selectPreset(preset.id)"
        >
          <span>{{ preset.name }}</span>
          <span class="text-[9px] tabular-nums opacity-75">{{ preset.mapLabel }}</span>
        </button>
      </div>
    </div>

    <!-- Top result summary -->
    <PocResultSummary />

    <!-- Main workspace grid: Airbase + Fleet on left, Enemy on right (xl+) -->
    <div class="grid grid-cols-1 density-gap lg:grid-cols-12">
      <div class="flex min-w-0 flex-col density-gap lg:col-span-8 xl:col-span-9">
        <PocAirbaseSection />
        <PocFleetSection />
      </div>
      <div class="flex min-w-0 flex-col density-gap lg:col-span-4 xl:col-span-3">
        <PocEnemySection />
      </div>
    </div>
  </div>
</template>
