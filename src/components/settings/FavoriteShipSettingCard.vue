<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconStarOutline from '~icons/mdi/star-outline';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import Const from '@/classes/const';
import { formatShipName } from '@/lib/shipDisplayHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiSwitch } from '@/components/ui';
import FavoriteShipPickerDialog from './FavoriteShipPickerDialog.vue';

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const pickerOpen = ref(false);
const imgStage = ref<'remodel' | 'banner' | 'none'>('remodel');
const bgStage = ref<'character_up' | 'remodel' | 'none'>('character_up');

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

const favoriteShip = computed(() => {
  const id = setting.value.favoriteShipId;
  if (!id) return undefined;
  return masterStore.ships.find((s) => s.id === id);
});

watch(
  () => setting.value.favoriteShipId,
  () => {
    imgStage.value = 'remodel';
    bgStage.value = 'character_up';
  },
);

const previewImgSrc = computed(() => {
  const id = setting.value.favoriteShipId;
  if (!id || imgStage.value === 'none') return '';
  return assetUrl(`img/ship/${imgStage.value}/${id}.png`);
});

const bgPreviewImgSrc = computed(() => {
  const id = setting.value.favoriteShipId;
  if (!id || bgStage.value === 'none') return '';
  return assetUrl(`img/ship/${bgStage.value}/${id}.png`);
});

const displayName = computed(() => {
  if (!favoriteShip.value) {
    return setting.value.favoriteShipId > 0
      ? `ID ${setting.value.favoriteShipId}`
      : t('Setting.未設定');
  }
  return formatShipName(favoriteShip.value, needTrans.value, t);
});

const shipTypeName = computed(() => {
  const ship = favoriteShip.value;
  if (!ship) return '';
  const typeDef = Const.SHIP_TYPES_ALT.find((item) => item.types.includes(ship.type));
  if (!typeDef) return '';
  return locale.value !== 'ja' ? t(`SType.${typeDef.text}`) : typeDef.text;
});

function handleImgError(): void {
  imgStage.value = imgStage.value === 'remodel' ? 'banner' : 'none';
}

function handleBgPreviewError(): void {
  bgStage.value = bgStage.value === 'character_up' ? 'remodel' : 'none';
}

function handleSelectShip(shipId: number): void {
  void settingStore.setFavoriteShipId(shipId);
}

function handleToggleBackground(show: boolean): void {
  void settingStore.setShowFavoriteShipBackground(show);
}
</script>

<template>
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
      <IconStarOutline class="h-4 w-4 text-accent" />
      <span>{{ t('Setting.好きな艦娘（秘書艦）') }}</span>
    </header>

    <p class="text-[11px] leading-relaxed text-text-secondary">
      {{ t('Setting.好きな艦娘の説明') }}
    </p>

    <!-- Selected ship row -->
    <div class="flex flex-wrap items-center gap-2 rounded-md border border-border-subtle bg-elevated/60 p-2">
      <div class="flex h-10 w-32 shrink-0 items-center justify-center overflow-hidden rounded border border-border-subtle bg-surface">
        <img
          v-if="previewImgSrc"
          :src="previewImgSrc"
          :alt="displayName"
          draggable="false"
          class="h-full w-full object-contain"
          @error="handleImgError"
        />
        <span v-else class="text-[10px] text-text-muted">{{ t('Setting.未設定') }}</span>
      </div>

      <div class="min-w-0 flex-1">
        <div class="truncate text-xs font-medium text-text-primary">{{ displayName }}</div>
        <div v-if="favoriteShip" class="flex items-center gap-1.5 text-[10px] text-text-muted tabular-nums">
          <span v-if="shipTypeName">{{ shipTypeName }}</span>
          <span>id {{ favoriteShip.id }}</span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <UiButton variant="secondary" size="sm" @click="pickerOpen = true">
          <IconSwapHorizontal class="h-3.5 w-3.5" />
          <span>{{ t('Setting.艦娘を選択') }}</span>
        </UiButton>
        <UiButton
          v-if="setting.favoriteShipId > 0"
          variant="ghost"
          size="icon"
          class="h-7 w-7"
          :aria-label="t('Setting.未設定に戻す')"
          @click="handleSelectShip(0)"
        >
          <IconClose class="h-3.5 w-3.5" />
        </UiButton>
      </div>
    </div>

    <!-- Background toggle -->
    <div class="flex flex-col gap-1.5">
      <UiSwitch
        :model-value="setting.showFavoriteShipBackground"
        :disabled="setting.favoriteShipId <= 0"
        :label="t('Setting.画面背景に表示する')"
        @update:model-value="handleToggleBackground"
      />
      <div
        v-if="setting.favoriteShipId > 0 && setting.showFavoriteShipBackground && bgPreviewImgSrc"
        class="relative h-28 overflow-hidden rounded-md border border-border-subtle bg-app"
      >
        <div class="relative z-[1] flex h-full flex-col justify-center gap-1 px-3 text-[10px] text-text-muted">
          <span class="font-medium text-text-secondary">{{ t('Setting.背景表示プレビュー') }}</span>
          <span>{{ displayName }}</span>
        </div>
        <img
          :src="bgPreviewImgSrc"
          alt=""
          aria-hidden="true"
          draggable="false"
          class="fav-bg-preview pointer-events-none absolute top-0 right-0 h-full w-40 select-none object-cover object-top opacity-[0.28] dark:opacity-[0.32]"
          @error="handleBgPreviewError"
        />
      </div>
    </div>

    <FavoriteShipPickerDialog
      v-model:open="pickerOpen"
      :selected-ship-id="setting.favoriteShipId"
      @select="handleSelectShip"
    />
  </section>
</template>

<style scoped>
.fav-bg-preview {
  mask-image: linear-gradient(to right, transparent 0%, black 26%, black 100%);
}
</style>
