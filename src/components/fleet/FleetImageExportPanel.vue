<script setup lang="ts">
import { generate } from 'gkcoi';
import type { Lang } from 'gkcoi/dist/lang';
import type { DeckBuilder, Theme } from 'gkcoi/dist/type';
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconContentSave from '~icons/mdi/content-save';
import IconGithub from '~icons/mdi/github';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import CalcManager from '@/classes/calcManager';
import Convert from '@/classes/convert';
import FleetInfo from '@/classes/fleet/fleetInfo';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiSelect } from '@/components/ui';

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();

const theme = ref<Theme>('dark');
const lang = ref<Lang>(locale.value === 'en' ? 'en' : 'jp');
const outputTargets = ref<boolean[]>([]);
const generating = ref(false);
const errorMessage = ref('');
const generatedCanvas = ref<HTMLCanvasElement | null>(null);
const previewEl = ref<HTMLElement | null>(null);

const themeOptions = [
  { value: 'dark', label: 'Dark' },
  { value: 'dark-ex', label: 'Dark(遠征)' },
  { value: 'light', label: 'Light' },
  { value: 'light-ex', label: 'Light(遠征)' },
  { value: 'white', label: 'White' },
  { value: '74lc', label: '74式(大型)' },
  { value: '74mc', label: '74式(中型)' },
  { value: '74sb', label: '74式(小型)' },
  { value: 'official', label: '公式' },
];

const langOptions = ['jp', 'en', 'kr', 'scn', 'tcn'].map((v) => ({ value: v, label: v }));

const fleetInfo = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.fleetInfo;
});

watch(
  () => fleetInfo.value.fleets.length,
  (count) => {
    const next = Array.from({ length: count }, (_, i) => outputTargets.value[i] ?? false);
    if (next.every((v) => !v)) {
      if (next.length > 0) next[0] = true;
      if (fleetInfo.value.isUnion && next.length > 1) next[1] = true;
    }
    outputTargets.value = next;
  },
  { immediate: true },
);

const invalidTargets = computed(() => {
  const count = outputTargets.value.filter(Boolean).length;
  return count === 0 || count > 4;
});

function toggleTarget(idx: number): void {
  const next = outputTargets.value.slice();
  next[idx] = !next[idx];
  outputTargets.value = next;
}

async function generateImage(): Promise<void> {
  generating.value = true;
  errorMessage.value = '';
  generatedCanvas.value = null;
  if (previewEl.value) previewEl.value.innerHTML = '';

  const manager = airCalcStore.calcManager;
  const targetFleets = manager.fleetInfo.fleets.filter((_, i) => Boolean(outputTargets.value[i]));
  if (targetFleets.every((f) => f.ships.every((s) => s.isEmpty || !s.isActive))) {
    errorMessage.value = t('Fleet.艦隊に艦娘が設定されていません。');
    generating.value = false;
    return;
  }

  try {
    const newManager = new CalcManager();
    newManager.fleetInfo = new FleetInfo({ info: manager.fleetInfo, fleets: targetFleets });
    newManager.airbaseInfo = new AirbaseInfo({ info: manager.airbaseInfo });

    const deck = Convert.createDeckBuilder(newManager, masterStore.cellInfos, true);
    if (deck.f1 && !Object.keys(deck.f1).length) delete deck.f1;
    if (deck.f2 && !Object.keys(deck.f2).length) delete deck.f2;
    if (deck.f3 && !Object.keys(deck.f3).length) delete deck.f3;
    if (deck.f4 && !Object.keys(deck.f4).length) delete deck.f4;

    const builder = Object.assign(deck, {
      lang: lang.value,
      theme: theme.value,
      cmt: saveDataStore.mainDeck?.remarks ?? '',
    }) as DeckBuilder;

    const canvas = await generate(builder, {
      start2URL: 'https://raw.githubusercontent.com/noro6/kc-web/master/public/START2.json',
      shipURL: 'https://raw.githubusercontent.com/noro6/kc-web/master/public/img/ship',
    });
    canvas.style.maxWidth = '100%';
    previewEl.value?.appendChild(canvas);
    generatedCanvas.value = canvas;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : String(error);
  } finally {
    generating.value = false;
  }
}

function saveImage(): void {
  if (!generatedCanvas.value) return;
  const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpg';
  const link = document.createElement('a');
  link.href = generatedCanvas.value.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
  link.download = `fleet_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
  link.click();
}
</script>

<template>
  <div class="flex flex-col gap-3 p-1 text-xs">
    <div class="flex flex-wrap items-center gap-3">
      <div class="w-36">
        <div class="mb-0.5 text-[10px] text-text-muted">Theme</div>
        <UiSelect
          :model-value="theme"
          :options="themeOptions"
          @update:model-value="(v) => { theme = v as Theme; }"
        />
      </div>
      <div class="w-24">
        <div class="mb-0.5 text-[10px] text-text-muted">Languages</div>
        <UiSelect
          :model-value="lang"
          :options="langOptions"
          @update:model-value="(v) => { lang = v as Lang; }"
        />
      </div>
      <div class="flex flex-wrap items-center gap-2.5 pt-3">
        <label
          v-for="(_, i) in fleetInfo.fleets"
          :key="i"
          class="inline-flex cursor-pointer items-center gap-1"
          :class="invalidTargets ? 'text-status-danger' : ''"
        >
          <input type="checkbox" :checked="outputTargets[i]" class="accent-accent" @change="toggleTarget(i)" />
          <span>{{ t('Fleet.第x艦隊', { number: i + 1 }) }}</span>
        </label>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <UiButton variant="primary" size="sm" :disabled="generating || invalidTargets" @click="generateImage">
        {{ t('Common.出力') }}
      </UiButton>
      <UiButton v-if="generatedCanvas" variant="secondary" size="sm" @click="saveImage">
        <IconContentSave class="h-3.5 w-3.5" />
        <span>{{ t('Common.保存') }}</span>
      </UiButton>
      <a
        href="https://github.com/Nishisonic/gkcoi/"
        target="_blank"
        rel="noopener noreferrer"
        class="ml-auto inline-flex items-center gap-1 rounded border border-border-subtle px-2 py-1 text-[11px] text-text-secondary hover:bg-subtle hover:text-text-primary"
      >
        <IconGithub class="h-3.5 w-3.5" />
        <span>Nishisonic/gkcoi</span>
      </a>
    </div>

    <div v-if="generating" class="flex h-28 items-center justify-center text-xs text-text-muted">
      {{ t('UI.計算中') }}
    </div>

    <div v-if="errorMessage" class="rounded-md border border-status-danger/60 bg-status-danger-soft px-3 py-2 text-[11px] text-status-danger">
      {{ errorMessage }}
    </div>

    <div ref="previewEl" class="overflow-x-auto"></div>
  </div>
</template>
