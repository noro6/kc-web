<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import type ItemMaster from '@/classes/item/itemMaster';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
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
const selectedType = ref(47);
const draftIds = ref<number[]>([]);

watch(
  () => props.open,
  (open) => {
    if (open) {
      draftIds.value = settingStore.setting.blacklistItemIds.slice();
    }
  },
  { immediate: true },
);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const availableItems = computed(() => masterStore.items.filter((v) => !v.isEnemyItem));

const hiddenItems = computed<ItemMaster[]>(() => {
  const idSet = new Set(draftIds.value);
  return availableItems.value.filter((v) => idSet.has(v.id));
});

const browseItems = computed<ItemMaster[]>(() => {
  const q = keyword.value.trim().toUpperCase();
  if (q) {
    const num = Number(q);
    return availableItems.value.filter((v) => (
      v.id === num
      || v.name.toUpperCase().includes(q)
      || (needTrans.value && t(v.name).toUpperCase().includes(q))
    ));
  }
  const def = Const.ITEM_TYPES_ALT.find((v) => v.id === selectedType.value);
  if (!def) return [];
  const allowed = new Set(def.types);
  return availableItems.value.filter((v) => allowed.has(v.apiTypeId));
});

function itemName(item: ItemMaster): string {
  return needTrans.value && item.name ? t(item.name) : item.name;
}

function isHidden(id: number): boolean {
  return draftIds.value.includes(id);
}

function persist(next: number[]): void {
  draftIds.value = next;
  void settingStore.patchSetting({ blacklistItemIds: next });
}

function toggleId(id: number): void {
  if (isHidden(id)) {
    persist(draftIds.value.filter((v) => v !== id));
  } else {
    persist([...draftIds.value, id]);
  }
}

function removeAll(): void {
  persist([]);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('ItemList.ブラックリスト')"
    :description="t('ItemList.ブラックリストに登録された装備は、装備一覧画面にて表示されなくなります。')"
    class="w-[min(96vw,58rem)]"
    body-class="p-0 max-h-[72vh] overflow-hidden flex flex-col"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
      <!-- Current blacklist -->
      <section class="flex min-h-0 flex-col border-b border-border-subtle md:border-r md:border-b-0">
        <div class="flex items-center gap-2 px-3 py-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('ItemList.ブラックリスト') }}</span>
          <span class="rounded bg-subtle px-1.5 text-[10px] tabular-nums">{{ hiddenItems.length }}</span>
          <button
            v-if="hiddenItems.length > 0"
            type="button"
            class="ml-auto cursor-pointer text-[11px] text-accent hover:underline"
            @click="removeAll"
          >
            {{ t('ItemList.すべて解除') }}
          </button>
        </div>
        <div v-if="hiddenItems.length === 0" class="px-3 py-6 text-xs text-text-muted">
          {{ t('ItemList.まだ隠している装備はありません') }}
        </div>
        <div v-else class="max-h-[28vh] flex-1 overflow-y-auto px-2 pb-2 md:max-h-none">
          <div
            v-for="item in hiddenItems"
            :key="item.id"
            class="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-subtle/70"
          >
            <img v-if="item.iconTypeId" :src="assetUrl(`img/type/icon${item.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
            <div class="min-w-0 flex-1">
              <div class="text-[10px] text-text-muted tabular-nums">ID {{ item.id }}</div>
              <div class="truncate text-xs" :class="item.isSpecial ? 'text-status-success' : 'text-text-primary'">
                {{ itemName(item) }}
              </div>
            </div>
            <UiButton variant="secondary" size="sm" class="h-6 px-2 text-[10px]" @click="toggleId(item.id)">
              {{ t('ItemList.一覧に戻す') }}
            </UiButton>
          </div>
        </div>
      </section>

      <!-- Browse -->
      <section class="flex min-h-0 flex-col">
        <div class="flex flex-col gap-1.5 border-b border-border-subtle p-2.5">
          <div class="relative">
            <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <UiInput
              v-model="keyword"
              :placeholder="t('ItemList.図鑑id 名称検索')"
              class="h-8 pl-7 pr-7 text-xs"
            />
            <button
              v-if="keyword"
              type="button"
              class="absolute right-1.5 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle"
              @click="keyword = ''"
            >
              <IconClose class="h-3.5 w-3.5" />
            </button>
          </div>
          <div class="flex flex-wrap gap-0.5">
            <button
              v-for="cat in Const.ITEM_TYPES_ALT"
              :key="cat.id"
              type="button"
              class="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded border transition-colors"
              :class="[
                selectedType === cat.id && !keyword ? 'border-accent/60 bg-accent-soft' : 'border-transparent hover:bg-subtle',
                keyword ? 'opacity-40' : '',
              ]"
              :title="t(`EType.${cat.text}`)"
              @click="selectedType = cat.id"
            >
              <img :src="assetUrl(`img/type/type${cat.id}.png`)" alt="" class="h-6 w-6 object-contain" />
            </button>
          </div>
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto px-2 py-1.5">
          <div
            v-for="item in browseItems"
            :key="item.id"
            class="flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-subtle/70"
            :class="isHidden(item.id) ? 'bg-subtle/50 opacity-70' : ''"
          >
            <img v-if="item.iconTypeId" :src="assetUrl(`img/type/icon${item.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
            <div class="min-w-0 flex-1">
              <div class="text-[10px] text-text-muted tabular-nums">ID {{ item.id }}</div>
              <div class="truncate text-xs" :class="item.isSpecial ? 'text-status-success' : 'text-text-primary'">
                {{ itemName(item) }}
              </div>
            </div>
            <UiButton
              :variant="isHidden(item.id) ? 'secondary' : 'ghost'"
              size="sm"
              class="h-6 px-2 text-[10px]"
              @click="toggleId(item.id)"
            >
              {{ isHidden(item.id) ? t('ItemList.一覧に戻す') : t('ItemList.隠す') }}
            </UiButton>
          </div>
        </div>
      </section>
    </div>
  </UiDialog>
</template>
