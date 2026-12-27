<script setup lang="ts">
import { useVirtualizer } from '@tanstack/vue-virtual';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import type Enemy from '@/classes/enemy/enemy';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import {
  buildEnemyPickerGroups,
  flattenEnemyGroupsToVirtualRows,
  getAvailableEnemyShipTypes,
  type EnemyPickerVirtualRow,
} from '@/composables/enemyPickerFilter';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiDialog, UiInput, UiSwitch, UiTooltip } from '@/components/ui';
import EnemyTooltip from './EnemyTooltip.vue';

interface Props {
  open: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [enemy: EnemyMaster];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();

const keyword = ref('');
const isLandBase = ref(false);
const typeIndex = ref(0);
const isMobile = ref(false);
const scrollEl = ref<HTMLElement | null>(null);
const containerWidth = ref(960);
let resizeObserver: ResizeObserver | null = null;

function updateViewport(): void {
  isMobile.value = window.innerWidth < 640;
  if (scrollEl.value) {
    containerWidth.value = scrollEl.value.clientWidth;
  }
}

onMounted(() => {
  updateViewport();
  window.addEventListener('resize', updateViewport);
  if (typeof ResizeObserver !== 'undefined' && scrollEl.value) {
    resizeObserver = new ResizeObserver(() => {
      if (scrollEl.value) containerWidth.value = scrollEl.value.clientWidth;
    });
    resizeObserver.observe(scrollEl.value);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateViewport);
  resizeObserver?.disconnect();
});

watch(
  () => scrollEl.value,
  (el, prev) => {
    if (prev && resizeObserver) resizeObserver.unobserve(prev);
    if (el) {
      containerWidth.value = el.clientWidth;
      if (typeof ResizeObserver !== 'undefined') {
        if (!resizeObserver) {
          resizeObserver = new ResizeObserver(() => {
            if (scrollEl.value) containerWidth.value = scrollEl.value.clientWidth;
          });
        }
        resizeObserver.observe(el);
      }
    }
  },
);

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    updateViewport();
    if (scrollEl.value) scrollEl.value.scrollTop = 0;
  },
);

const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => isNotJapanese.value && !settingStore.setting.nameIsNotTranslate);

const typeTabs = computed(() => getAvailableEnemyShipTypes(masterStore.defaultEnemies));
const selectedType = computed(() => typeTabs.value[typeIndex.value] ?? typeTabs.value[0]);

const groups = computed(() => buildEnemyPickerGroups({
  defaultEnemies: masterStore.defaultEnemies,
  manualEnemies: stockStore.manualEnemies,
  items: masterStore.items,
  keyword: keyword.value,
  isLandBase: isLandBase.value,
  selectedType: selectedType.value,
  needTrans: needTrans.value,
  translate: t,
}));

const colCount = computed(() => {
  const w = containerWidth.value;
  if (w < 560) return 1;
  if (w < 840) return 2;
  if (w < 1100) return 3;
  return 4;
});

const virtualRows = computed(() => flattenEnemyGroupsToVirtualRows(groups.value, colCount.value));

const virtualizerOptions = computed(() => ({
  count: virtualRows.value.length,
  getScrollElement: () => scrollEl.value,
  estimateSize: (index: number) => (virtualRows.value[index]?.kind === 'header' ? 28 : 44),
  overscan: 10,
  // 行高が混在するため毎回新しい getItemKey を渡してキャッシュ不整合を防ぐ
  getItemKey: (index: number) => virtualRows.value[index]?.key ?? index,
}));

const rowVirtualizer = useVirtualizer(virtualizerOptions);

const typeBarDisabled = computed(() => keyword.value.trim().length > 0 || isLandBase.value);

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${colCount.value}, minmax(0, 1fr))`,
}));

function asHeaderRow(row: EnemyPickerVirtualRow | undefined): { kind: 'header'; key: string; name: string } | null {
  return row && row.kind === 'header' ? row : null;
}

function asCardsRow(row: EnemyPickerVirtualRow | undefined): { kind: 'cards'; key: string; enemies: Enemy[] } | null {
  return row && row.kind === 'cards' ? row : null;
}

function getEnemyName(name: string): string {
  return formatEnemyDisplayName(name, needTrans.value, t);
}

function handleOpenAutoFocus(event: Event): void {
  if (!isMobile.value) return;
  event.preventDefault();
  (event.target as HTMLElement | null)?.focus();
}

function handleSelectEnemy(enemy: EnemyMaster): void {
  emit('select', enemy);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Enemies.敵艦選択')"
    hide-header
    :class="`flex flex-col overflow-hidden p-0 ${isMobile ? 'h-[94vh] w-[98vw] max-w-none' : 'h-[86vh] w-[min(96vw,74rem)] max-w-none'}`"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="(val) => emit('update:open', val)"
    @open-auto-focus="handleOpenAutoFocus"
  >
    <!-- Header -->
    <div class="flex shrink-0 items-center justify-between border-b border-border-subtle px-3 py-2">
      <h3 class="text-sm font-semibold text-text-primary">{{ t('Enemies.敵艦選択') }}</h3>
      <UiButton variant="ghost" size="icon" @click="emit('update:open', false)">
        <IconClose class="h-4 w-4" />
      </UiButton>
    </div>

    <!-- Search & filter -->
    <div class="flex shrink-0 flex-col gap-2 border-b border-border-subtle bg-subtle/30 px-3 py-2">
      <div class="flex flex-wrap items-center gap-3">
        <div class="relative w-full sm:w-72">
          <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput
            v-model="keyword"
            :placeholder="t('ItemList.図鑑id 名称検索')"
            class="h-7 pl-7 pr-7 text-xs"
          />
          <button
            v-if="keyword"
            type="button"
            class="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:bg-subtle hover:text-text-primary"
            @click="keyword = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>

        <UiSwitch v-model="isLandBase" :label="t('Enemies.地上施設')" />
      </div>

      <div
        class="flex flex-wrap gap-1"
        :class="typeBarDisabled ? 'pointer-events-none opacity-40' : ''"
      >
        <button
          v-for="(tab, idx) in typeTabs"
          :key="tab.text"
          type="button"
          class="cursor-pointer rounded border px-2 py-1 text-[11px] font-medium transition-colors"
          :class="idx === typeIndex
            ? 'border-accent/60 bg-accent-soft text-accent'
            : 'border-transparent text-text-secondary hover:bg-subtle hover:text-text-primary'"
          @click="typeIndex = idx; if (scrollEl) scrollEl.scrollTop = 0;"
        >
          {{ isNotJapanese ? t(`SType.${tab.text}`) : tab.text }}
        </button>
      </div>
    </div>

    <!-- Virtual list -->
    <div ref="scrollEl" class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2">
      <div
        v-if="virtualRows.length === 0"
        class="flex h-40 items-center justify-center text-xs text-text-muted"
      >
        {{ t('UI.該当する敵艦がありません') }}
      </div>
      <div
        v-else
        class="relative w-full"
        :style="{ height: `${rowVirtualizer.getTotalSize()}px` }"
      >
        <div
          v-for="vRow in rowVirtualizer.getVirtualItems()"
          :key="String(vRow.key)"
          class="absolute left-0 top-0 w-full"
          :style="{
            height: `${vRow.size}px`,
            transform: `translateY(${vRow.start}px)`,
          }"
        >
          <template v-if="asHeaderRow(virtualRows[vRow.index])">
            <div class="flex h-7 items-center gap-2 px-1">
              <span class="shrink-0 text-[11px] font-medium text-text-secondary">
                {{ needTrans ? t(asHeaderRow(virtualRows[vRow.index])!.name) : asHeaderRow(virtualRows[vRow.index])!.name }}
              </span>
              <span class="h-px flex-1 bg-border-subtle"></span>
            </div>
          </template>

          <template v-else-if="asCardsRow(virtualRows[vRow.index])">
            <div class="grid gap-1 px-0.5 py-0.5" :style="gridStyle">
              <UiTooltip
                v-for="enemy in asCardsRow(virtualRows[vRow.index])!.enemies"
                :key="enemy.data.id"
                :disabled="isMobile"
                :delay-duration="Math.max(settingStore.setting.popUpCount, 10)"
                side="bottom"
                align="start"
                follow-cursor
                class="max-w-[calc(100vw-16px)] p-2.5"
              >
                <button
                  type="button"
                  class="flex h-[38px] w-full cursor-pointer items-center gap-1.5 rounded border border-transparent px-1.5 py-1 text-left transition-colors hover:border-border-subtle hover:bg-subtle/70"
                  @click="handleSelectEnemy(enemy.data)"
                >
                  <div class="relative h-[30px] w-[120px] shrink-0 overflow-hidden rounded-xs bg-subtle/40">
                    <img
                      :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                      :alt="getEnemyName(enemy.data.name)"
                      class="h-[30px] w-[120px] object-contain"
                      loading="lazy"
                    />
                    <img
                      v-if="enemy.hasRadar"
                      :src="assetUrl('img/type/icon11.png')"
                      alt=""
                      class="absolute right-0 top-0 h-[18px] w-[18px] rounded-full bg-black/75 p-0.5"
                    />
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 text-[10px] text-text-secondary tabular-nums whitespace-nowrap">
                      <span class="font-semibold text-accent">id {{ enemy.data.id }}</span>
                      <span>{{ t('Common.耐久') }} <strong class="text-text-primary">{{ enemy.data.hp }}</strong></span>
                      <span>{{ t('Common.装甲') }} <strong class="text-text-primary">{{ enemy.data.armor }}</strong></span>
                    </div>
                    <div
                      class="truncate text-[11px] font-medium"
                      :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'"
                    >
                      {{ getEnemyName(enemy.data.name) }}
                    </div>
                  </div>
                </button>
                <template #content>
                  <EnemyTooltip :enemy="enemy" />
                </template>
              </UiTooltip>
            </div>
          </template>
        </div>
      </div>
    </div>
  </UiDialog>
</template>
