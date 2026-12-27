<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import CommonCalc from '@/classes/commonCalc';
import Const from '@/classes/const';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiPopover } from '@/components/ui';

interface Props {
  hideTitle?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  hideTitle: false,
});

const { t } = useI18n();
const settingStore = useSettingStore();

const openKey = ref<string | null>(null);

const levels = computed(() => settingStore.setting.planeInitialLevels);
const profBorders = Const.PROF_LEVEL_BORDER;

function getTypeName(typeId: number): string {
  const found = Const.ITEM_API_TYPE.find((v) => v.id === typeId);
  return found ? t(`EType.${found.name}`) : '';
}

function getProfIcon(level: number): string {
  return assetUrl(`img/util/prof${CommonCalc.getProfLevel(level)}.png`);
}

function setLevelForIndex(index: number, profIndex: number): void {
  const nextValue = profBorders[profIndex] ?? 0;
  const nextLevels = levels.value.map((entry, idx) =>
    idx === index ? { ...entry, level: nextValue } : { ...entry },
  );
  openKey.value = null;
  void settingStore.patchSetting({ planeInitialLevels: nextLevels });
}

function setAllLevels(profIndex: number): void {
  const nextValue = profBorders[profIndex] ?? 0;
  const nextLevels = levels.value.map((entry) => ({ ...entry, level: nextValue }));
  openKey.value = null;
  void settingStore.patchSetting({ planeInitialLevels: nextLevels });
}

function setPopoverOpen(key: string, open: boolean): void {
  if (open) {
    openKey.value = key;
  } else if (openKey.value === key) {
    openKey.value = null;
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div v-if="!props.hideTitle" class="text-[11px] font-medium text-text-secondary">
      {{ t('Setting.装備選択時のデフォルト熟練度') }}
    </div>

    <div class="grid grid-cols-1 gap-1 sm:grid-cols-2">
      <UiPopover
        v-for="(item, idx) in levels"
        :key="item.id"
        :open="openKey === `item-${item.id}`"
        align="end"
        class="w-auto p-1.5"
        @update:open="(val) => setPopoverOpen(`item-${item.id}`, val)"
      >
        <template #trigger>
          <button
            type="button"
            class="flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-elevated px-2 text-left transition-colors hover:border-border-strong hover:bg-subtle"
          >
            <img
              :src="assetUrl(`img/type/type${item.id}.png`)"
              :alt="getTypeName(item.id)"
              class="h-6 w-6 shrink-0 object-contain"
            />
            <span class="min-w-0 flex-1 truncate text-[11px] text-text-primary">
              {{ getTypeName(item.id) }}
            </span>
            <span class="inline-flex shrink-0 items-center gap-1">
              <img :src="getProfIcon(item.level)" alt="" class="h-5 w-4 shrink-0 object-contain" />
              <span class="w-6 text-right text-[11px] font-semibold leading-none text-text-primary tabular-nums">
                {{ item.level }}
              </span>
            </span>
          </button>
        </template>

        <div class="grid grid-cols-9 gap-0.5">
          <button
            v-for="(border, profIdx) in profBorders"
            :key="profIdx"
            type="button"
            class="flex w-9 cursor-pointer flex-col items-center gap-0.5 rounded px-1 py-1.5 transition-colors hover:bg-subtle"
            :class="item.level === border ? 'bg-accent-soft ring-1 ring-accent' : ''"
            @click="setLevelForIndex(idx, profIdx)"
          >
            <img :src="assetUrl(`img/util/prof${profIdx}.png`)" alt="" class="h-5 w-4 object-contain" />
            <span class="text-[11px] font-semibold text-text-primary tabular-nums">{{ border }}</span>
          </button>
        </div>
      </UiPopover>
    </div>

    <UiPopover
      :open="openKey === 'batch'"
      align="center"
      class="w-auto p-1.5"
      @update:open="(val) => setPopoverOpen('batch', val)"
    >
      <template #trigger>
        <UiButton variant="secondary" size="sm" class="w-full justify-center">
          {{ t('Common.一括変更') }}
        </UiButton>
      </template>

      <div class="grid grid-cols-9 gap-0.5">
        <button
          v-for="(border, profIdx) in profBorders"
          :key="profIdx"
          type="button"
          class="flex w-9 cursor-pointer flex-col items-center gap-0.5 rounded px-1 py-1.5 transition-colors hover:bg-subtle"
          @click="setAllLevels(profIdx)"
        >
          <img :src="assetUrl(`img/util/prof${profIdx}.png`)" alt="" class="h-5 w-4 object-contain" />
          <span class="text-[11px] font-semibold text-text-primary tabular-nums">{{ border }}</span>
        </button>
      </div>
    </UiPopover>
  </div>
</template>
