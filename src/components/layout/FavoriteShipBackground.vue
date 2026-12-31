<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';

const settingStore = useSettingStore();

const imgStage = ref<'character_up' | 'remodel' | 'none'>('character_up');

const favoriteShipId = computed(() => settingStore.setting.favoriteShipId);
const isEnabled = computed(
  () => favoriteShipId.value > 0 && settingStore.setting.showFavoriteShipBackground,
);

watch(favoriteShipId, () => {
  imgStage.value = 'character_up';
});

const imageSrc = computed(() => {
  if (!isEnabled.value || imgStage.value === 'none') return '';
  return assetUrl(`img/ship/${imgStage.value}/${favoriteShipId.value}.png`);
});

function handleImgError(): void {
  imgStage.value = imgStage.value === 'character_up' ? 'remodel' : 'none';
}
</script>

<template>
  <div
    v-if="imageSrc"
    class="kc-capture-hide pointer-events-none fixed right-0 bottom-0 z-0 overflow-hidden select-none"
    aria-hidden="true"
  >
    <img
      :src="imageSrc"
      alt=""
      draggable="false"
      class="favorite-ship-bg-img max-h-[72vh] max-w-[72vw] object-contain object-right-bottom opacity-[0.16] dark:opacity-[0.18] sm:max-h-[78vh] sm:max-w-[440px] lg:max-h-[84vh] lg:max-w-[480px]"
      @error="handleImgError"
    />
  </div>
</template>

<style scoped>
.favorite-ship-bg-img {
  mask-image: linear-gradient(to right, transparent 0%, black 18%, black 100%);
}
</style>
