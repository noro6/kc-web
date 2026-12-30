<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconHumanGreetingVariant from '~icons/mdi/human-greeting-variant';
import IconLoading from '~icons/mdi/loading';
import IconMagnify from '~icons/mdi/magnify';
import { DIFFICULTY_LEVEL } from '@/classes/const';
import type { UploadedPreset } from '@/classes/interfaces/uploadedPreset';
import PresetShare from '@/classes/saveData/presetShare';
import { serializeCalcManagerToString } from '@/classes/saveData/saveDataRecord';
import ScrollToTopButton from '@/components/layout/ScrollToTopButton.vue';
import PresetFleetCard from '@/components/saveData/PresetFleetCard.vue';
import PresetSearchPanel from '@/components/saveData/PresetSearchPanel.vue';
import {
  buildWorldAreaGroups,
} from '@/composables/worldPickerLogic';
import {
  buildPresetWorldTabs,
  findPresetMapOption,
} from '@/lib/presetListHelper';
import {
  convertPresetRecordsToUploadedPresets,
  presetApiLevelToDifficulty,
  presetDifficultyToApiLevel,
} from '@/lib/shareHelper';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiButton } from '@/components/ui';

const STEP = 20;

const { t } = useI18n();
const router = useRouter();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const stockStore = useStockStore();
const ui = useUiStore();

const selectedArea = ref(11);
const level = ref<number>(DIFFICULTY_LEVEL.HARD);
const presetList = shallowRef<UploadedPreset[]>([]);
const isLoading = ref(false);
const hasSearched = ref(false);
const lastMap = ref(0);
const lastLevel = ref(0);
const nextCursor = ref<string | null>(null);

const areaGroups = computed(() =>
  buildWorldAreaGroups(masterStore.worlds, masterStore.maps),
);

const worldTabs = computed(() =>
  buildPresetWorldTabs(masterStore.worlds, masterStore.maps),
);

const lastMapOption = computed(() =>
  lastMap.value > 0 ? findPresetMapOption(worldTabs.value, lastMap.value) : undefined,
);

const resultMapLabel = computed(() =>
  lastMapOption.value ? `${lastMapOption.value.code} ${lastMapOption.value.name}` : '',
);

const isSameSearchCondition = computed(
  () => lastMap.value === selectedArea.value && lastLevel.value === level.value,
);

const enabledMoreLoad = computed(
  () => !!nextCursor.value && isSameSearchCondition.value,
);

const searchDisabled = computed(
  () => !masterStore.completed || isLoading.value || isSameSearchCondition.value,
);

function handleUpdateSelectedArea(area: number): void {
  if (Number.isFinite(area) && area > 0) {
    selectedArea.value = area;
    isLoading.value = false;
  }
}

function handleUpdateLevel(nextLevel: number): void {
  if (Number.isFinite(nextLevel)) {
    level.value = nextLevel;
    isLoading.value = false;
  }
}

onMounted(() => {
  if (stockStore.searchedList.length > 0) {
    presetList.value = stockStore.searchedList;
    nextCursor.value = stockStore.searchedNextCursor;
    hasSearched.value = true;
    const first = stockStore.searchedList[0];
    if (first.map > 0) {
      const restoredLevel = presetApiLevelToDifficulty(first.map, first.level);
      selectedArea.value = first.map;
      level.value = restoredLevel;
      lastMap.value = first.map;
      lastLevel.value = restoredLevel;
    }
  }
});

async function searchPreset(): Promise<void> {
  if (isLoading.value) return;
  const isMoreLoad = enabledMoreLoad.value;
  if (!isMoreLoad) {
    presetList.value = [];
    nextCursor.value = null;
  }

  isLoading.value = true;
  hasSearched.value = true;
  try {
    const apiLevel = presetDifficultyToApiLevel(selectedArea.value, level.value);
    const cursor = isMoreLoad ? nextCursor.value : null;

    lastMap.value = selectedArea.value;
    lastLevel.value = level.value;

    const res = await PresetShare.search({
      map: selectedArea.value,
      level: apiLevel,
      cursor,
      limit: STEP,
    });
    if (!res.ok) {
      throw new Error(`presets search failed: ${res.status}`);
    }

    const fetched = convertPresetRecordsToUploadedPresets(
      res.data.items,
      masterStore.items,
      masterStore.ships,
      masterStore.defaultEnemies,
    );

    presetList.value = isMoreLoad ? presetList.value.concat(fetched) : fetched;
    nextCursor.value = res.data.nextCursor;
    stockStore.setSearchedList(presetList.value, nextCursor.value);
  } catch (error) {
    console.error(error);
    if (!isMoreLoad) {
      presetList.value = [];
      lastMap.value = 0;
      lastLevel.value = 0;
    }
    ui.notify(t('UI.編成データ読み込み中にエラーが発生しました。'), 'error');
  } finally {
    isLoading.value = false;
  }
}

async function expandPreset(preset: UploadedPreset): Promise<void> {
  await saveDataStore.createImportedDeck({
    name: preset.name,
    remarks: preset.memo,
    manager: serializeCalcManagerToString(preset.manager),
    isExternal: false,
  });
  ui.notify(t('Home.編成を展開しました。'), 'success');
  void router.push('/aircalc');
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-[1360px] flex-col gap-4 px-3 py-4 sm:px-5 sm:py-5">
    <!-- Page header -->
    <header class="flex items-center gap-3">
      <span class="page-header-icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
        <IconHumanGreetingVariant class="h-5 w-5" />
      </span>
      <div class="min-w-0">
        <h1 class="truncate text-lg font-semibold tracking-tight text-text-primary">
          {{ t('Home.みんなの編成') }}
        </h1>
        <p class="truncate text-xs text-text-secondary">
          {{ t('Home.他の人がアップロードした編成データを閲覧できます。') }}
        </p>
      </div>
    </header>

    <!-- Search panel -->
    <PresetSearchPanel
      :area-groups="areaGroups"
      :selected-area="selectedArea"
      :level="level"
      :disabled="!masterStore.completed"
      :search-disabled="searchDisabled"
      :result-count="presetList.length"
      :has-searched="hasSearched"
      :result-map-label="resultMapLabel"
      :result-map-is-event="lastMapOption?.isEvent ?? false"
      @update:selected-area="handleUpdateSelectedArea"
      @update:level="handleUpdateLevel"
      @search="searchPreset"
    />

    <!-- Initial loading skeleton -->
    <div
      v-if="isLoading && presetList.length === 0"
      class="grid grid-cols-1 gap-3.5 xl:grid-cols-2"
    >
      <div
        v-for="n in 4"
        :key="n"
        class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3.5 animate-pulse"
      >
        <div class="flex items-start justify-between gap-3 border-b border-border-subtle/70 pb-2.5">
          <div class="flex flex-1 flex-col gap-2">
            <div class="h-4 w-2/3 rounded bg-subtle"></div>
            <div class="flex gap-1.5">
              <div class="h-4 w-16 rounded bg-subtle"></div>
              <div class="h-4 w-12 rounded bg-subtle"></div>
              <div class="h-4 w-14 rounded bg-subtle"></div>
            </div>
          </div>
          <div class="h-6 w-24 shrink-0 rounded bg-subtle"></div>
        </div>
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          <div v-for="s in 6" :key="s" class="h-12 rounded-md bg-subtle/80"></div>
        </div>
        <div class="h-10 rounded-lg bg-subtle/60"></div>
      </div>
    </div>

    <!-- Results grid -->
    <template v-else-if="presetList.length > 0">
      <div class="grid grid-cols-1 items-start gap-3.5 xl:grid-cols-2">
        <PresetFleetCard
          v-for="(preset, i) in presetList"
          :key="`${preset.id}_${i}`"
          :preset="preset"
          @expand="expandPreset"
        />
      </div>

      <!-- Load more -->
      <div v-if="enabledMoreLoad" class="flex justify-center pt-1">
        <UiButton
          variant="secondary"
          size="sm"
          class="min-w-52 justify-center"
          :disabled="isLoading"
          @click="searchPreset"
        >
          <IconLoading v-if="isLoading" class="h-4 w-4 animate-spin" />
          <span>{{ t('Common.さらに読み込む') }}</span>
        </UiButton>
      </div>
    </template>

    <!-- Empty state -->
    <div
      v-else
      class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong/70 bg-surface/60 px-4 py-14 text-center"
    >
      <span class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
        <IconMagnify class="h-5 w-5" />
      </span>
      <p class="text-xs font-medium text-text-secondary">
        {{ hasSearched ? t('UI.該当する編成が見つかりませんでした。') : t('UI.検索条件を選んで検索してください。') }}
      </p>
    </div>

    <!-- Disclaimer footer -->
    <footer class="mt-4 border-t border-border-subtle pt-3 text-[11px] leading-relaxed text-text-muted">
      <p>{{ t('Home.著作権法第32条に基づき画像を引用し、著作権は権利者様へ帰属します。権利者様側からの画像等の削除の依頼や警告には速やかに対処いたします。') }}</p>
      <p>{{ t('Home.また、本サイトの情報、計算結果によって受けた利益・損害その他あらゆる事象については一切の責任を負いません。') }}</p>
    </footer>

    <ScrollToTopButton />
  </div>
</template>

<style scoped>
.page-header-icon {
  --page-accent: oklch(0.6 0.15 68);
  background-color: color-mix(in oklch, var(--page-accent) 15%, transparent);
  border-color: color-mix(in oklch, var(--page-accent) 30%, transparent);
  color: var(--page-accent);
}

html[data-theme-mode='dark'] .page-header-icon {
  --page-accent: oklch(0.77 0.15 72);
}
</style>
