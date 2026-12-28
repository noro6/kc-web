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
import IconStar from '~icons/mdi/star';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Airbase from '@/classes/airbase/airbase';
import Convert from '@/classes/convert';
import type { AirbaseClipboardEntry } from '@/lib/airbaseClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useAirbaseClipboardStore } from '@/stores/airbaseClipboard';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiInput } from '@/components/ui';
import AirbaseClipboardItemCard from './AirbaseClipboardItemCard.vue';

const SEARCH_SHOW_THRESHOLD = 6;

interface Props {
  airbases: Airbase[];
  targetIndex: number;
  isDefenseMode?: boolean;
  deployTargetLabel: string;
  isMobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isDefenseMode: false,
  isMobile: false,
});

const emit = defineEmits<{
  deploy: [airbase: Airbase];
  'add-airbase': [index: number];
  'add-all': [];
  'import-deck-builder': [airbases: Airbase[]];
}>();

const { t, locale } = useI18n();
const airbaseClipboardStore = useAirbaseClipboardStore();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');
const deckBuilderOpen = ref(false);
const deckBuilderText = ref('');
const deckBuilderError = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const showSearch = computed(() => airbaseClipboardStore.count >= SEARCH_SHOW_THRESHOLD || keyword.value.trim().length > 0);
const isFiltering = computed(() => keyword.value.trim().length > 0);

const targetAirbase = computed(() => props.airbases[props.targetIndex] ?? null);
const targetHasItem = computed(() => Boolean(targetAirbase.value?.items.some((it) => it.data.id > 0)));
const anyAirbaseHasItem = computed(() => props.airbases.some((ab) => ab.items.some((it) => it.data.id > 0)));

function hasItem(ab: Airbase): boolean {
  return ab.items.some((it) => it.data.id > 0);
}

function getItemName(name: string): string {
  if (needTrans.value && name) return t(name);
  return name || t('Fleet.未装備');
}

function matchesKeyword(entry: AirbaseClipboardEntry, q: string): boolean {
  if (!q) return true;
  if (entry.memo.toLowerCase().includes(q)) return true;
  return entry.airbase.items.some((it) => {
    if (!it.data.name) return false;
    const itemName = needTrans.value ? String(t(it.data.name)) : it.data.name;
    return it.data.name.toLowerCase().includes(q) || itemName.toLowerCase().includes(q);
  });
}

const filteredPinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return airbaseClipboardStore.pinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

const filteredUnpinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return airbaseClipboardStore.unpinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

function moveEntryInGroup(pinned: boolean, index: number, delta: -1 | 1): void {
  const group = pinned ? airbaseClipboardStore.pinnedEntries : airbaseClipboardStore.unpinnedEntries;
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= group.length) return;
  const ids = group.map((entry) => entry.id);
  const tmp = ids[index];
  ids[index] = ids[targetIndex];
  ids[targetIndex] = tmp;
  airbaseClipboardStore.reorderGroup(pinned, ids);
}

function importDeckBuilder(): void {
  const converter = new Convert(masterStore.items, masterStore.ships, masterStore.enemies, masterStore.cellInfos);
  try {
    const manager = converter.loadDeckBuilder(deckBuilderText.value.trim());
    if (!manager) {
      deckBuilderError.value = true;
      return;
    }
    const airbases = manager.airbaseInfo.airbases.filter((ab) => ab.items.some((it) => it.data.id > 0));
    if (!airbases.length) {
      deckBuilderError.value = true;
      return;
    }
    emit('import-deck-builder', airbases);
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
    <!-- Zone 1: Selected airbase target -->
    <section
      v-if="props.airbases.length > 0"
      class="flex shrink-0 flex-col gap-2"
      :class="props.isMobile
        ? 'mb-2.5 rounded-lg border border-accent/45 bg-accent-soft/35 p-2.5'
        : 'border-b-2 border-accent/35 bg-accent-soft/40 px-3 py-2.5'"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold leading-tight text-accent-foreground">
            <IconCrosshairsGps class="h-3 w-3" />
            <span>{{ t('UI.選択中の基地') }}</span>
          </span>
          <span class="truncate text-xs font-bold text-text-primary">
            {{ t('Airbase.第x航空隊', { number: props.targetIndex + 1 }) }}
          </span>
        </div>
      </div>

      <div class="flex flex-col gap-1.5 rounded-md border border-accent/45 bg-surface p-2 shadow-xs">
        <div class="grid grid-cols-3 gap-1 rounded bg-subtle/75 p-0.5">
          <button
            v-for="(ab, idx) in props.airbases"
            :key="idx"
            type="button"
            class="inline-flex h-6 cursor-pointer items-center justify-center gap-1 rounded px-1 text-[10.5px] font-medium transition-colors"
            :class="props.targetIndex === idx
              ? 'bg-accent text-accent-foreground shadow-2xs'
              : 'text-text-secondary hover:bg-surface/80 hover:text-text-primary'"
            @click="airbaseClipboardStore.setTargetAirbaseIndex(idx)"
          >
            <span class="truncate">{{ t('Airbase.第x航空隊', { number: idx + 1 }) }}</span>
            <span
              v-if="hasItem(ab)"
              class="h-1.5 w-1.5 shrink-0 rounded-full"
              :class="props.targetIndex === idx ? 'bg-accent-foreground/85' : 'bg-accent'"
            ></span>
          </button>
        </div>

        <div
          v-if="targetAirbase && targetHasItem"
          class="rounded border border-border-subtle/80 bg-elevated/50 px-1.5 py-1"
        >
          <div
            v-for="(item, idx) in targetAirbase.items"
            :key="idx"
            class="flex h-4 items-center gap-1 text-[10px] leading-tight"
          >
            <span class="w-3.5 shrink-0 text-right tabular-nums text-text-muted">{{ item.fullSlot }}</span>
            <img
              v-if="item.data.iconTypeId > 0"
              :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
              alt=""
              draggable="false"
              class="h-3.5 w-3.5 shrink-0 object-contain"
            />
            <span v-else class="h-3.5 w-3.5 shrink-0"></span>
            <span
              class="min-w-0 flex-1 truncate"
              :class="item.data.id > 0 ? 'text-text-primary' : 'text-text-muted/65'"
            >
              {{ getItemName(item.data.name) }}
            </span>
            <span v-if="item.remodel > 0" class="inline-flex shrink-0 items-center text-[9px] text-remodel tabular-nums">
              <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
            </span>
          </div>
          <div class="mt-1 flex items-center gap-2 border-t border-border-subtle/60 pt-0.5 text-[9.5px] text-text-muted tabular-nums">
            <span>
              {{ props.isDefenseMode ? t('Airbase.防空') : t('Common.制空') }}
              <strong class="font-semibold text-text-primary">
                {{ props.isDefenseMode ? targetAirbase.defenseAirPower : targetAirbase.fullAirPower }}
              </strong>
            </span>
            <span>
              {{ t('Common.半径') }}
              <strong class="font-semibold text-text-primary">{{ targetAirbase.radius }}</strong>
            </span>
          </div>
        </div>
        <div
          v-else
          class="rounded border border-dashed border-border-subtle/80 bg-elevated/40 px-2 py-2 text-center text-[10.5px] text-text-muted"
        >
          {{ t('UI.未配備') }}
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton
            variant="primary"
            size="xs"
            class="min-w-0 flex-1 gap-1 text-[10.5px]"
            :class="props.isMobile ? 'h-7' : 'h-6.5'"
            :disabled="!targetHasItem"
            @click="emit('add-airbase', props.targetIndex)"
          >
            <IconClipboardArrowDown class="h-3.5 w-3.5 shrink-0" />
            <span class="truncate">{{ t('Fleet.クリップボードへ追加') }}</span>
          </UiButton>
          <UiButton
            variant="secondary"
            size="xs"
            class="min-w-0 flex-1 gap-1 text-[10.5px]"
            :class="props.isMobile ? 'h-7' : 'h-6.5'"
            :disabled="!anyAirbaseHasItem"
            @click="emit('add-all')"
          >
            <IconClipboardArrowDown class="h-3.5 w-3.5 shrink-0 text-accent" />
            <span class="truncate">{{ t('Airbase.基地全てクリップボードへ追加') }}</span>
          </UiButton>
        </div>
      </div>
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
              {{ airbaseClipboardStore.count }}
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
              :disabled="!airbaseClipboardStore.hasUnpinned"
              :title="t('UI.未ピン留めの基地をリセット')"
              @click="airbaseClipboardStore.clearUnpinned()"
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
            {{ t('UI.基地デッキビルダー読込案内') }}
          </p>
          <textarea
            v-model="deckBuilderText"
            rows="3"
            placeholder="{'a1':{'items':{'i1':{'id':169...}}}}"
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

        <!-- Quick search when 6+ entries -->
        <div v-if="showSearch" class="relative">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="keyword"
            :placeholder="t('UI.メモ・装備で検索')"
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
          v-if="airbaseClipboardStore.count === 0"
          class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
        >
          <div class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
            <IconClipboardOutline class="h-5 w-5" />
          </div>
          <p class="text-xs font-semibold text-text-primary">
            {{ t('UI.クリップボードが空です') }}
          </p>
          <p class="max-w-[18rem] text-[11px] leading-relaxed text-text-secondary">
            {{ t('UI.基地クリップボード案内') }}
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
            <AirbaseClipboardItemCard
              v-for="(entry, idx) in filteredPinned"
              :key="entry.id"
              :entry="entry"
              :is-defense-mode="props.isDefenseMode"
              :can-drag="!props.isMobile"
              :deploy-label="props.deployTargetLabel"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredPinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredPinned.length - 1"
              @deploy="emit('deploy', entry.airbase)"
              @toggle-pin="airbaseClipboardStore.togglePin(entry.id)"
              @remove="airbaseClipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => airbaseClipboardStore.setMemo(entry.id, memo)"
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
            <AirbaseClipboardItemCard
              v-for="(entry, idx) in filteredUnpinned"
              :key="entry.id"
              :entry="entry"
              :is-defense-mode="props.isDefenseMode"
              :can-drag="!props.isMobile"
              :deploy-label="props.deployTargetLabel"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredUnpinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredUnpinned.length - 1"
              @deploy="emit('deploy', entry.airbase)"
              @toggle-pin="airbaseClipboardStore.togglePin(entry.id)"
              @remove="airbaseClipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => airbaseClipboardStore.setMemo(entry.id, memo)"
              @move-up="moveEntryInGroup(false, idx, -1)"
              @move-down="moveEntryInGroup(false, idx, 1)"
            />
          </section>

          <div
            v-if="isFiltering && filteredPinned.length === 0 && filteredUnpinned.length === 0"
            class="py-8 text-center text-xs text-text-muted"
          >
            {{ t('UI.該当する基地がありません') }}
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
