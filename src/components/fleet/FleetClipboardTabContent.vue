<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconClipboardOutline from '~icons/mdi/clipboard-outline';
import IconClose from '~icons/mdi/close';
import IconCodeJson from '~icons/mdi/code-json';
import IconCrosshairsGps from '~icons/mdi/crosshairs-gps';
import IconMagnify from '~icons/mdi/magnify';
import IconPin from '~icons/mdi/pin';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Convert from '@/classes/convert';
import type Fleet from '@/classes/fleet/fleet';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { FleetClipboardEntry } from '@/lib/fleetClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useFleetClipboardStore } from '@/stores/fleetClipboard';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiInput } from '@/components/ui';
import FleetClipboardItemCard from './FleetClipboardItemCard.vue';

const SEARCH_SHOW_THRESHOLD = 4;

interface Props {
  targetFleet?: Fleet | null;
  targetLabel?: string;
  deployTargetLabel: string;
  deployNewFleetLabel: string;
  deployNewFleetTitle?: string;
  canAddNewFleet: boolean;
  isMobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  targetFleet: null,
  targetLabel: '',
  deployNewFleetTitle: '',
  isMobile: false,
});

const emit = defineEmits<{
  deploy: [fleet: Fleet];
  'deploy-new': [fleet: Fleet];
  'add-target-fleet': [];
  'import-deck-builder': [fleets: Fleet[]];
}>();

const { t, locale } = useI18n();
const fleetClipboardStore = useFleetClipboardStore();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');
const deckBuilderOpen = ref(false);
const deckBuilderText = ref('');
const deckBuilderError = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const showSearch = computed(() => fleetClipboardStore.count >= SEARCH_SHOW_THRESHOLD || keyword.value.trim().length > 0);
const isFiltering = computed(() => keyword.value.trim().length > 0);

const targetValidShips = computed(() => {
  if (!props.targetFleet) return [];
  return props.targetFleet.ships.filter((s) => !s.isEmpty && !s.isTray && s.data.id > 0);
});

const hasTargetFleet = computed(() => targetValidShips.value.length > 0);

function matchesKeyword(entry: FleetClipboardEntry, q: string): boolean {
  if (!q) return true;
  if (entry.memo.toLowerCase().includes(q)) return true;
  return entry.fleet.ships.some((ship) => {
    if (ship.isEmpty || ship.isTray || ship.data.id <= 0) return false;
    const master = ship.data;
    const localizedName = needTrans.value
      ? ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('')
      : master.name;
    if (master.name.toLowerCase().includes(q)) return true;
    if (localizedName.toLowerCase().includes(q)) return true;
    if (master.yomi.toLowerCase().includes(q)) return true;
    const items = ship.items.concat(ship.exItem);
    return items.some((it) => {
      if (!it.data.name) return false;
      const itemName = needTrans.value ? String(t(it.data.name)) : it.data.name;
      return it.data.name.toLowerCase().includes(q) || itemName.toLowerCase().includes(q);
    });
  });
}

const filteredPinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return fleetClipboardStore.pinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

const filteredUnpinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return fleetClipboardStore.unpinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

function moveEntryInGroup(pinned: boolean, index: number, delta: -1 | 1): void {
  const group = pinned ? fleetClipboardStore.pinnedEntries : fleetClipboardStore.unpinnedEntries;
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= group.length) return;
  const ids = group.map((entry) => entry.id);
  const tmp = ids[index];
  ids[index] = ids[targetIndex];
  ids[targetIndex] = tmp;
  fleetClipboardStore.reorderGroup(pinned, ids);
}

function importDeckBuilder(): void {
  const converter = new Convert(masterStore.items, masterStore.ships, masterStore.enemies, masterStore.cellInfos);
  try {
    const manager = converter.loadDeckBuilder(deckBuilderText.value.trim());
    if (!manager) {
      deckBuilderError.value = true;
      return;
    }
    const fleets = manager.fleetInfo.fleets.filter(
      (f) => f.ships.some((s) => !s.isEmpty && !s.isTray && s.data.id > 0),
    );
    if (!fleets.length) {
      deckBuilderError.value = true;
      return;
    }
    emit('import-deck-builder', fleets);
    deckBuilderOpen.value = false;
    deckBuilderError.value = false;
    deckBuilderText.value = '';
  } catch {
    deckBuilderError.value = true;
  }
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- Zone 1: Selected fleet target -->
    <section
      v-if="hasTargetFleet && props.targetFleet"
      class="flex shrink-0 flex-col gap-2"
      :class="props.isMobile
        ? 'mb-2.5 rounded-lg border border-accent/45 bg-accent-soft/35 p-2.5'
        : 'border-b-2 border-accent/35 bg-accent-soft/40 px-3 py-2.5'"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold leading-tight text-accent-foreground">
            <IconCrosshairsGps class="h-3 w-3" />
            <span>{{ t('UI.選択中の艦隊') }}</span>
          </span>
          <span v-if="props.targetLabel" class="truncate text-xs font-bold text-text-primary">
            {{ props.targetLabel }}
          </span>
        </div>
        <button
          type="button"
          class="cursor-pointer rounded p-0.5 text-text-secondary hover:bg-surface/70 hover:text-text-primary"
          :title="t('Common.閉じる')"
          @click="fleetClipboardStore.clearTargetFleetIndex()"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="flex flex-col gap-1.5 rounded-md border border-accent/45 bg-surface p-2 shadow-xs">
        <div class="flex flex-wrap gap-1">
          <img
            v-for="(ship, idx) in targetValidShips"
            :key="idx"
            :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
            :alt="ship.data.name"
            draggable="false"
            class="h-[20px] w-[80px] rounded-xs object-contain"
          />
        </div>

        <div class="flex items-center justify-between gap-2 text-[10px] text-text-muted tabular-nums">
          <span>
            {{ t('UI.x隻', { count: targetValidShips.length }) }}
            <template v-if="props.targetFleet.fullAirPower > 0">
              · {{ t('Common.制空') }}
              <strong class="font-semibold text-text-primary">{{ props.targetFleet.fullAirPower }}</strong>
            </template>
          </span>
        </div>

        <UiButton
          variant="primary"
          size="xs"
          class="w-full gap-1 text-[11px]"
          :class="props.isMobile ? 'h-7' : 'h-6.5'"
          @click="emit('add-target-fleet')"
        >
          <IconClipboardArrowDown class="h-3.5 w-3.5" />
          <span>{{ t('Fleet.クリップボードへ追加') }}</span>
        </UiButton>
      </div>
    </section>

    <section
      v-else
      class="flex shrink-0 items-start gap-2"
      :class="props.isMobile
        ? 'mb-2.5 rounded-md border border-border-subtle bg-subtle/40 px-2.5 py-2'
        : 'border-b border-border-subtle bg-subtle/40 px-3 py-2'"
    >
      <UiBadge variant="neutral" size="xs" class="mt-0.5 shrink-0">
        {{ t('UI.対象未選択') }}
      </UiBadge>
      <p class="min-w-0 flex-1 text-[10.5px] leading-snug text-text-muted">
        {{ t('UI.対象選択案内艦隊クリップボード') }}
      </p>
    </section>

    <!-- Zone 2: Saved clipboard list -->
    <div
      class="flex min-h-0 flex-1 flex-col"
      :class="props.isMobile ? 'gap-2 rounded-lg border border-border-subtle bg-app/60 p-2' : ''"
    >
      <!-- List header & toolbar -->
      <div
        class="flex shrink-0 flex-col gap-1.5"
        :class="props.isMobile ? '' : 'border-b border-border-subtle bg-surface px-3 py-2'"
      >
        <div class="flex flex-wrap items-center justify-between gap-1.5">
          <div class="flex min-w-0 items-center gap-1.5">
            <IconClipboardOutline class="h-3.5 w-3.5 shrink-0 text-text-muted" />
            <span class="truncate text-xs font-semibold text-text-primary">
              {{ t('UI.保存済み一覧') }}
            </span>
            <span class="rounded-full bg-subtle px-1.5 text-[10px] font-semibold leading-tight text-text-secondary tabular-nums">
              {{ fleetClipboardStore.count }}
            </span>
          </div>

          <div class="flex shrink-0 items-center gap-1">
            <UiButton
              variant="secondary"
              size="xs"
              class="h-6.5 gap-1 px-2 text-[10.5px]"
              :class="deckBuilderOpen ? 'border-accent/60 bg-accent-soft/30 text-accent' : ''"
              @click="deckBuilderOpen = !deckBuilderOpen"
            >
              <IconCodeJson class="h-3.5 w-3.5 text-status-success" />
              <span>{{ t('Fleet.デッキビルダー読込') }}</span>
            </UiButton>

            <UiButton
              v-if="!props.isMobile"
              variant="ghost"
              size="xs"
              class="h-6.5 gap-1 px-2 text-[11px] text-status-danger hover:bg-status-danger-soft hover:text-status-danger"
              :disabled="!fleetClipboardStore.hasUnpinned"
              :title="t('UI.未ピン留めの艦隊をリセット')"
              @click="fleetClipboardStore.clearUnpinned()"
            >
              <IconTrashCanOutline class="h-3.5 w-3.5" />
              <span>{{ t('Common.リセット') }}</span>
            </UiButton>
          </div>
        </div>

        <!-- Deck builder collapsible import panel -->
        <div
          v-if="deckBuilderOpen"
          class="rounded-md border border-border-subtle bg-elevated/45 p-2"
        >
          <p class="mb-1.5 text-[10.5px] leading-relaxed text-text-secondary">
            {{ t('Fleet.艦隊クリップボードにデッキビルダー形式の艦隊データを直接追加することができます。') }}
          </p>
          <textarea
            v-model="deckBuilderText"
            rows="3"
            placeholder="{'f1':{'s1':{'id':323,'lv':175... }"
            class="w-full rounded-md border bg-surface p-2 text-[11px] text-text-primary focus:outline-none focus:ring-1 focus:ring-ring-focus"
            :class="deckBuilderError ? 'border-status-danger' : 'border-border-subtle'"
            @input="deckBuilderError = false"
          ></textarea>
          <div class="mt-1.5 flex justify-end gap-1.5">
            <UiButton variant="ghost" size="xs" @click="deckBuilderOpen = false">
              {{ t('Common.キャンセル') }}
            </UiButton>
            <UiButton variant="primary" size="xs" :disabled="!deckBuilderText.trim()" @click="importDeckBuilder">
              {{ t('Common.実行') }}
            </UiButton>
          </div>
        </div>

        <!-- Quick search when 4+ entries -->
        <div v-if="showSearch" class="relative">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="keyword"
            :placeholder="t('UI.艦娘・メモ・装備で検索')"
            class="pr-7 pl-8 text-xs"
            :class="props.isMobile ? 'h-8' : 'h-7.5'"
          />
          <button
            v-if="keyword"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            @click="keyword = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <!-- Body list -->
      <div
        class="flex min-h-0 flex-1 flex-col overflow-y-auto"
        :class="props.isMobile ? 'gap-2 pb-1' : 'gap-3 bg-app/75 p-3'"
      >
        <div
          v-if="fleetClipboardStore.count === 0"
          class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
        >
          <div class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
            <IconClipboardOutline class="h-5 w-5" />
          </div>
          <p class="text-xs font-semibold text-text-primary">
            {{ t('UI.クリップボードが空です') }}
          </p>
          <p class="max-w-[18rem] text-[11px] leading-relaxed text-text-secondary">
            {{ t('UI.艦隊クリップボード案内') }}
          </p>
        </div>

        <template v-else>
          <!-- Pinned group -->
          <section v-if="filteredPinned.length > 0" class="flex flex-col gap-1.5">
            <div class="flex items-center gap-1 text-[10px] font-semibold text-accent">
              <IconPin class="h-3 w-3" />
              <span>{{ t('UI.ピン留め') }}</span>
              <span class="tabular-nums">({{ filteredPinned.length }})</span>
            </div>
            <FleetClipboardItemCard
              v-for="(entry, idx) in filteredPinned"
              :key="entry.id"
              :entry="entry"
              :deploy-label="props.deployTargetLabel"
              :deploy-new-label="props.deployNewFleetLabel"
              :deploy-new-title="props.deployNewFleetTitle"
              :can-add-new-fleet="props.canAddNewFleet"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredPinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredPinned.length - 1"
              @deploy="emit('deploy', entry.fleet)"
              @deploy-new="emit('deploy-new', entry.fleet)"
              @toggle-pin="fleetClipboardStore.togglePin(entry.id)"
              @remove="fleetClipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => fleetClipboardStore.setMemo(entry.id, memo)"
              @move-up="moveEntryInGroup(true, idx, -1)"
              @move-down="moveEntryInGroup(true, idx, 1)"
            />
          </section>

          <!-- Unpinned group -->
          <section v-if="filteredUnpinned.length > 0" class="flex flex-col gap-1.5">
            <div v-if="filteredPinned.length > 0" class="text-[10px] font-semibold text-text-muted">
              {{ t('Fleet.クリップボード') }}
              <span class="tabular-nums">({{ filteredUnpinned.length }})</span>
            </div>
            <FleetClipboardItemCard
              v-for="(entry, idx) in filteredUnpinned"
              :key="entry.id"
              :entry="entry"
              :deploy-label="props.deployTargetLabel"
              :deploy-new-label="props.deployNewFleetLabel"
              :deploy-new-title="props.deployNewFleetTitle"
              :can-add-new-fleet="props.canAddNewFleet"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredUnpinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredUnpinned.length - 1"
              @deploy="emit('deploy', entry.fleet)"
              @deploy-new="emit('deploy-new', entry.fleet)"
              @toggle-pin="fleetClipboardStore.togglePin(entry.id)"
              @remove="fleetClipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => fleetClipboardStore.setMemo(entry.id, memo)"
              @move-up="moveEntryInGroup(false, idx, -1)"
              @move-down="moveEntryInGroup(false, idx, 1)"
            />
          </section>

          <div
            v-if="isFiltering && filteredPinned.length === 0 && filteredUnpinned.length === 0"
            class="py-8 text-center text-xs text-text-muted"
          >
            {{ t('UI.該当する艦隊がありません') }}
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
