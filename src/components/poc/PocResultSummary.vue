<script setup lang="ts">
import { computed } from 'vue';
import IconChartBar from '~icons/mdi/chart-bar';
import IconShieldAirplane from '~icons/mdi/shield-airplane';
import IconCrosshairsGps from '~icons/mdi/crosshairs-gps';
import IconAlertCircleOutline from '~icons/mdi/alert-circle-outline';
import IconCompassOutline from '~icons/mdi/compass-outline';
import IconPackageVariantClosed from '~icons/mdi/package-variant-closed';
import IconInformationOutline from '~icons/mdi/information-outline';
import { FORMATION_OPTIONS } from '@/data/pocSampleData';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiCard, UiDrawer, UiSelect, UiSeparator } from '@/components/ui';

const ui = useUiStore();

const asPlusLine = computed(() => Math.ceil(ui.effectiveEnemyAirPower * 3));
const asLine = computed(() => Math.ceil(ui.effectiveEnemyAirPower * 1.5));
const apLine = computed(() => Math.floor((ui.effectiveEnemyAirPower * 2) / 3) + 1);

const probSegments = computed(() => {
  const p = ui.airProbabilities;
  return [
    { key: 'asPlus', label: 'AS+', value: p.asPlus, colorClass: 'bg-air-as-plus' },
    { key: 'as', label: 'AS', value: p.as, colorClass: 'bg-air-as' },
    { key: 'ap', label: 'AP', value: p.ap, colorClass: 'bg-air-ap' },
    { key: 'ad', label: 'AD', value: p.ad, colorClass: 'bg-air-ad' },
    { key: 'ai', label: 'AI', value: p.ai, colorClass: 'bg-air-ai' },
  ].filter((s) => s.value > 0);
});

const estimatedContact = computed(() => Math.min(98, 54 + Math.round(ui.activePreset.scoutScore * 0.25)));
const estimatedWipeRate = computed(() => {
  const base = Math.round(ui.activeNode.antiAirFactor * 16);
  return Math.max(0, base - Math.round(ui.maxAaCutInRate * 0.08));
});
</script>

<template>
  <UiCard compact class="border-border-strong/70">
    <template #header>
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <UiBadge variant="accent" size="sm">{{ ui.activePreset.mapLabel }}</UiBadge>
        <h2 class="truncate text-sm font-semibold text-text-primary">{{ ui.activePreset.name }}</h2>
        <UiBadge variant="neutral" size="xs">{{ ui.activePreset.fleetType }}</UiBadge>
        <UiBadge variant="neutral" size="xs">対象: {{ ui.activeNode.label }}</UiBadge>
      </div>
    </template>

    <template #actions>
      <div class="hidden w-48 sm:block">
        <UiSelect
          :model-value="ui.activePreset.formation"
          :options="FORMATION_OPTIONS"
          @update:model-value="ui.setFormation"
        />
      </div>
      <UiButton variant="secondary" size="sm" @click="ui.detailDrawerOpen = true">
        <IconChartBar class="h-3.5 w-3.5 text-accent" />
        <span>戦闘詳細内訳</span>
      </UiButton>
    </template>

    <!-- Primary row: Air State + Lines + KPI chips -->
    <div class="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2">
          <UiBadge :variant="ui.airState.variant" size="sm" class="px-2.5 py-1 text-xs">
            {{ ui.airState.code }} · {{ ui.airState.label }}
          </UiBadge>
          <div class="flex items-baseline gap-1 font-mono tabular-nums">
            <span class="text-xl font-bold leading-none text-text-primary">{{ ui.fleetAirPower }}</span>
            <span class="text-[11px] text-text-muted">/ 敵 {{ ui.effectiveEnemyAirPower }}</span>
            <span
              v-if="ui.airbaseSortieReduction > 0 && ui.activeNode.kind !== 'air-raid'"
              class="text-[10px] text-status-success"
            >
              (-{{ ui.airbaseSortieReduction }} 基地削り)
            </span>
          </div>
        </div>

        <UiSeparator orientation="vertical" class="hidden h-6 sm:block" />

        <div class="flex items-center gap-2 text-[11px] tabular-nums">
          <span class="text-text-muted">確保 <strong class="text-air-as-plus">{{ asPlusLine }}</strong></span>
          <span class="text-text-muted">優勢 <strong class="text-air-as">{{ asLine }}</strong></span>
          <span class="text-text-muted">均衡 <strong class="text-air-ap">{{ apLine }}</strong></span>
        </div>
      </div>

      <!-- KPI Chips -->
      <div class="flex flex-wrap items-center gap-1.5">
        <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] tabular-nums">
          <IconAlertCircleOutline class="h-3.5 w-3.5 text-status-warning" />
          <span class="text-text-muted">全滅率</span>
          <strong class="text-text-primary">{{ estimatedWipeRate }}%</strong>
        </div>
        <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] tabular-nums">
          <IconShieldAirplane class="h-3.5 w-3.5 text-status-info" />
          <span class="text-text-muted">対空CI</span>
          <strong class="text-text-primary">{{ ui.maxAaCutInRate }}%</strong>
        </div>
        <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] tabular-nums">
          <IconCrosshairsGps class="h-3.5 w-3.5 text-accent" />
          <span class="text-text-muted">触接率</span>
          <strong class="text-text-primary">{{ estimatedContact }}%</strong>
        </div>
        <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] tabular-nums">
          <IconPackageVariantClosed class="h-3.5 w-3.5 text-remodel" />
          <span class="text-text-muted">ボーキ</span>
          <strong class="text-text-primary">{{ ui.totalAirbaseBauxite }}</strong>
        </div>
        <div class="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] tabular-nums">
          <IconCompassOutline class="h-3.5 w-3.5 text-status-success" />
          <span class="text-text-muted">索敵</span>
          <strong class="text-text-primary">{{ ui.activePreset.scoutScore.toFixed(1) }}</strong>
        </div>
      </div>
    </div>

    <!-- Air state probability bar -->
    <div class="mt-2.5 flex items-center gap-2">
      <span class="shrink-0 text-[10px] font-medium text-text-muted">制空分布</span>
      <div class="flex h-2.5 flex-1 overflow-hidden rounded-full bg-subtle">
        <div
          v-for="seg in probSegments"
          :key="seg.key"
          :class="[seg.colorClass, 'h-full transition-all duration-200']"
          :style="{ width: `${seg.value}%` }"
          :title="`${seg.label}: ${seg.value}%`"
        ></div>
      </div>
      <div class="hidden shrink-0 items-center gap-2 text-[10px] font-medium tabular-nums sm:flex">
        <span v-for="seg in probSegments" :key="seg.key" class="flex items-center gap-1 text-text-secondary">
          <span :class="[seg.colorClass, 'h-2 w-2 rounded-full']"></span>
          <span>{{ seg.label }} {{ seg.value }}%</span>
        </span>
      </div>
    </div>
  </UiCard>

  <!-- Combat Detail Slide-over Drawer -->
  <UiDrawer
    v-model:open="ui.detailDrawerOpen"
    title="戦闘詳細内訳（PoC デモ）"
    :description="`${ui.activePreset.name} · ${ui.activeNode.label}`"
  >
    <div class="flex flex-col gap-3">
      <div class="flex items-start gap-2 rounded-md border border-status-info/30 bg-status-info-soft p-2.5 text-[11px] text-text-primary">
        <IconInformationOutline class="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-info" />
        <span>旧 <code class="font-mono">v-dialog</code> を Slide-over Drawer に置き換えた確認用 UI です。背面の一覧文脈を保ったまま内訳を参照できます。</span>
      </div>

      <div class="rounded-lg border border-border-subtle bg-elevated p-3">
        <h4 class="text-xs font-semibold text-text-primary">ノード別 制空推移</h4>
        <div class="mt-2 flex flex-col gap-1.5">
          <div
            v-for="node in ui.activePreset.nodes"
            :key="node.id"
            class="flex items-center justify-between rounded border border-border-subtle bg-surface px-2.5 py-1.5 text-xs tabular-nums"
          >
            <div class="flex items-center gap-2">
              <UiBadge :variant="node.kind === 'boss' ? 'danger' : node.kind === 'air-raid' ? 'warning' : 'neutral'" size="xs">
                {{ node.label }}
              </UiBadge>
              <span class="text-[11px] text-text-secondary">{{ node.enemyFormation }}</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-[11px] text-text-muted">敵制空 {{ node.enemyAirPower }}</span>
              <span class="text-[11px] text-text-muted">対空係数 {{ node.antiAirFactor.toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="rounded-lg border border-border-subtle bg-elevated p-3">
        <h4 class="text-xs font-semibold text-text-primary">艦別 対空 CI 判定</h4>
        <div class="mt-2 flex flex-col gap-1">
          <div
            v-for="ship in [...ui.activePreset.fleet1, ...ui.activePreset.fleet2]"
            :key="ship.id"
            class="flex items-center justify-between px-1 py-1 text-xs tabular-nums"
          >
            <span class="text-text-primary">{{ ship.name }}</span>
            <UiBadge :variant="ship.aaCutIn > 0 ? 'info' : 'neutral'" size="xs">
              {{ ship.aaCutIn > 0 ? `発動率 ${ship.aaCutIn}%` : '非発動' }}
            </UiBadge>
          </div>
        </div>
      </div>
    </div>
  </UiDrawer>
</template>
