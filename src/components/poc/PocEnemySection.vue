<script setup lang="ts">
import IconCrosshairs from '~icons/mdi/crosshairs';
import { assetUrl } from '@/lib/utils';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiCard } from '@/components/ui';

const ui = useUiStore();
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconCrosshairs class="h-3.5 w-3.5 text-status-danger" />
        <h3 class="text-xs font-semibold text-text-primary">出撃先・敵編成</h3>
        <UiBadge variant="neutral" size="xs">{{ ui.activePreset.mapLabel }}</UiBadge>
      </div>
    </template>

    <!-- Node timeline -->
    <div class="mb-2.5 flex flex-wrap items-center gap-1.5">
      <button
        v-for="node in ui.activePreset.nodes"
        :key="node.id"
        type="button"
        :class="[
          'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
          ui.activeNodeId === node.id
            ? 'border-accent bg-accent-soft text-text-primary shadow-xs'
            : 'border-border-subtle bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary',
        ]"
        @click="ui.selectNode(node.id)"
      >
        <span
          class="h-1.5 w-1.5 rounded-full"
          :class="node.kind === 'boss' ? 'bg-status-danger' : node.kind === 'air-raid' ? 'bg-status-warning' : 'bg-status-info'"
        ></span>
        <span>{{ node.label }}</span>
        <span class="font-mono text-[10px] text-text-muted tabular-nums">{{ node.enemyAirPower }}</span>
      </button>
    </div>

    <!-- Active node info -->
    <div class="mb-2 flex items-center justify-between rounded border border-border-subtle bg-subtle/60 px-2.5 py-1 text-[11px]">
      <span class="text-text-secondary">
        敵陣形: <strong class="text-text-primary">{{ ui.activeNode.enemyFormation }}</strong>
      </span>
      <span class="font-mono text-text-secondary tabular-nums">
        敵制空 <strong class="text-text-primary">{{ ui.activeNode.enemyAirPower }}</strong>
        <span v-if="ui.airbaseSortieReduction > 0 && ui.activeNode.kind !== 'air-raid'" class="ml-1 text-status-success">
          → {{ ui.effectiveEnemyAirPower }}
        </span>
      </span>
    </div>

    <!-- Enemy list -->
    <div class="flex flex-col gap-1.5">
      <div
        v-for="(enemy, idx) in ui.activeNode.enemies"
        :key="`${ui.activeNode.id}-${idx}`"
        class="flex items-center gap-2 overflow-hidden rounded-md border border-border-subtle bg-elevated/60 px-2 py-1.5"
      >
        <img
          :src="assetUrl(`img/ship/banner/${enemy.masterId}.png`)"
          :alt="enemy.name"
          class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
        />
        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
          <div class="flex min-w-0 items-center gap-1.5">
            <span class="min-w-0 flex-1 truncate text-xs font-medium text-text-primary">{{ enemy.name }}</span>
            <UiBadge v-if="enemy.airPower > 0" variant="danger" size="xs" class="shrink-0">{{ enemy.airPower }}</UiBadge>
          </div>
          <div class="flex flex-nowrap items-center gap-2 overflow-hidden whitespace-nowrap text-[10px] text-text-muted tabular-nums">
            <span>HP {{ enemy.hp }}</span>
            <span>装甲 {{ enemy.armor }}</span>
          </div>
        </div>
      </div>
    </div>
  </UiCard>
</template>
