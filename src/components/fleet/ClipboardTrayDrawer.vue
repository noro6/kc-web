<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconClose from '~icons/mdi/close';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Airbase from '@/classes/airbase/airbase';
import type Fleet from '@/classes/fleet/fleet';
import type Ship from '@/classes/fleet/ship';
import { useClipboardTrayActions } from '@/composables/useClipboardTrayActions';
import { useShipDrag } from '@/composables/useShipDrag';
import { useAirbaseClipboardStore } from '@/stores/airbaseClipboard';
import { useClipboardTrayStore } from '@/stores/clipboardTray';
import { useFleetClipboardStore } from '@/stores/fleetClipboard';
import { useSaveDataStore } from '@/stores/saveData';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import AirbaseClipboardTabContent from '@/components/airbase/AirbaseClipboardTabContent.vue';
import { UiButton, UiDrawer } from '@/components/ui';
import FleetClipboardTabContent from './FleetClipboardTabContent.vue';
import ShipClipboardTabContent from './ShipClipboardTabContent.vue';

const { t } = useI18n();
const trayStore = useClipboardTrayStore();
const shipClipboardStore = useShipClipboardStore();
const fleetClipboardStore = useFleetClipboardStore();
const airbaseClipboardStore = useAirbaseClipboardStore();
const saveDataStore = useSaveDataStore();
const shipDrag = useShipDrag();
const actions = useClipboardTrayActions();

const isMobile = ref(false);
const dragOverTray = ref(false);
let dragDepth = 0;

function syncViewport(): void {
  if (typeof window === 'undefined') return;
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  syncViewport();
  window.addEventListener('resize', syncViewport);
});

// 対象枠は位置で保持しているため、別の編成の同じ位置を上書きしないよう編成が変わったら解除する
watch(() => saveDataStore.mainDeckId, () => trayStore.clearTargets());

onBeforeUnmount(() => {
  trayStore.clearTargets();
  window.removeEventListener('resize', syncViewport);
});

function handleDeployShip(ship: Ship): void {
  actions.deployShipFromClipboard(ship);
  if (isMobile.value) {
    trayStore.closeDrawer();
  }
}

function handleDeployFleet(fleet: Fleet): void {
  actions.deployFleetFromClipboard(fleet);
  if (isMobile.value) {
    trayStore.closeDrawer();
  }
}

function handleDeployNewFleet(fleet: Fleet): void {
  actions.deployNewFleetFromClipboard(fleet);
  if (isMobile.value) {
    trayStore.closeDrawer();
  }
}

function handleDeployAirbase(airbase: Airbase): void {
  actions.deployAirbaseFromClipboard(airbase);
  if (isMobile.value) {
    trayStore.closeDrawer();
  }
}

function onTrayDragEnter(e: DragEvent): void {
  if (!shipDrag.canDropActiveToClipboard.value) return;
  dragDepth += 1;
  dragOverTray.value = true;
  e.preventDefault();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'copy';
  }
}

function onTrayDragOver(e: DragEvent): void {
  if (!shipDrag.canDropActiveToClipboard.value) return;
  e.preventDefault();
  dragOverTray.value = true;
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = 'copy';
  }
}

function onTrayDragLeave(): void {
  if (!shipDrag.canDropActiveToClipboard.value) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dragOverTray.value = false;
}

function onTrayDrop(e: DragEvent): void {
  dragDepth = 0;
  dragOverTray.value = false;
  if (!shipDrag.canDropActiveToClipboard.value) return;
  e.preventDefault();
  shipDrag.consumeDropToClipboard((ship) => {
    trayStore.setActiveTab('ship');
    actions.addShipToClipboard(ship);
  });
}

function isCurrentTabResetDisabled(): boolean {
  if (trayStore.activeTab === 'ship') return !shipClipboardStore.hasUnpinned;
  if (trayStore.activeTab === 'fleet') return !fleetClipboardStore.hasUnpinned;
  return !airbaseClipboardStore.hasUnpinned;
}

function clearCurrentTabUnpinned(): void {
  if (trayStore.activeTab === 'ship') {
    shipClipboardStore.clearUnpinned();
  } else if (trayStore.activeTab === 'fleet') {
    fleetClipboardStore.clearUnpinned();
  } else {
    airbaseClipboardStore.clearUnpinned();
  }
}
</script>

<template>
  <!-- PC: non-modal right slide tray (keeps fleet & airbases interactive behind it) -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition-transform duration-200 ease-out"
      leave-active-class="transition-transform duration-150 ease-in"
      enter-from-class="translate-x-full"
      leave-to-class="translate-x-full"
    >
      <aside
        v-if="!isMobile && trayStore.drawerOpen"
        class="fixed top-12 right-0 bottom-0 z-40 flex w-[min(94vw,26rem)] flex-col border-l border-border-strong bg-surface text-text-primary shadow-2xl"
        :class="[
          dragOverTray ? 'ring-2 ring-inset ring-accent' : '',
          shipDrag.canDropActiveToClipboard.value ? '[&>*]:pointer-events-none' : '',
        ]"
        @dragenter="onTrayDragEnter"
        @dragover="onTrayDragOver"
        @dragleave="onTrayDragLeave"
        @drop="onTrayDrop"
      >
        <header class="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <IconClipboardArrowDown class="h-4 w-4 shrink-0 text-accent" />
            <h2 class="truncate text-sm font-semibold text-text-primary">
              {{ t('Fleet.クリップボード') }}
            </h2>
          </div>

          <UiButton
            variant="ghost"
            size="icon"
            class="h-7 w-7"
            :title="t('Common.閉じる')"
            @click="trayStore.closeDrawer()"
          >
            <IconClose class="h-4 w-4" />
          </UiButton>
        </header>

        <!-- Unified tabs: Ship / Fleet / Airbase -->
        <div class="shrink-0 border-b border-border-subtle px-3 py-1.5">
          <div class="grid grid-cols-3 gap-1 rounded-md bg-subtle/70 p-0.5">
            <button
              type="button"
              class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
              :class="trayStore.activeTab === 'ship'
                ? 'bg-surface text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'"
              @click="trayStore.setActiveTab('ship')"
            >
              <span class="truncate">{{ t('Fleet.艦娘') }}</span>
              <span
                class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
                :class="trayStore.activeTab === 'ship'
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface/80 text-text-muted'"
              >
                {{ shipClipboardStore.count }}
              </span>
            </button>
            <button
              type="button"
              class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
              :class="trayStore.activeTab === 'fleet'
                ? 'bg-surface text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'"
              @click="trayStore.setActiveTab('fleet')"
            >
              <span class="truncate">{{ t('Fleet.艦隊') }}</span>
              <span
                class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
                :class="trayStore.activeTab === 'fleet'
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface/80 text-text-muted'"
              >
                {{ fleetClipboardStore.count }}
              </span>
            </button>
            <button
              type="button"
              class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
              :class="trayStore.activeTab === 'airbase'
                ? 'bg-surface text-text-primary shadow-xs'
                : 'text-text-secondary hover:text-text-primary'"
              @click="trayStore.setActiveTab('airbase')"
            >
              <span class="truncate">{{ t('UI.基地') }}</span>
              <span
                class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
                :class="trayStore.activeTab === 'airbase'
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface/80 text-text-muted'"
              >
                {{ airbaseClipboardStore.count }}
              </span>
            </button>
          </div>
        </div>

        <!-- Drop banner while dragging fleet ship -->
        <div
          v-if="shipDrag.canDropActiveToClipboard.value"
          class="mx-3 mt-2 flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-dashed px-2 py-2 text-[11px] font-medium transition-colors"
          :class="dragOverTray
            ? 'border-accent bg-accent-soft/45 text-accent'
            : 'border-border-strong bg-subtle/40 text-text-secondary'"
        >
          <IconClipboardArrowDown class="h-4 w-4" />
          <span>{{ t('UI.ここにドロップして追加') }}</span>
        </div>

        <ShipClipboardTabContent
          v-if="trayStore.activeTab === 'ship'"
          :target-ship="actions.trayTargetShip.value"
          :target-label="actions.trayTargetShipLabel.value"
          @deploy="handleDeployShip"
          @add-ship="(ship) => actions.addShipToClipboard(ship)"
        />
        <FleetClipboardTabContent
          v-else-if="trayStore.activeTab === 'fleet'"
          :target-fleet="actions.trayTargetFleet.value"
          :target-label="actions.trayTargetFleetLabel.value"
          :deploy-target-label="actions.deployFleetTargetLabel.value"
          :deploy-new-fleet-label="actions.deployNewFleetLabel.value"
          :deploy-new-fleet-title="actions.deployNewFleetTitle.value"
          :can-add-new-fleet="actions.canAddNewFleet.value"
          @deploy="handleDeployFleet"
          @deploy-new="handleDeployNewFleet"
          @add-target-fleet="actions.addTargetFleetToClipboard()"
          @import-deck-builder="(fleets) => actions.importDeckBuilderFleets(fleets)"
        />
        <AirbaseClipboardTabContent
          v-else
          :airbases="actions.airbases.value"
          :target-index="actions.resolvedAirbaseTargetIndex.value"
          :is-defense-mode="actions.isDefenseMode.value"
          :deploy-target-label="actions.airbaseDeployTargetLabel.value"
          @deploy="handleDeployAirbase"
          @add-airbase="(idx) => actions.addAirbaseToClipboard(idx)"
          @add-all="actions.addAllAirbasesToClipboard()"
          @import-deck-builder="(list) => actions.importDeckBuilderAirbases(list)"
        />
      </aside>
    </Transition>
  </Teleport>

  <!-- Mobile: bottom sheet drawer -->
  <UiDrawer
    v-if="isMobile"
    :open="trayStore.drawerOpen"
    side="bottom"
    :title="t('Fleet.クリップボード')"
    class="max-h-[85vh]"
    @update:open="(val) => { if (!val) trayStore.closeDrawer(); }"
  >
    <div class="mb-2 grid grid-cols-3 gap-1 rounded-md bg-subtle/70 p-0.5">
      <button
        type="button"
        class="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
        :class="trayStore.activeTab === 'ship'
          ? 'bg-surface text-text-primary shadow-xs'
          : 'text-text-secondary hover:text-text-primary'"
        @click="trayStore.setActiveTab('ship')"
      >
        <span class="truncate">{{ t('Fleet.艦娘') }}</span>
        <span
          class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
          :class="trayStore.activeTab === 'ship'
            ? 'bg-accent-soft text-accent'
            : 'bg-surface/80 text-text-muted'"
        >
          {{ shipClipboardStore.count }}
        </span>
      </button>
      <button
        type="button"
        class="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
        :class="trayStore.activeTab === 'fleet'
          ? 'bg-surface text-text-primary shadow-xs'
          : 'text-text-secondary hover:text-text-primary'"
        @click="trayStore.setActiveTab('fleet')"
      >
        <span class="truncate">{{ t('Fleet.艦隊') }}</span>
        <span
          class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
          :class="trayStore.activeTab === 'fleet'
            ? 'bg-accent-soft text-accent'
            : 'bg-surface/80 text-text-muted'"
        >
          {{ fleetClipboardStore.count }}
        </span>
      </button>
      <button
        type="button"
        class="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
        :class="trayStore.activeTab === 'airbase'
          ? 'bg-surface text-text-primary shadow-xs'
          : 'text-text-secondary hover:text-text-primary'"
        @click="trayStore.setActiveTab('airbase')"
      >
        <span class="truncate">{{ t('UI.基地') }}</span>
        <span
          class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
          :class="trayStore.activeTab === 'airbase'
            ? 'bg-accent-soft text-accent'
            : 'bg-surface/80 text-text-muted'"
        >
          {{ airbaseClipboardStore.count }}
        </span>
      </button>
    </div>

    <ShipClipboardTabContent
      v-if="trayStore.activeTab === 'ship'"
      is-mobile
      :target-ship="actions.trayTargetShip.value"
      :target-label="actions.trayTargetShipLabel.value"
      @deploy="handleDeployShip"
      @add-ship="(ship) => actions.addShipToClipboard(ship)"
    />
    <FleetClipboardTabContent
      v-else-if="trayStore.activeTab === 'fleet'"
      is-mobile
      :target-fleet="actions.trayTargetFleet.value"
      :target-label="actions.trayTargetFleetLabel.value"
      :deploy-target-label="actions.deployFleetTargetLabel.value"
      :deploy-new-fleet-label="actions.deployNewFleetLabel.value"
      :deploy-new-fleet-title="actions.deployNewFleetTitle.value"
      :can-add-new-fleet="actions.canAddNewFleet.value"
      @deploy="handleDeployFleet"
      @deploy-new="handleDeployNewFleet"
      @add-target-fleet="actions.addTargetFleetToClipboard()"
      @import-deck-builder="(fleets) => actions.importDeckBuilderFleets(fleets)"
    />
    <AirbaseClipboardTabContent
      v-else
      is-mobile
      :airbases="actions.airbases.value"
      :target-index="actions.resolvedAirbaseTargetIndex.value"
      :is-defense-mode="actions.isDefenseMode.value"
      :deploy-target-label="actions.airbaseDeployTargetLabel.value"
      @deploy="handleDeployAirbase"
      @add-airbase="(idx) => actions.addAirbaseToClipboard(idx)"
      @add-all="actions.addAllAirbasesToClipboard()"
      @import-deck-builder="(list) => actions.importDeckBuilderAirbases(list)"
    />

    <template #footer>
      <UiButton
        variant="danger"
        size="sm"
        :disabled="isCurrentTabResetDisabled()"
        @click="clearCurrentTabUnpinned"
      >
        <IconTrashCanOutline class="h-3.5 w-3.5" />
        <span>{{ t('Common.リセット') }}</span>
      </UiButton>
    </template>
  </UiDrawer>
</template>
