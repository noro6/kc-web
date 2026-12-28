<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconClipboardOutline from '~icons/mdi/clipboard-outline';
import IconClose from '~icons/mdi/close';
import IconCrosshairsGps from '~icons/mdi/crosshairs-gps';
import IconMagnify from '~icons/mdi/magnify';
import IconPin from '~icons/mdi/pin';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { ShipClipboardEntry } from '@/lib/shipClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import { UiBadge, UiButton, UiInput } from '@/components/ui';
import ShipClipboardItemCard from './ShipClipboardItemCard.vue';

const SEARCH_SHOW_THRESHOLD = 6;

interface Props {
  targetShip?: Ship | null;
  targetLabel?: string;
  isMobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  targetShip: null,
  targetLabel: '',
  isMobile: false,
});

const emit = defineEmits<{
  deploy: [ship: Ship];
  'add-ship': [ship: Ship];
}>();

const { t, locale } = useI18n();
const clipboardStore = useShipClipboardStore();
const settingStore = useSettingStore();

const keyword = ref('');

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const showSearch = computed(() => clipboardStore.count >= SEARCH_SHOW_THRESHOLD || keyword.value.trim().length > 0);
const isFiltering = computed(() => keyword.value.trim().length > 0);

const hasTargetShip = computed(() => (
  Boolean(props.targetShip && !props.targetShip.isEmpty && !props.targetShip.isTray && props.targetShip.data.id > 0)
));

const targetShipName = computed(() => {
  if (!props.targetShip || !props.targetShip.data.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(props.targetShip.data).map((v) => (v ? String(t(v)) : '')).join('')
    : props.targetShip.data.name;
});

const targetShipHasAnyIcon = computed(() => {
  const ship = props.targetShip;
  if (!ship) return false;
  return ship.items.some((it) => it.data.iconTypeId > 0) || ship.exItem.data.iconTypeId > 0;
});

function itemName(name: string): string {
  if (!name) return t('Fleet.未装備');
  return needTrans.value ? String(t(name)) : name;
}

const deployLabel = computed(() => (
  hasTargetShip.value ? t('UI.この枠へ置き換え') : t('UI.空き枠へ配備')
));

function matchesKeyword(entry: ShipClipboardEntry, q: string): boolean {
  if (!q) return true;
  const master = entry.ship.data;
  const localizedName = needTrans.value
    ? ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('')
    : master.name;
  if (master.name.toLowerCase().includes(q)) return true;
  if (localizedName.toLowerCase().includes(q)) return true;
  if (master.yomi.toLowerCase().includes(q)) return true;
  if (entry.memo.toLowerCase().includes(q)) return true;
  const items = entry.ship.items.concat(entry.ship.exItem);
  return items.some((it) => {
    if (!it.data.name) return false;
    const itemName = needTrans.value ? String(t(it.data.name)) : it.data.name;
    return it.data.name.toLowerCase().includes(q) || itemName.toLowerCase().includes(q);
  });
}

const filteredPinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return clipboardStore.pinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

const filteredUnpinned = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return clipboardStore.unpinnedEntries.filter((entry) => matchesKeyword(entry, q));
});

function moveEntryInGroup(pinned: boolean, index: number, delta: -1 | 1): void {
  const group = pinned ? clipboardStore.pinnedEntries : clipboardStore.unpinnedEntries;
  const targetIndex = index + delta;
  if (targetIndex < 0 || targetIndex >= group.length) return;
  const ids = group.map((entry) => entry.id);
  const tmp = ids[index];
  ids[index] = ids[targetIndex];
  ids[targetIndex] = tmp;
  clipboardStore.reorderGroup(pinned, ids);
}

function handleAddTarget(): void {
  if (!hasTargetShip.value || !props.targetShip) return;
  emit('add-ship', props.targetShip);
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <!-- Zone 1: Selected ship target -->
    <section
      v-if="hasTargetShip && props.targetShip"
      class="flex shrink-0 flex-col gap-2"
      :class="props.isMobile
        ? 'mb-2.5 rounded-lg border border-accent/45 bg-accent-soft/35 p-2.5'
        : 'border-b-2 border-accent/35 bg-accent-soft/40 px-3 py-2.5'"
    >
      <div class="flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold leading-tight text-accent-foreground">
            <IconCrosshairsGps class="h-3 w-3" />
            <span>{{ t('UI.選択中の艦娘') }}</span>
          </span>
          <span v-if="props.targetLabel" class="truncate text-xs font-bold text-text-primary">
            {{ props.targetLabel }}
          </span>
        </div>
        <button
          type="button"
          class="cursor-pointer rounded p-0.5 text-text-secondary hover:bg-surface/70 hover:text-text-primary"
          :title="t('Common.閉じる')"
          @click="clipboardStore.clearTargetSlot()"
        >
          <IconClose class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="flex flex-col gap-1.5 rounded-md border border-accent/45 bg-surface p-2 shadow-xs">
        <div class="flex items-center gap-2">
          <img
            :src="assetUrl(`img/ship/banner/${props.targetShip.data.id}.png`)"
            :alt="targetShipName"
            draggable="false"
            class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain"
          />
          <div class="min-w-0 flex-1">
            <div class="text-[10px] font-bold text-accent tabular-nums">Lv {{ props.targetShip.level }}</div>
            <div class="truncate text-xs font-semibold text-text-primary">{{ targetShipName }}</div>
          </div>
        </div>

        <!-- Current equipped icons preview -->
        <div class="flex min-h-[20px] flex-wrap items-center gap-1 rounded border border-border-subtle/75 bg-elevated/50 px-1.5 py-0.5">
          <template v-if="targetShipHasAnyIcon">
            <template v-for="(it, idx) in props.targetShip.items" :key="idx">
              <img
                v-if="it.data.iconTypeId > 0"
                :src="assetUrl(`img/type/icon${it.data.iconTypeId}.png`)"
                :alt="itemName(it.data.name)"
                :title="itemName(it.data.name)"
                draggable="false"
                class="h-3.5 w-3.5 shrink-0 object-contain"
              />
            </template>
            <template v-if="props.targetShip.exItem.data.iconTypeId > 0">
              <span class="mx-0.5 h-3 w-px bg-border-strong/70"></span>
              <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-accent-soft text-[8.5px] font-bold text-accent">
                {{ t('UI.増') }}
              </span>
              <img
                :src="assetUrl(`img/type/icon${props.targetShip.exItem.data.iconTypeId}.png`)"
                :alt="itemName(props.targetShip.exItem.data.name)"
                :title="itemName(props.targetShip.exItem.data.name)"
                draggable="false"
                class="h-3.5 w-3.5 shrink-0 object-contain"
              />
            </template>
          </template>
          <span v-else class="text-[10px] text-text-muted">{{ t('Fleet.未装備') }}</span>
        </div>

        <UiButton
          variant="primary"
          size="xs"
          class="w-full gap-1 text-[11px]"
          :class="props.isMobile ? 'h-7' : 'h-6.5'"
          @click="handleAddTarget"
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
        {{ t('UI.対象選択案内艦娘クリップボード') }}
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
        <div class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <IconClipboardOutline class="h-3.5 w-3.5 shrink-0 text-text-muted" />
            <span class="truncate text-xs font-semibold text-text-primary">
              {{ t('UI.保存済み一覧') }}
            </span>
            <span class="rounded-full bg-subtle px-1.5 text-[10px] font-semibold leading-tight text-text-secondary tabular-nums">
              {{ clipboardStore.count }}
            </span>
          </div>

          <UiButton
            v-if="!props.isMobile"
            variant="ghost"
            size="xs"
            class="h-6.5 gap-1 px-2 text-[11px] text-status-danger hover:bg-status-danger-soft hover:text-status-danger"
            :disabled="!clipboardStore.hasUnpinned"
            :title="t('UI.未ピン留めをリセット')"
            @click="clipboardStore.clearUnpinned()"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
            <span>{{ t('Common.リセット') }}</span>
          </UiButton>
        </div>

        <!-- Quick search when 6+ entries -->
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
          v-if="clipboardStore.count === 0"
          class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
        >
          <div class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
            <IconClipboardOutline class="h-5 w-5" />
          </div>
          <p class="text-xs font-semibold text-text-primary">
            {{ t('UI.クリップボードが空です') }}
          </p>
          <p class="max-w-[16rem] text-[11px] leading-relaxed text-text-secondary">
            {{ t('UI.艦娘クリップボード案内') }}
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
            <ShipClipboardItemCard
              v-for="(entry, idx) in filteredPinned"
              :key="entry.id"
              :entry="entry"
              :can-drag="!props.isMobile"
              show-deploy-action
              :deploy-label="deployLabel"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredPinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredPinned.length - 1"
              @deploy="emit('deploy', entry.ship)"
              @toggle-pin="clipboardStore.togglePin(entry.id)"
              @remove="clipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => clipboardStore.setMemo(entry.id, memo)"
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
            <ShipClipboardItemCard
              v-for="(entry, idx) in filteredUnpinned"
              :key="entry.id"
              :entry="entry"
              :can-drag="!props.isMobile"
              show-deploy-action
              :deploy-label="deployLabel"
              :show-move-buttons="!props.isMobile && !isFiltering && filteredUnpinned.length > 1"
              :can-move-up="idx > 0"
              :can-move-down="idx < filteredUnpinned.length - 1"
              @deploy="emit('deploy', entry.ship)"
              @toggle-pin="clipboardStore.togglePin(entry.id)"
              @remove="clipboardStore.removeEntry(entry.id)"
              @update-memo="(memo) => clipboardStore.setMemo(entry.id, memo)"
              @move-up="moveEntryInGroup(false, idx, -1)"
              @move-down="moveEntryInGroup(false, idx, 1)"
            />
          </section>

          <div
            v-if="isFiltering && filteredPinned.length === 0 && filteredUnpinned.length === 0"
            class="py-8 text-center text-xs text-text-muted"
          >
            {{ t('UI.該当する艦娘がありません') }}
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
