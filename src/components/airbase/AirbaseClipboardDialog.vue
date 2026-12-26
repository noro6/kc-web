<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconStar from '~icons/mdi/star';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Airbase from '@/classes/airbase/airbase';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiSeparator } from '@/components/ui';

interface Props {
  open: boolean;
  targetAirbase: Airbase | null;
  allAirbases: Airbase[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  restore: [airbase: Airbase];
}>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const settingStore = useSettingStore();

const canPush = ref(true);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

watch(
  () => props.open,
  (open) => {
    if (open) canPush.value = true;
  },
);

function getItemName(name: string): string {
  if (needTrans.value && name) return t(name);
  return name || t('Fleet.未装備');
}

function pushCurrent(): void {
  if (!props.targetAirbase || !canPush.value) return;
  canPush.value = false;
  airCalcStore.pushTempAirbase(props.targetAirbase);
}

function pushAll(): void {
  if (!canPush.value) return;
  const nonEmpty = props.allAirbases.filter((ab) => ab.items.some((it) => it.data.id > 0));
  if (!nonEmpty.length) return;
  canPush.value = false;
  airCalcStore.pushTempAirbases(nonEmpty);
}

function resetClipboard(): void {
  canPush.value = true;
  airCalcStore.clearTempAirbaseList();
}

function restoreOne(ab: Airbase): void {
  emit('restore', ab);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Airbase.基地クリップボード')"
    class="w-[min(95vw,52rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <!-- Current airbase preview & push actions -->
      <div v-if="props.targetAirbase" class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div class="rounded-md border border-border-subtle bg-elevated/60 p-1.5">
          <div
            v-for="(item, idx) in props.targetAirbase.items"
            :key="idx"
            class="flex h-6 items-center gap-1.5 border-b border-border-subtle/50 px-1 text-[11px] last:border-b-0"
          >
            <span class="w-4 text-right text-[10px] text-text-muted tabular-nums">{{ item.fullSlot }}</span>
            <img
              v-if="item.data.iconTypeId > 0"
              :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
              alt=""
              class="h-4 w-4 shrink-0 object-contain"
            />
            <span class="min-w-0 flex-1 truncate">{{ getItemName(item.data.name) }}</span>
            <span v-if="item.remodel > 0" class="inline-flex items-center text-[10px] text-remodel tabular-nums">
              <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
            </span>
          </div>
        </div>

        <div class="flex flex-col justify-center gap-2">
          <UiButton variant="primary" size="sm" :disabled="!canPush" @click="pushCurrent">
            <IconClipboardArrowDown class="h-4 w-4" />
            <span>{{ t('Fleet.クリップボードへ追加') }}</span>
          </UiButton>
          <UiButton variant="secondary" size="sm" :disabled="!canPush" @click="pushAll">
            <IconClipboardArrowDown class="h-4 w-4 text-accent" />
            <span>{{ t('Airbase.基地全てクリップボードへ追加') }}</span>
          </UiButton>
        </div>
      </div>

      <template v-if="airCalcStore.tempAirbaseList.length > 0">
        <UiSeparator />
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-baseline gap-2">
            <span class="text-xs font-semibold text-text-primary">{{ t('Fleet.クリップボード') }}</span>
            <span class="text-[10px] text-text-muted">※ {{ t('Fleet.クリックで展開') }}</span>
          </div>
          <UiButton variant="danger" size="sm" @click="resetClipboard">
            <IconTrashCanOutline class="h-3.5 w-3.5" />
            <span>{{ t('Common.リセット') }}</span>
          </UiButton>
        </div>

        <div class="grid max-h-[50vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          <button
            v-for="(temp, i) in airCalcStore.tempAirbaseList"
            :key="i"
            type="button"
            class="flex cursor-pointer flex-col rounded-md border border-border-subtle bg-elevated/60 p-1.5 text-left transition-colors hover:border-accent hover:bg-accent-soft/40"
            @click="restoreOne(temp)"
          >
            <div
              v-for="(item, j) in temp.items"
              :key="j"
              class="flex h-6 items-center gap-1 border-b border-border-subtle/50 px-1 text-[11px] last:border-b-0"
            >
              <span
                class="w-4 text-right text-[10px] tabular-nums"
                :class="item.fullSlot < 1 ? 'text-text-muted' : 'text-text-secondary'"
              >
                {{ item.fullSlot }}
              </span>
              <img
                v-if="item.data.iconTypeId > 0"
                :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                alt=""
                class="h-4 w-4 shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate">{{ getItemName(item.data.name) }}</span>
              <span v-if="item.remodel > 0" class="inline-flex items-center text-[10px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
              </span>
            </div>
          </button>
        </div>
      </template>
    </div>
  </UiDialog>
</template>
