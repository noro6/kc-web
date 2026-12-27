<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, toRef, watch } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { useI18n } from 'vue-i18n';
import IconCamera from '~icons/mdi/camera';
import IconCrosshairs from '~icons/mdi/crosshairs';
import IconMinus from '~icons/mdi/minus';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconUnfoldLessHorizontal from '~icons/mdi/unfold-less-horizontal';
import IconUnfoldMoreHorizontal from '~icons/mdi/unfold-more-horizontal';
import type AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CommonCalc from '@/classes/commonCalc';
import { AB_MODE } from '@/classes/const';
import Convert from '@/classes/convert';
import BattleInfo from '@/classes/enemy/battleInfo';
import EnemyFleet from '@/classes/enemy/enemyFleet';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import {
  adjustEnemyFleetFormationForUnion,
  buildBattleRouteInfo,
  getEnemyCellIconPath,
  isBossCell,
  isOnlyOnceBossBattle,
  replaceEnemyInFleet,
} from '@/composables/enemyMutations';
import { captureElement } from '@/lib/captureElement';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import AirbaseTargetDialog from '@/components/airbase/AirbaseTargetDialog.vue';
import { UiBadge, UiButton, UiCard, UiSelect, UiTooltip } from '@/components/ui';
import EnemyDetailDialog from './EnemyDetailDialog.vue';
import EnemyFleetCard from './EnemyFleetCard.vue';
import EnemyPickerDialog from './EnemyPickerDialog.vue';
import WorldPickerDialog from './WorldPickerDialog.vue';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const captureRef = ref<HTMLElement | null>(null);
const capturing = ref(false);
const alertAirbaseTarget = ref(false);
const collapsedIndices = ref<Set<number>>(new Set());

// Dialog states
const worldPickerOpen = ref(false);
const worldContinuousMode = ref(false);
const worldTargetIndex = ref(0);
const enemyPickerOpen = ref(false);
const enemyTarget = ref<[number, number]>([0, 0]);
const detailOpen = ref(false);
const detailFleet = shallowRef<EnemyFleet | null>(null);
const targetDialogOpen = ref(false);

// 計算結果が書き戻されるインスタンスを確実に再評価するため getter toRef を使用
const battleInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo;
});
const airbaseInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.airbaseInfo;
});
const fleetInfo = toRef(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.fleetInfo;
});
const mainBattleIndex = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.mainBattle;
});
const isDefense = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.isDefense;
});

const battleCountOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

const routeInfo = computed(() => buildBattleRouteInfo(battleInfo.value, masterStore.maps));
const onlyOnceBattle = computed(() => isOnlyOnceBossBattle(battleInfo.value, masterStore.maps, isDefense.value));
const existsBattleAirbase = computed(() => airbaseInfo.value.airbases.some((v) => v.mode === AB_MODE.BATTLE));

const dispatchedAirbasesByBattle = computed<{ index: number; waves: number }[][]>(() => {
  const result: { index: number; waves: number }[][] = battleInfo.value.fleets.map(() => []);
  airbaseInfo.value.airbases.forEach((ab, abIdx) => {
    if (ab.mode !== AB_MODE.BATTLE || !ab.items.some((it) => it.data.id > 0)) return;
    const waveCounts = new Map<number, number>();
    ab.battleTarget.forEach((target) => {
      if (target >= 0 && target < result.length) {
        waveCounts.set(target, (waveCounts.get(target) ?? 0) + 1);
      }
    });
    waveCounts.forEach((waves, battleIdx) => {
      result[battleIdx].push({ index: abIdx, waves });
    });
  });
  return result;
});

const allCollapsed = computed(() => (
  battleInfo.value.fleets.length > 0
  && battleInfo.value.fleets.every((_, idx) => collapsedIndices.value.has(idx))
));

function isFleetCollapsed(index: number): boolean {
  return collapsedIndices.value.has(index);
}

function toggleFleetCollapsed(index: number): void {
  const next = new Set(collapsedIndices.value);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  collapsedIndices.value = next;
}

function toggleCollapseAll(): void {
  if (allCollapsed.value) {
    collapsedIndices.value = new Set();
  } else {
    collapsedIndices.value = new Set(battleInfo.value.fleets.map((_, idx) => idx));
  }
}

watch(
  () => saveDataStore.mainDeckId,
  () => {
    collapsedIndices.value = new Set();
  },
);

watch(
  () => battleInfo.value.fleets.length,
  (len) => {
    if (collapsedIndices.value.size === 0) return;
    let changed = false;
    const next = new Set<number>();
    collapsedIndices.value.forEach((idx) => {
      if (idx < len) next.add(idx);
      else changed = true;
    });
    if (changed) collapsedIndices.value = next;
  },
);

async function handleRouteNodeClick(idx: number): Promise<void> {
  if (battleInfo.value.fleets.length > 1) {
    airCalcStore.setMainBattle(idx);
  }
  if (collapsedIndices.value.has(idx)) {
    const next = new Set(collapsedIndices.value);
    next.delete(idx);
    collapsedIndices.value = next;
    await nextTick();
  }
  const el = captureRef.value?.querySelector(`[data-battle-index="${idx}"]`);
  el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

const defenseAirPowerBorders = computed(() => (
  isDefense.value ? CommonCalc.getAirStatusBorder(battleInfo.value.airRaidFleet.airbaseAirPower) : []
));

const borderItems = [
  { labelKey: 'Common.確保', colorClass: 'border-air-as-plus/40 bg-air-as-plus/10 text-air-as-plus' },
  { labelKey: 'Common.優勢', colorClass: 'border-air-as/40 bg-air-as/10 text-air-as' },
  { labelKey: 'Common.拮抗', colorClass: 'border-air-ap/40 bg-air-ap/10 text-air-ap' },
  { labelKey: 'Common.劣勢', colorClass: 'border-air-ad/40 bg-air-ad/10 text-air-ad' },
];

const draggableFleets = computed<EnemyFleet[]>({
  get: () => battleInfo.value.fleets,
  set: (next) => {
    if (collapsedIndices.value.size > 0) {
      const prev = battleInfo.value.fleets;
      const usedOldIndices = new Set<number>();
      const remapped = new Set<number>();
      next.forEach((fleet, newIdx) => {
        const oldIdx = prev.findIndex((item, i) => item === fleet && !usedOldIndices.has(i));
        if (oldIdx >= 0) {
          usedOldIndices.add(oldIdx);
          if (collapsedIndices.value.has(oldIdx)) remapped.add(newIdx);
        }
      });
      collapsedIndices.value = remapped;
    }
    void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, fleets: next }));
  },
});

function handleBattleCountChange(val: string): void {
  const count = Number(val);
  void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, battleCount: count }));
}

function handleUpdateFleetAt(index: number, nextFleet: EnemyFleet): void {
  if (isDefense.value) {
    void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, airRaidFleet: nextFleet }));
    return;
  }
  const fleets = battleInfo.value.fleets.slice();
  fleets[index] = nextFleet;
  void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, fleets }));
}

function handleResetAll(): void {
  collapsedIndices.value = new Set();
  if (isDefense.value) {
    void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, airRaidFleet: new EnemyFleet() }));
  } else {
    void airCalcStore.updateBattle(new BattleInfo({ info: battleInfo.value, fleets: [], battleCount: 1 }));
  }
}

function openWorldContinuous(): void {
  worldContinuousMode.value = true;
  worldTargetIndex.value = 0;
  worldPickerOpen.value = true;
}

function openWorldSingle(index: number): void {
  worldContinuousMode.value = false;
  worldTargetIndex.value = index;
  worldPickerOpen.value = true;
}

function openEnemyPicker(fleetIndex: number, enemyIndex: number): void {
  enemyTarget.value = [fleetIndex, enemyIndex];
  enemyPickerOpen.value = true;
}

function handleSelectEnemyMaster(master: EnemyMaster): void {
  const [fleetIndex, enemyIndex] = enemyTarget.value;
  const resolved = masterStore.enemies.find((v) => v.id === master.id) ?? master;
  const targetFleet = isDefense.value ? battleInfo.value.airRaidFleet : battleInfo.value.fleets[fleetIndex];
  if (!targetFleet) return;
  const updated = replaceEnemyInFleet(targetFleet, enemyIndex, resolved, masterStore.items);
  handleUpdateFleetAt(fleetIndex, updated);
}

function handleWorldSelectAirRaid(fleet: EnemyFleet): void {
  void airCalcStore.updateBattle(
    new BattleInfo({ info: battleInfo.value, airRaidFleet: fleet }),
    { setDefense: true },
  );
}

function handleWorldSelectSingle(fleet: EnemyFleet): void {
  const adjusted = adjustEnemyFleetFormationForUnion(fleet, fleetInfo.value.mainFleet.isUnion);
  handleUpdateFleetAt(worldTargetIndex.value, adjusted);
}

function handleWorldCommitContinuous(fleets: EnemyFleet[]): void {
  if (!fleets.length) return;
  collapsedIndices.value = new Set();
  const prevBattleCount = battleInfo.value.battleCount;
  const adjusted = fleets.map((f) => adjustEnemyFleetFormationForUnion(f, fleetInfo.value.mainFleet.isUnion));
  const nextCount = adjusted.length;
  void airCalcStore.updateBattle(
    new BattleInfo({ info: battleInfo.value, fleets: adjusted, battleCount: nextCount }),
  );
  if (nextCount > 1 && prevBattleCount !== nextCount && existsBattleAirbase.value) {
    alertAirbaseTarget.value = true;
  }
}

function handleAirbaseTargetUpdate(next: AirbaseInfo): void {
  alertAirbaseTarget.value = false;
  void airCalcStore.updateAirbase(next);
}

async function captureEnemies(): Promise<void> {
  if (!captureRef.value) return;
  capturing.value = true;
  await nextTick();
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  try {
    const canvas = await captureElement(captureRef.value);
    const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpg';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `enemy_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
    link.click();
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.エラーが発生しました。'), 'error');
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconCrosshairs class="h-3.5 w-3.5 text-status-danger" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Enemies.敵艦隊') }}</h3>
        <UiBadge variant="neutral" size="xs">
          {{ isDefense ? t('Airbase.防空') : String(battleInfo.fleets.length) }}
        </UiBadge>
      </div>
    </template>

    <template #actions>
      <div class="flex items-center gap-0.5">
        <UiTooltip
          v-if="!isDefense && battleInfo.fleets.length > 1"
          :text="allCollapsed ? t('UI.全て展開') : t('UI.全て折りたたむ')"
          side="bottom"
        >
          <UiButton variant="ghost" size="icon" @click="toggleCollapseAll">
            <IconUnfoldMoreHorizontal v-if="allCollapsed" class="h-4 w-4" />
            <IconUnfoldLessHorizontal v-else class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.リセット')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="handleResetAll">
            <IconTrashCanOutline class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.スクリーンショットを保存')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="captureEnemies">
            <IconCamera class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
      </div>
    </template>

    <div ref="captureRef" :class="capturing ? 'w-[72rem] bg-surface p-3' : '@container/section'">
      <!-- Controls -->
      <div v-if="!isDefense && !capturing" class="mb-2 flex flex-wrap items-center gap-1.5">
        <UiButton
          :variant="onlyOnceBattle ? 'secondary' : 'primary'"
          size="sm"
          :class="onlyOnceBattle ? 'border-status-warning/60 bg-status-warning-soft text-status-warning' : ''"
          @click="openWorldContinuous"
        >
          {{ t('Enemies.海域から一括入力') }}
        </UiButton>

        <UiTooltip
          :disabled="!alertAirbaseTarget"
          :text="t('Enemies.戦闘回数が変更されている可能性があります。派遣先を確認してください。')"
          side="bottom"
          class="max-w-xs p-2 text-[11px]"
        >
          <UiButton
            variant="secondary"
            size="sm"
            :disabled="battleInfo.battleCount <= 1 && !existsBattleAirbase"
            :class="alertAirbaseTarget
              ? 'border-status-danger bg-status-danger-soft text-status-danger'
              : 'border-status-success/50 text-status-success'"
            @click="targetDialogOpen = true"
          >
            {{ t('Airbase.基地派遣先設定') }}
          </UiButton>
        </UiTooltip>

        <div class="ml-auto flex items-center gap-1.5 text-xs">
          <span class="shrink-0 text-[11px] text-text-muted">{{ t('Enemies.戦闘回数') }}</span>
          <div class="w-16">
            <UiSelect
              :model-value="String(battleInfo.battleCount)"
              :options="battleCountOptions"
              class="h-7 text-xs"
              @update:model-value="handleBattleCountChange"
            />
          </div>
        </div>
      </div>

      <!-- Route text / interactive route chips -->
      <div
        v-if="!isDefense && routeInfo && !capturing"
        class="mb-2 flex flex-wrap items-center gap-1 rounded-md border border-border-subtle bg-subtle/35 px-2 py-1.5 text-xs"
      >
        <span class="mr-0.5 shrink-0 text-[11px] text-text-muted">{{ t('Enemies.航路') }}</span>
        <span
          v-if="routeInfo.mapLabel"
          class="mr-0.5 shrink-0 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-text-primary tabular-nums"
        >
          {{ routeInfo.mapLabel }}
        </span>
        <template v-for="(node, idx) in routeInfo.nodes" :key="idx">
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] transition-colors"
            :class="battleInfo.fleets.length > 1 && idx === mainBattleIndex
              ? 'border-accent bg-accent-soft font-semibold text-text-primary'
              : node.isBoss
                ? 'border-status-danger/40 bg-status-danger-soft/30 text-text-primary hover:border-status-danger'
                : 'border-border-subtle bg-surface/80 text-text-secondary hover:border-border-strong hover:text-text-primary'"
            @click="handleRouteNodeClick(idx)"
          >
            <img
              :src="assetUrl(node.iconPath)"
              alt=""
              class="h-3.5 w-auto max-w-[22px] shrink-0 object-contain"
            />
            <span>{{ node.nodeName }}</span>
          </button>
          <span v-if="idx < routeInfo.nodes.length - 1" class="text-[10px] text-text-muted">→</span>
        </template>
      </div>
      <div v-else-if="!isDefense && routeInfo && capturing" class="mb-2 flex flex-wrap items-center gap-x-1 gap-y-1 px-0.5 text-xs">
        <span class="mr-0.5 shrink-0 text-text-muted">{{ t('Enemies.航路') }}</span>
        <span v-if="routeInfo.mapLabel" class="mr-0.5 shrink-0 font-medium text-text-primary">
          {{ routeInfo.mapLabel }} :
        </span>
        <span
          v-for="(node, idx) in routeInfo.nodes"
          :key="idx"
          class="inline-flex items-center gap-0.5 whitespace-nowrap"
        >
          <img
            :src="assetUrl(node.iconPath)"
            alt=""
            class="h-3.5 w-auto max-w-[22px] shrink-0 object-contain"
          />
          <span class="font-medium text-text-primary">{{ node.nodeName }}</span>
          <span v-if="idx < routeInfo.nodes.length - 1" class="ml-0.5 text-text-muted">→</span>
        </span>
      </div>

      <!-- Single boss battle warning -->
      <div
        v-if="onlyOnceBattle && !capturing"
        class="mb-2 rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1.5 text-[11px] text-status-warning"
      >
        {{ t('Enemies.本当に戦闘は1戦だけですか？意図せずこのエラーが出ている場合は、経由する道中の敵編成を全て入力してください。') }}
      </div>

      <!-- Defense air power borders -->
      <div v-if="isDefense" class="mb-2 flex flex-wrap gap-1 tabular-nums">
        <span
          v-for="(item, k) in borderItems"
          :key="k"
          class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px]"
          :class="item.colorClass"
        >
          <span>{{ t(item.labelKey) }}</span>
          <strong class="font-semibold">{{ defenseAirPowerBorders[k] ?? 0 }}</strong>
        </span>
      </div>

      <!-- Fleet cards -->
      <VueDraggable
        v-if="!isDefense"
        v-model="draggableFleets"
        handle=".enemy-fleet-drag-handle"
        :animation="150"
        :class="capturing ? 'grid grid-cols-4 items-start gap-2' : 'grid grid-cols-1 items-start gap-2 @[460px]/section:grid-cols-2 @[720px]/section:grid-cols-3 @[980px]/section:grid-cols-4'"
      >
        <EnemyFleetCard
          v-for="(fleet, idx) in draggableFleets"
          :key="idx"
          :data-battle-index="idx"
          :class="!capturing && fleet.isUnion && !isFleetCollapsed(idx) ? '@[460px]/section:col-span-2' : ''"
          :fleet="fleet"
          :index="idx"
          :cell-icon-path="getEnemyCellIconPath(fleet, masterStore.maps, false)"
          :is-boss="isBossCell(fleet, masterStore.maps)"
          :dispatched-airbases="dispatchedAirbasesByBattle[idx] ?? []"
          :is-main-battle="battleInfo.fleets.length > 1 && idx === mainBattleIndex"
          :show-main-battle-selector="battleInfo.fleets.length > 1"
          :capturing="capturing"
          :collapsed="isFleetCollapsed(idx)"
          @update:fleet="(next) => handleUpdateFleetAt(idx, next)"
          @select-world="openWorldSingle"
          @select-enemy="openEnemyPicker"
          @open-detail="(f) => { detailFleet = f; detailOpen = true; }"
          @select-main-battle="(i) => airCalcStore.setMainBattle(i)"
          @open-airbase-target="targetDialogOpen = true"
          @toggle-collapse="toggleFleetCollapsed(idx)"
        />
      </VueDraggable>

      <div v-else class="grid grid-cols-1 gap-2">
        <EnemyFleetCard
          :fleet="battleInfo.airRaidFleet"
          :index="0"
          :cell-icon-path="getEnemyCellIconPath(battleInfo.airRaidFleet, masterStore.maps, true)"
          is-defense
          :capturing="capturing"
          @update:fleet="(next) => handleUpdateFleetAt(0, next)"
          @select-world="openWorldSingle"
          @select-enemy="openEnemyPicker"
          @open-detail="(f) => { detailFleet = f; detailOpen = true; }"
        />
      </div>
    </div>

    <WorldPickerDialog
      v-model:open="worldPickerOpen"
      :continuous-mode="worldContinuousMode"
      @select-single="handleWorldSelectSingle"
      @commit-continuous="handleWorldCommitContinuous"
      @select-air-raid="handleWorldSelectAirRaid"
    />

    <EnemyPickerDialog
      v-model:open="enemyPickerOpen"
      @select="handleSelectEnemyMaster"
    />

    <EnemyDetailDialog
      v-model:open="detailOpen"
      :fleet="detailFleet"
    />

    <AirbaseTargetDialog
      v-model:open="targetDialogOpen"
      :airbase-info="airbaseInfo"
      :battle-info="battleInfo"
      @update="handleAirbaseTargetUpdate"
    />
  </UiCard>
</template>
