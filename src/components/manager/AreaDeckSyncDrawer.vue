<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconCheckCircleOutline from '~icons/mdi/check-circle-outline';
import IconClose from '~icons/mdi/close';
import IconFolderOutline from '~icons/mdi/folder-outline';
import IconMagnify from '~icons/mdi/magnify';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconTagOffOutline from '~icons/mdi/tag-off-outline';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type ShipStock from '@/classes/fleet/shipStock';
import type { AreaTagMemo } from '@/classes/siteSetting';
import {
  parseDeckFleetsForAreaCheck,
  type DeckFleetPreview,
} from '@/lib/shipAreaManagerHelper';
import { assetUrl } from '@/lib/utils';
import { useAreaManagerStore } from '@/stores/areaManager';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { UiButton, UiDrawer, UiInput, UiSwitch } from '@/components/ui';

interface Props {
  open: boolean;
  shipStock: readonly ShipStock[];
  memoMap: ReadonlyMap<number, AreaTagMemo>;
  readOnly: boolean;
  getShipName: (ship: ShipMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'apply-updates': [updates: Array<{ stockIndex: number; area: number }>, label: string];
}>();

const { t } = useI18n();
const areaStore = useAreaManagerStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();

const targetArea = ref(1);
const searchWord = ref('');
const selectedDeckId = ref<string | null>(null);
const allowOverwrite = ref(false);

const folderMap = computed(() => {
  const map = new Map<string, { name: string; parentId: string | null }>();
  for (let i = 0; i < saveDataStore.folders.length; i += 1) {
    const f = saveDataStore.folders[i];
    map.set(f.id, { name: f.name, parentId: f.parentId });
  }
  return map;
});

function getFolderPath(folderId: string | null): string {
  if (!folderId) return String(t('UI.未保存データ'));
  const parts: string[] = [];
  let current: string | null = folderId;
  let guard = 0;
  while (current && guard < 10) {
    const f = folderMap.value.get(current);
    if (!f) break;
    parts.unshift(f.name);
    current = f.parentId;
    guard += 1;
  }
  return parts.join(' / ');
}

const activeDeckIdSet = computed(() => new Set(saveDataStore.activeDeckIds));

const deckEntries = computed(() => {
  const keyword = searchWord.value.trim().toLowerCase();
  const list = saveDataStore.decks.map((deck) => ({
    deck,
    isActive: activeDeckIdSet.value.has(deck.id),
    folderPath: getFolderPath(deck.folderId),
  }));

  return list
    .filter((entry) => {
      if (!keyword) return true;
      return (
        entry.deck.name.toLowerCase().includes(keyword)
        || entry.folderPath.toLowerCase().includes(keyword)
      );
    })
    .sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return b.deck.editedDate - a.deck.editedDate;
    });
});

const activeEntries = computed(() => deckEntries.value.filter((e) => e.isActive));
const savedEntries = computed(() => deckEntries.value.filter((e) => !e.isActive));

const selectedDeck = computed(() => {
  if (!selectedDeckId.value) return null;
  return saveDataStore.decks.find((d) => d.id === selectedDeckId.value) ?? null;
});

const maxAreas = computed(() => masterStore.areaCount);
const hasValidTargetArea = computed(
  () => maxAreas.value > 0 && targetArea.value >= 1 && targetArea.value <= maxAreas.value,
);

const fleetPreviews = computed<DeckFleetPreview[]>(() => {
  void saveDataStore.historyVersion;
  if (!selectedDeck.value) return [];
  const history = saveDataStore.deckHistories.get(selectedDeck.value.id);
  const historyManager = history && history.index >= 0 ? history.items[history.index] : undefined;
  const activeManager = historyManager ?? (
    selectedDeck.value.id === saveDataStore.mainDeckId
      ? saveDataStore.calcManager
      : undefined
  );
  return parseDeckFleetsForAreaCheck({
    managerString: selectedDeck.value.manager,
    activeCalcManager: activeManager,
    shipMasters: masterStore.ships,
    stocks: props.shipStock,
    targetArea: hasValidTargetArea.value ? targetArea.value : 0,
    maxArea: maxAreas.value,
  });
});

const hasCombinedPair = computed(() => (
  fleetPreviews.value.some((f) => f.fleetIndex === 0 && f.isCombined)
  && fleetPreviews.value.some((f) => f.fleetIndex === 1 && f.isCombined)
));

const combinedShips = computed(() => {
  if (!hasCombinedPair.value) return [];
  const f0 = fleetPreviews.value.find((f) => f.fleetIndex === 0);
  const f1 = fleetPreviews.value.find((f) => f.fleetIndex === 1);
  return [...(f0?.ships ?? []), ...(f1?.ships ?? [])];
});

const targetLabel = computed(() => (
  !hasValidTargetArea.value
    ? String(t('UI.札なし'))
    : (props.memoMap.get(targetArea.value)?.name || `${t('UI.札')} ${targetArea.value}`)
));

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    targetArea.value = maxAreas.value > 0
      ? Math.min(maxAreas.value, Math.max(1, areaStore.activeTargetArea || 1))
      : 0;
    allowOverwrite.value = false;
    if (!selectedDeckId.value || !saveDataStore.decks.some((d) => d.id === selectedDeckId.value)) {
      selectedDeckId.value =
        saveDataStore.mainDeckId
        ?? saveDataStore.activeDeckIds[0]
        ?? saveDataStore.decks[0]?.id
        ?? null;
    }
  },
);

function countUnassigned(ships: DeckFleetPreview['ships']): number {
  const seen = new Set<number>();
  let count = 0;
  for (let i = 0; i < ships.length; i += 1) {
    const s = ships[i];
    if (s.stockIndex < 0 || seen.has(s.stockIndex)) continue;
    seen.add(s.stockIndex);
    if (s.status === 'unassigned') count += 1;
  }
  return count;
}

function countConflicts(ships: DeckFleetPreview['ships']): number {
  const seen = new Set<number>();
  let count = 0;
  for (let i = 0; i < ships.length; i += 1) {
    const s = ships[i];
    if (s.stockIndex < 0 || seen.has(s.stockIndex)) continue;
    seen.add(s.stockIndex);
    if (s.status === 'conflict') count += 1;
  }
  return count;
}

function countAssignable(ships: DeckFleetPreview['ships'], overwrite: boolean): number {
  const seen = new Set<number>();
  let count = 0;
  for (let i = 0; i < ships.length; i += 1) {
    const s = ships[i];
    if (s.stockIndex < 0 || seen.has(s.stockIndex)) continue;
    seen.add(s.stockIndex);
    if (s.status === 'unassigned' || (overwrite && s.status === 'conflict')) count += 1;
  }
  return count;
}

function applyForShips(ships: DeckFleetPreview['ships'], mode: 'assign' | 'clear'): void {
  if (props.readOnly) return;
  if (mode === 'assign' && !hasValidTargetArea.value) return;
  const seen = new Set<number>();
  const updates: Array<{ stockIndex: number; area: number }> = [];

  for (let i = 0; i < ships.length; i += 1) {
    const row = ships[i];
    if (row.stockIndex < 0 || seen.has(row.stockIndex)) continue;
    seen.add(row.stockIndex);

    if (mode === 'clear') {
      if (row.currentArea > 0) {
        updates.push({ stockIndex: row.stockIndex, area: 0 });
      }
      continue;
    }

    if (row.status === 'unassigned' || (allowOverwrite.value && row.status === 'conflict')) {
      updates.push({ stockIndex: row.stockIndex, area: targetArea.value });
    }
  }

  if (!updates.length) return;
  const label = mode === 'clear'
    ? String(t('UI.編成の札を解除しました', { count: updates.length }))
    : String(t('UI.編成から配備しました', { area: targetLabel.value, count: updates.length }));
  emit('apply-updates', updates, label);
}
</script>

<template>
  <UiDrawer
    :open="props.open"
    side="right"
    :title="String(t('UI.編成から配備・確認'))"
    :description="String(t('UI.編成から配備説明'))"
    class="w-[min(96vw,34rem)]"
    @update:open="emit('update:open', $event)"
  >
    <div class="space-y-4 text-xs">
      <!-- Target area palette -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="font-semibold text-text-primary">{{ t('UI.配備対象の札') }}</span>
          <span class="text-[11px] font-medium text-accent">{{ targetLabel }}</span>
        </div>
        <div v-if="maxAreas > 0" class="flex flex-wrap gap-1">
          <button
            v-for="a in maxAreas"
            :key="`drawer-area-${a}`"
            type="button"
            class="cursor-pointer rounded-md p-0.5 transition-all"
            :class="targetArea === a
              ? 'bg-accent-soft opacity-100 ring-2 ring-accent'
              : 'opacity-45 hover:opacity-100'"
            :title="props.memoMap.get(a)?.name || `${t('UI.札')} ${a}`"
            @click="targetArea = a"
          >
            <img
              :src="assetUrl(`img/tags/area${a}_min.webp`)"
              :alt="`area-${a}`"
              class="h-8 w-6 object-contain"
              draggable="false"
            />
          </button>
        </div>
      </div>

      <!-- Deck picker -->
      <div class="space-y-2 border-t border-border-subtle pt-3">
        <div class="relative">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="searchWord"
            :placeholder="String(t('UI.編成名やフォルダー名で検索'))"
            class="h-8 pr-7 pl-8 text-xs"
          />
          <button
            v-if="searchWord"
            type="button"
            class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-text-muted hover:text-text-primary"
            @click="searchWord = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="max-h-44 space-y-2 overflow-y-auto rounded-lg border border-border-subtle bg-subtle/40 p-1.5">
          <div v-if="!deckEntries.length" class="py-4 text-center text-text-muted">
            {{ t('Common.探したけど見つからなかったよ') }}
          </div>

          <template v-if="activeEntries.length">
            <div class="flex items-center gap-1 px-1.5 text-[10px] font-semibold text-text-muted">
              <IconOpenInNew class="h-3 w-3" />
              <span>{{ t('UI.開いている編成') }}</span>
            </div>
            <button
              v-for="entry in activeEntries"
              :key="`active-${entry.deck.id}`"
              type="button"
              class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors"
              :class="selectedDeckId === entry.deck.id
                ? 'border-accent bg-accent-soft text-text-primary'
                : 'border-transparent bg-surface text-text-secondary hover:border-border-subtle hover:text-text-primary'"
              @click="selectedDeckId = entry.deck.id"
            >
              <span class="truncate font-medium">{{ entry.deck.name }}</span>
              <span class="shrink-0 truncate text-[10px] text-text-muted max-w-[140px]">{{ entry.folderPath }}</span>
            </button>
          </template>

          <template v-if="savedEntries.length">
            <div class="flex items-center gap-1 px-1.5 pt-1 text-[10px] font-semibold text-text-muted">
              <IconFolderOutline class="h-3 w-3" />
              <span>{{ t('UI.保存済み編成') }}</span>
            </div>
            <button
              v-for="entry in savedEntries"
              :key="`saved-${entry.deck.id}`"
              type="button"
              class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition-colors"
              :class="selectedDeckId === entry.deck.id
                ? 'border-accent bg-accent-soft text-text-primary'
                : 'border-transparent bg-surface text-text-secondary hover:border-border-subtle hover:text-text-primary'"
              @click="selectedDeckId = entry.deck.id"
            >
              <span class="truncate font-medium">{{ entry.deck.name }}</span>
              <span class="shrink-0 truncate text-[10px] text-text-muted max-w-[140px]">{{ entry.folderPath }}</span>
            </button>
          </template>
        </div>
      </div>

      <!-- Fleet check & batch apply -->
      <div v-if="selectedDeck" class="space-y-3 border-t border-border-subtle pt-3">
        <div v-if="!props.readOnly" class="flex flex-wrap items-center justify-between gap-2">
          <UiSwitch
            v-model="allowOverwrite"
            :label="String(t('UI.別札の艦娘も上書きする'))"
          />
          <UiButton
            v-if="hasCombinedPair"
            variant="primary"
            size="xs"
            :disabled="!hasValidTargetArea || countAssignable(combinedShips, allowOverwrite) === 0"
            @click="applyForShips(combinedShips, 'assign')"
          >
            {{ t('UI.連合艦隊を一括配備') }} ({{ countAssignable(combinedShips, allowOverwrite) }})
          </UiButton>
        </div>

        <div v-if="!fleetPreviews.length" class="rounded-lg border border-border-subtle bg-subtle/30 p-4 text-center text-text-muted">
          {{ t('UI.編成に艦娘が配置されていません') }}
        </div>

        <div
          v-for="fleet in fleetPreviews"
          :key="`preview-fleet-${fleet.fleetIndex}`"
          class="space-y-2 rounded-lg border border-border-subtle bg-surface p-2.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="font-semibold text-text-primary">{{ t('Fleet.第x艦隊', { number: fleet.fleetIndex + 1 }) }}</span>
              <span
                v-if="fleet.isCombined"
                class="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent"
              >
                {{ t('Fleet.連合艦隊') }}
              </span>
              <span
                v-for="dist in fleet.areaDistribution"
                :key="`dist-${fleet.fleetIndex}-${dist.area}`"
                class="inline-flex items-center gap-0.5 rounded bg-subtle px-1.5 py-0.5 text-[10px] text-text-secondary tabular-nums"
              >
                <img
                  v-if="dist.area > 0"
                  :src="assetUrl(`img/tags/area${dist.area}_min.webp`)"
                  :alt="`area-${dist.area}`"
                  class="h-3.5 w-2.5 object-contain"
                  draggable="false"
                />
                <span>{{ dist.area === 0 ? t('UI.札なし') : `#${dist.area}` }}:{{ dist.count }}</span>
              </span>
            </div>

            <div v-if="!props.readOnly" class="flex items-center gap-1">
              <UiButton
                variant="primary"
                size="xs"
                :disabled="!hasValidTargetArea || countAssignable(fleet.ships, allowOverwrite) === 0"
                @click="applyForShips(fleet.ships, 'assign')"
              >
                {{ allowOverwrite ? t('UI.上書き配備') : t('UI.未割当のみ配備') }}
                ({{ countAssignable(fleet.ships, allowOverwrite) }})
              </UiButton>
              <UiButton
                variant="ghost"
                size="xs"
                class="text-text-secondary hover:text-status-danger"
                :disabled="!fleet.ships.some((s) => s.stockIndex >= 0 && s.currentArea > 0)"
                @click="applyForShips(fleet.ships, 'clear')"
              >
                {{ t('Database.解除') }}
              </UiButton>
            </div>
          </div>

          <div
            v-if="countConflicts(fleet.ships) > 0 || countUnassigned(fleet.ships) > 0"
            class="flex flex-wrap gap-2 text-[10px]"
          >
            <span v-if="countConflicts(fleet.ships) > 0" class="inline-flex items-center gap-0.5 text-status-warning tabular-nums">
              <IconAlertOutline class="h-3.5 w-3.5" />
              {{ t('UI.別札衝突件数', { count: countConflicts(fleet.ships) }) }}
            </span>
            <span v-if="countUnassigned(fleet.ships) > 0" class="text-text-secondary tabular-nums">
              {{ t('UI.未割当件数', { count: countUnassigned(fleet.ships) }) }}
            </span>
          </div>

          <div class="divide-y divide-border-subtle/60">
            <div
              v-for="(row, rIdx) in fleet.ships"
              :key="`check-${fleet.fleetIndex}-${rIdx}`"
              class="flex items-center gap-2 py-1"
            >
              <img
                :src="assetUrl(`img/ship/banner/${row.master.id}.png`)"
                :alt="row.master.name"
                class="h-[24px] w-[96px] shrink-0 rounded-sm object-cover"
                draggable="false"
              />
              <div class="min-w-0 flex-1">
                <div class="truncate text-[11px] font-medium text-text-primary">{{ props.getShipName(row.master) }}</div>
                <div class="text-[10px] text-accent tabular-nums">Lv{{ row.level }}</div>
              </div>

              <div class="flex shrink-0 items-center gap-1.5">
                <img
                  v-if="row.currentArea > 0"
                  :src="assetUrl(`img/tags/area${row.currentArea}_min.webp`)"
                  :alt="`area-${row.currentArea}`"
                  class="h-5 w-4 object-contain"
                  draggable="false"
                />
                <span
                  v-if="row.status === 'matched'"
                  class="inline-flex items-center gap-0.5 rounded bg-status-success-soft px-1.5 py-0.5 text-[10px] font-medium text-status-success"
                >
                  <IconCheckCircleOutline class="h-3 w-3" />
                  {{ t('UI.一致済') }}
                </span>
                <span
                  v-else-if="row.status === 'unassigned'"
                  class="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent"
                >
                  {{ t('UI.新規配備') }}
                </span>
                <span
                  v-else-if="row.status === 'conflict'"
                  class="inline-flex items-center gap-0.5 rounded bg-status-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-status-warning tabular-nums"
                >
                  <IconAlertOutline class="h-3 w-3" />
                  {{ t('UI.別札') }}#{{ row.currentArea }}
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-0.5 rounded bg-subtle px-1.5 py-0.5 text-[10px] text-text-muted"
                >
                  <IconTagOffOutline class="h-3 w-3" />
                  {{ t('UI.未照合') }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </UiDrawer>
</template>
