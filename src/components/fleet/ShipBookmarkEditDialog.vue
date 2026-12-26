<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHeart from '~icons/mdi/heart';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import ShipMaster from '@/classes/fleet/shipMaster';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { getEnabledShipTypes } from '@/composables/shipPickerFilter';
import { UiButton, UiDialog, UiInput } from '@/components/ui';

interface Props {
  open: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const keyword = ref('');
const bookmarkOnly = ref(false);
const finalOnly = ref(true);
const typeIndex = ref(0);

const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const bookmarks = computed(() => settingStore.setting.bookmarkedShipIds);
const types = computed(() => getEnabledShipTypes(masterStore.ships));

watch(
  () => props.open,
  (open) => {
    if (open) {
      keyword.value = '';
      bookmarkOnly.value = false;
    }
  },
);

const groupedShips = computed(() => {
  const all = masterStore.ships;
  const word = keyword.value.trim().toUpperCase();
  const bmSet = new Set(bookmarks.value);
  let filtered: ShipMaster[];

  if (word) {
    const num = Number(word);
    filtered = all.filter((v) => v.id === num || v.name.toUpperCase().includes(word));
  } else if (bookmarkOnly.value) {
    filtered = all.filter((v) => bmSet.has(v.id));
  } else {
    const def = types.value[typeIndex.value];
    filtered = def ? all.filter((v) => def.types.includes(v.type)) : all.slice();
    if (finalOnly.value) {
      filtered = filtered.filter((v) => v.isFinal);
    }
  }

  const groups: { typeName: string; ships: { data: ShipMaster; isBookmarked: boolean }[] }[] = [];
  for (let i = 0; i < Const.SHIP_TYPES_ALT_INFO.length; i += 1) {
    const info = Const.SHIP_TYPES_ALT_INFO[i];
    const ships = filtered
      .filter((v) => v.type2 === info.id)
      .sort((a, b) => a.sort - b.sort)
      .map((data) => ({ data, isBookmarked: bmSet.has(data.id) }));
    if (ships.length) groups.push({ typeName: info.name, ships });
  }
  return groups;
});

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function getTypeName(name: string): string {
  if (!isNotJapanese.value) return name;
  return Convert.getShipTypeNameArray(name).map((v) => (v ? String(t(v)) : '')).join('');
}

function toggleBookmark(shipId: number): void {
  const current = bookmarks.value;
  const next = current.includes(shipId)
    ? current.filter((id) => id !== shipId)
    : [...current, shipId];
  void settingStore.patchSetting({ bookmarkedShipIds: next });
}

function removeAll(): void {
  bookmarkOnly.value = false;
  void settingStore.patchSetting({ bookmarkedShipIds: [] });
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.お気に入り編集')"
    class="flex h-[82vh] w-[min(96vw,70rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex shrink-0 flex-wrap items-center gap-3 border-b border-border-subtle px-3 py-2">
      <div class="relative w-48">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          v-model="keyword"
          :placeholder="t('ItemList.図鑑id 名称検索')"
          class="h-8 pl-7 text-xs"
        />
      </div>
      <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs" :class="keyword ? 'opacity-40' : ''">
        <input v-model="bookmarkOnly" :disabled="Boolean(keyword)" type="checkbox" class="accent-accent" />
        <span>{{ t('Fleet.お気に入り') }}</span>
      </label>
      <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs" :class="keyword ? 'opacity-40' : ''">
        <input v-model="finalOnly" :disabled="Boolean(keyword)" type="checkbox" class="accent-accent" />
        <span>{{ t('Fleet.最終改造') }}</span>
      </label>
    </div>

    <div class="flex shrink-0 flex-wrap items-center gap-1 border-b border-border-subtle px-3 py-1.5">
      <button
        v-for="(def, idx) in types"
        :key="def.text"
        type="button"
        :disabled="Boolean(keyword) || bookmarkOnly"
        class="cursor-pointer rounded px-2 py-1 text-[11px] transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="idx === typeIndex && !keyword && !bookmarkOnly ? 'border border-accent/60 bg-accent-soft text-text-primary' : 'border border-transparent text-text-secondary hover:bg-subtle'"
        @click="typeIndex = idx"
      >
        {{ isNotJapanese ? t(`SType.${def.text}`) : def.text }}
      </button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto px-3 py-2">
      <div v-for="group in groupedShips" :key="group.typeName" class="mb-3">
        <div class="mb-1.5 flex items-center gap-2 text-[10px] font-medium text-text-muted">
          <span>{{ getTypeName(group.typeName) }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <button
            v-for="item in group.ships"
            :key="item.data.id"
            type="button"
            class="relative flex cursor-pointer items-center gap-1.5 rounded border p-1 text-left transition-colors"
            :class="item.isBookmarked ? 'border-pink-400/80 bg-pink-500/10' : 'border-transparent hover:bg-subtle'"
            @click="toggleBookmark(item.data.id)"
          >
            <img
              :src="assetUrl(`img/ship/banner/${item.data.id}.png`)"
              :alt="getShipName(item.data)"
              class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
              loading="lazy"
            />
            <div class="min-w-0 flex-1">
              <div class="text-[10px] text-accent tabular-nums">id {{ item.data.id }}</div>
              <div class="truncate text-xs text-text-primary">{{ getShipName(item.data) }}</div>
            </div>
            <IconHeart v-if="item.isBookmarked" class="absolute right-1 top-1 h-3.5 w-3.5 text-pink-400" />
          </button>
        </div>
      </div>
    </div>

    <template #footer>
      <UiButton variant="secondary" size="sm" :disabled="!bookmarks.length" @click="removeAll">
        {{ t('Fleet.全解除') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
