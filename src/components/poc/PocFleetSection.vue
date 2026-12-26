<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import IconAnchor from '~icons/mdi/anchor';
import { calcShipAirPower } from '@/data/pocSampleData';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiCard, UiDrawer, UiSlider, UiTabs, UiTabsList, UiTabsTrigger } from '@/components/ui';
import PocShipCard from './PocShipCard.vue';

const ui = useUiStore();

const hasFleet2 = computed(() => ui.activePreset.fleet2.length > 0);
const fleet1Air = computed(() => ui.activePreset.fleet1.reduce((sum, s) => sum + calcShipAirPower(s), 0));
const fleet2Air = computed(() => ui.activePreset.fleet2.reduce((sum, s) => sum + calcShipAirPower(s), 0));

const showFleet1 = computed(() => !hasFleet2.value || ui.activeFleetTab === 'both' || ui.activeFleetTab === 'fleet1');
const showFleet2 = computed(() => hasFleet2.value && (ui.activeFleetTab === 'both' || ui.activeFleetTab === 'fleet2'));

const editorOpen = computed({
  get: () => ui.editingShip !== null,
  set: (val: boolean) => {
    if (!val) ui.closeShipEditor();
  },
});

const lastEditingShip = ref(ui.editingShip);
watch(
  () => ui.editingShip,
  (ship) => {
    if (ship) lastEditingShip.value = ship;
  },
  { immediate: true },
);
const activeShip = computed(() => ui.editingShip ?? lastEditingShip.value);
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-2">
        <IconAnchor class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">自軍艦隊</h3>
        <UiBadge variant="neutral" size="xs">制空 {{ fleet1Air + fleet2Air }}</UiBadge>
      </div>
    </template>

    <template #actions>
      <div class="inline-flex h-7 items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
        <button
          type="button"
          class="inline-flex h-full cursor-pointer items-center rounded px-2 text-[11px] font-medium transition-colors"
          :class="ui.shipBannerStyle === 'remodel' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
          @click="ui.shipBannerStyle = 'remodel'"
        >
          リモデル
        </button>
        <button
          type="button"
          class="inline-flex h-full cursor-pointer items-center rounded px-2 text-[11px] font-medium transition-colors"
          :class="ui.shipBannerStyle === 'banner' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
          @click="ui.shipBannerStyle = 'banner'"
        >
          従来
        </button>
      </div>
      <UiTabs v-if="hasFleet2" v-model="ui.activeFleetTab" class="gap-0">
        <UiTabsList class="h-7">
          <UiTabsTrigger value="both" class="px-2 text-[11px]">並列表示</UiTabsTrigger>
          <UiTabsTrigger value="fleet1" class="px-2 text-[11px]">第1</UiTabsTrigger>
          <UiTabsTrigger value="fleet2" class="px-2 text-[11px]">第2</UiTabsTrigger>
        </UiTabsList>
      </UiTabs>
    </template>

    <div
      :class="[
        'grid gap-2.5',
        showFleet1 && showFleet2 ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1',
      ]"
    >
      <!-- Fleet 1 -->
      <div v-if="showFleet1" class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between px-0.5 text-[11px]">
          <span class="font-semibold text-text-secondary">第 1 艦隊</span>
          <span class="text-text-muted tabular-nums">制空 {{ fleet1Air }}</span>
        </div>
        <div class="grid grid-cols-1 gap-1.5 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          <PocShipCard
            v-for="ship in ui.activePreset.fleet1"
            :key="ship.id"
            :ship="ship"
            :banner-style="ui.shipBannerStyle"
            @edit="ui.openShipEditor"
          />
        </div>
      </div>

      <!-- Fleet 2 -->
      <div v-if="showFleet2" class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between px-0.5 text-[11px]">
          <span class="font-semibold text-text-secondary">第 2 艦隊（護衛）</span>
          <span class="text-text-muted tabular-nums">制空 {{ fleet2Air }}</span>
        </div>
        <div class="grid grid-cols-1 gap-1.5 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          <PocShipCard
            v-for="ship in ui.activePreset.fleet2"
            :key="ship.id"
            :ship="ship"
            :banner-style="ui.shipBannerStyle"
            @edit="ui.openShipEditor"
          />
        </div>
      </div>
    </div>
  </UiCard>

  <!-- Ship Quick Edit Drawer -->
  <UiDrawer
    v-model:open="editorOpen"
    :title="activeShip ? `${activeShip.name} クイック編集` : '艦娘編集'"
    description="スライダー変更が制空サマリーへ即座に反映されます"
  >
    <div v-if="activeShip" class="flex flex-col gap-4">
      <div class="rounded-lg border border-border-subtle bg-elevated p-3">
        <div class="mb-1 flex items-center justify-between text-xs">
          <span class="font-medium text-text-secondary">艦娘 Lv</span>
          <span class="font-semibold text-text-primary tabular-nums">Lv.{{ activeShip.level }}</span>
        </div>
        <UiSlider
          :model-value="[activeShip.level]"
          :min="1"
          :max="185"
          @update:model-value="(val) => ui.updateEditingShipLevel(val[0])"
        />
      </div>

      <div class="flex flex-col gap-2">
        <h4 class="text-xs font-semibold text-text-primary">装備スロット改修・熟練度</h4>
        <div
          v-for="(slot, idx) in activeShip.slots"
          :key="slot.id"
          class="rounded-lg border border-border-subtle bg-elevated p-2.5"
        >
          <div class="mb-2 flex items-center justify-between gap-2 text-xs">
            <span class="truncate font-medium text-text-primary">{{ slot.name }}</span>
            <span class="shrink-0 text-[10px] text-text-muted tabular-nums">
              ★{{ slot.remodel }} / 熟練{{ slot.rank }}
            </span>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <div class="mb-0.5 text-[10px] text-text-muted">改修値 (★0〜10)</div>
              <UiSlider
                :model-value="[slot.remodel]"
                :min="0"
                :max="10"
                @update:model-value="(val) => ui.updateEditingSlotRemodel(idx, val[0])"
              />
            </div>
            <div>
              <div class="mb-0.5 text-[10px] text-text-muted">熟練度 (0〜7)</div>
              <UiSlider
                :model-value="[slot.rank]"
                :min="0"
                :max="7"
                :disabled="!slot.isPlane"
                @update:model-value="(val) => ui.updateEditingSlotRank(idx, val[0])"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiDrawer>
</template>
