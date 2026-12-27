<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { useI18n } from 'vue-i18n';
import IconDragHorizontalVariant from '~icons/mdi/drag-horizontal-variant';
import IconPlus from '~icons/mdi/plus';
import IconSortVariant from '~icons/mdi/sort-variant';
import IconSync from '~icons/mdi/sync';
import IconViewDashboardOutline from '~icons/mdi/view-dashboard-outline';
import IconViewSequentialOutline from '~icons/mdi/view-sequential-outline';
import type { AirCalcLayout } from '@/classes/siteSetting';
import { useItemSlotDrag } from '@/composables/useItemSlotDrag';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import AirbaseSection from '@/components/airbase/AirbaseSection.vue';
import CalcRemarksCard from '@/components/aircalc/CalcRemarksCard.vue';
import CalcResultSummary from '@/components/aircalc/CalcResultSummary.vue';
import SyncCurrentDataDialog from '@/components/aircalc/SyncCurrentDataDialog.vue';
import EditableEnemySection from '@/components/enemy/EditableEnemySection.vue';
import EnemySection from '@/components/enemy/EnemySection.vue';
import FleetSection from '@/components/fleet/FleetSection.vue';
import MainResultSection from '@/components/result/MainResultSection.vue';
import { UiButton, UiCard } from '@/components/ui';

type SectionId =
  | 'description-content'
  | 'airbase-content'
  | 'fleet-content'
  | 'enemy-content'
  | 'result-content';

const DEFAULT_ORDER: SectionId[] = [
  'description-content',
  'airbase-content',
  'fleet-content',
  'enemy-content',
  'result-content',
];

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const ui = useUiStore();
const itemDrag = useItemSlotDrag();

const syncDialogOpen = ref(false);
const sortMode = ref(false);
const sectionOrderList = ref<{ id: SectionId }[]>(DEFAULT_ORDER.map((id) => ({ id })));

const setting = computed(() => settingStore.setting);
const layout = computed<AirCalcLayout>(() => setting.value.airCalcLayout);
const isDefense = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.isDefense;
});

function buildOrderedIds(rawOrder: string[]): SectionId[] {
  const valid = new Set<string>(DEFAULT_ORDER);
  const result: SectionId[] = [];
  for (let i = 0; i < rawOrder.length; i += 1) {
    const id = rawOrder[i];
    if (valid.has(id) && !result.includes(id as SectionId)) {
      result.push(id as SectionId);
    }
  }
  for (let i = 0; i < DEFAULT_ORDER.length; i += 1) {
    if (!result.includes(DEFAULT_ORDER[i])) {
      result.push(DEFAULT_ORDER[i]);
    }
  }
  return result;
}

watch(
  () => setting.value.contentOrder,
  (order) => {
    if (!sortMode.value) {
      sectionOrderList.value = buildOrderedIds(order).map((id) => ({ id }));
    }
  },
  { immediate: true },
);

// マスタ読込完了・メイン編成切替・外部更新（他タブ同期や復元）を検知してロード
watch(
  () => [
    masterStore.completed,
    saveDataStore.mainDeckId,
    saveDataStore.mainDeck?.id,
    saveDataStore.externalDeckRevisions[saveDataStore.mainDeckId ?? ''],
  ] as const,
  () => {
    void airCalcStore.syncMainDeck();
  },
  { immediate: true },
);

const sectionMeta = computed<Record<SectionId, { label: string; minimized: boolean }>>(() => ({
  'description-content': { label: t('Home.補足情報'), minimized: setting.value.isMinimizedDescription },
  'airbase-content': { label: t('Airbase.基地航空隊'), minimized: setting.value.isMinimizedAirbase },
  'fleet-content': { label: t('Fleet.自艦隊'), minimized: setting.value.isMinimizedFleet },
  'enemy-content': { label: t('Enemies.敵艦隊'), minimized: setting.value.isMinimizedEnemy },
  'result-content': { label: t('Result.計算結果'), minimized: setting.value.isMinimizedResult },
}));

function setLayout(next: AirCalcLayout): void {
  if (sortMode.value) sortMode.value = false;
  void settingStore.setAirCalcLayout(next);
}

function setMinimized(id: SectionId, minimized: boolean): void {
  if (id === 'description-content') void settingStore.patchSetting({ isMinimizedDescription: minimized });
  else if (id === 'airbase-content') void settingStore.patchSetting({ isMinimizedAirbase: minimized });
  else if (id === 'fleet-content') void settingStore.patchSetting({ isMinimizedFleet: minimized });
  else if (id === 'enemy-content') void settingStore.patchSetting({ isMinimizedEnemy: minimized });
  else if (id === 'result-content') void settingStore.patchSetting({ isMinimizedResult: minimized });
}

function startSortMode(): void {
  sectionOrderList.value = buildOrderedIds(setting.value.contentOrder).map((id) => ({ id }));
  sortMode.value = true;
}

function cancelSortMode(): void {
  sortMode.value = false;
  sectionOrderList.value = buildOrderedIds(setting.value.contentOrder).map((id) => ({ id }));
}

function commitSortMode(): void {
  sortMode.value = false;
  const ids = sectionOrderList.value.map((item) => item.id);
  void settingStore.patchSetting({ contentOrder: ids });
  ui.notify(t('UI.入力欄の順序を更新しました。'), 'success');
}

async function handleCreateNewDeck(): Promise<void> {
  await saveDataStore.createUnsavedDeck(undefined, undefined, t('SaveData.新規データ'));
}

function handleOpenRecentDeck(): void {
  const sorted = saveDataStore.decks.slice().sort((a, b) => b.editedDate - a.editedDate);
  if (sorted[0]) {
    saveDataStore.activateDeck(sorted[0].id);
  }
}

function onWorkspaceDragOver(e: DragEvent): void {
  if (!itemDrag.isAnyDragging.value) return;
  e.preventDefault();
  if (e.dataTransfer) {
    e.dataTransfer.dropEffect = e.ctrlKey ? 'none' : 'move';
  }
}

function onWorkspaceDrop(e: DragEvent): void {
  if (!itemDrag.isAnyDragging.value) return;
  e.preventDefault();
  if (e.ctrlKey) {
    itemDrag.finishDrag();
    return;
  }
  itemDrag.removeDraggingItem(false);
}
</script>

<template>
  <div
    class="flex min-h-full flex-col density-gap p-2.5 sm:p-3"
    @dragover="onWorkspaceDragOver"
    @drop="onWorkspaceDrop"
  >
    <!-- Loading state -->
    <UiCard v-if="!masterStore.completed" compact>
      <div class="flex h-36 flex-col items-center justify-center gap-2 text-xs text-text-secondary">
        <span>{{ t('Common.マスターデータ読込中') }}</span>
      </div>
    </UiCard>

    <!-- Empty state when no deck is selected -->
    <UiCard v-else-if="!saveDataStore.mainDeck" compact>
      <div class="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <p class="text-sm font-medium text-text-primary">{{ t('UI.編成データが開かれていません。') }}</p>
        <p class="max-w-md text-xs text-text-muted">
          {{ t('UI.左のサイドバーから編成を選択するか、新しい編成を作成して計算を開始してください。') }}
        </p>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <UiButton variant="primary" size="sm" @click="handleCreateNewDeck">
            <IconPlus class="h-4 w-4" />
            <span>{{ t('UI.新規編成を作成') }}</span>
          </UiButton>
          <UiButton
            v-if="saveDataStore.decks.length > 0"
            variant="secondary"
            size="sm"
            @click="handleOpenRecentDeck"
          >
            <span>{{ t('UI.直近の編成を開く') }}</span>
          </UiButton>
        </div>
      </div>
    </UiCard>

    <!-- Main workspace -->
    <template v-else>
      <!-- Compact toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5">
        <div class="flex flex-wrap items-center gap-1.5">
          <!-- Layout switcher -->
          <div class="inline-flex items-center gap-0.5 rounded-md border border-border-subtle bg-subtle p-0.5">
            <button
              type="button"
              class="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors"
              :class="layout === 'modern' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
              @click="setLayout('modern')"
            >
              <IconViewDashboardOutline class="h-3.5 w-3.5" />
              <span>{{ t('UI.モダン表示') }}</span>
            </button>
            <button
              type="button"
              class="inline-flex h-6 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium transition-colors"
              :class="layout === 'legacy' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
              @click="setLayout('legacy')"
            >
              <IconViewSequentialOutline class="h-3.5 w-3.5" />
              <span>{{ t('UI.クラシック表示') }}</span>
            </button>
          </div>

          <!-- Restore minimized section chips (legacy layout) -->
          <template v-if="layout === 'legacy' && !sortMode">
            <template v-for="id in DEFAULT_ORDER" :key="id">
              <UiButton
                v-if="sectionMeta[id].minimized"
                variant="secondary"
                size="sm"
                @click="setMinimized(id, false)"
              >
                <span>{{ sectionMeta[id].label }}</span>
              </UiButton>
            </template>
          </template>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton variant="secondary" size="sm" @click="syncDialogOpen = true">
            <IconSync class="h-3.5 w-3.5 text-accent" />
            <span class="hidden sm:inline">{{ t('UI.艦隊反映置換') }}</span>
          </UiButton>

          <template v-if="layout === 'legacy'">
            <UiButton v-if="!sortMode" variant="secondary" size="sm" @click="startSortMode">
              <IconSortVariant class="h-3.5 w-3.5" />
              <span>{{ t('Common.順序入替') }}</span>
            </UiButton>
            <template v-else>
              <UiButton variant="primary" size="sm" @click="commitSortMode">
                {{ t('Common.入替完了') }}
              </UiButton>
              <UiButton variant="secondary" size="sm" @click="cancelSortMode">
                {{ t('Common.キャンセル') }}
              </UiButton>
            </template>
          </template>
        </div>
      </div>

      <!-- Modern 2-pane layout -->
      <template v-if="layout === 'modern'">
        <CalcResultSummary />
        <div class="grid grid-cols-1 density-gap lg:grid-cols-12">
          <div class="flex min-w-0 flex-col density-gap lg:col-span-8 xl:col-span-9">
            <CalcRemarksCard />
            <AirbaseSection @open-sync="syncDialogOpen = true" />
            <FleetSection v-if="!isDefense" @open-sync="syncDialogOpen = true" />
          </div>
          <div class="flex min-w-0 flex-col density-gap lg:col-span-4 xl:col-span-3">
            <EnemySection />
          </div>
        </div>
        <MainResultSection v-if="!isDefense" />
        <EditableEnemySection />
      </template>

      <!-- Classic vertical layout with drag-and-drop reorder & minimize -->
      <template v-else>
        <div v-if="sortMode" class="mx-auto w-full max-w-[1240px]">
          <VueDraggable
            v-model="sectionOrderList"
            :animation="150"
            class="flex flex-col gap-2"
          >
            <div
              v-for="item in sectionOrderList"
              :key="item.id"
              class="flex cursor-move items-center gap-2 rounded-lg border border-accent/50 bg-surface px-3 py-2.5 text-xs font-semibold text-text-primary shadow-xs"
            >
              <IconDragHorizontalVariant class="h-4 w-4 text-accent" />
              <span>{{ sectionMeta[item.id].label }}</span>
            </div>
          </VueDraggable>
        </div>

        <div v-else class="mx-auto flex w-full max-w-[1240px] flex-col density-gap">
          <template v-for="item in sectionOrderList" :key="item.id">
            <CalcRemarksCard
              v-if="item.id === 'description-content' && !setting.isMinimizedDescription"
              show-minimize
              @minimize="setMinimized('description-content', true)"
            />
            <AirbaseSection
              v-else-if="item.id === 'airbase-content' && !setting.isMinimizedAirbase"
              show-minimize
              @minimize="setMinimized('airbase-content', true)"
              @open-sync="syncDialogOpen = true"
            />
            <FleetSection
              v-else-if="item.id === 'fleet-content' && !isDefense && !setting.isMinimizedFleet"
              show-minimize
              @minimize="setMinimized('fleet-content', true)"
              @open-sync="syncDialogOpen = true"
            />
            <EnemySection
              v-else-if="item.id === 'enemy-content' && !setting.isMinimizedEnemy"
              show-minimize
              @minimize="setMinimized('enemy-content', true)"
            />
            <MainResultSection
              v-else-if="item.id === 'result-content' && !isDefense && !setting.isMinimizedResult"
              show-minimize
              @minimize="setMinimized('result-content', true)"
            />
          </template>
          <EditableEnemySection />
        </div>
      </template>

      <!-- Disclaimer footer -->
      <footer class="mt-4 border-t border-border-subtle pt-2.5 text-[11px] leading-relaxed text-text-muted">
        <p>{{ t('Home.著作権法第32条に基づき画像を引用し、著作権は権利者様へ帰属します。権利者様側からの画像等の削除の依頼や警告には速やかに対処いたします。') }}</p>
        <p>{{ t('Home.また、本サイトの情報、計算結果によって受けた利益・損害その他あらゆる事象については一切の責任を負いません。') }}</p>
      </footer>
    </template>

    <SyncCurrentDataDialog v-model:open="syncDialogOpen" />
  </div>
</template>
