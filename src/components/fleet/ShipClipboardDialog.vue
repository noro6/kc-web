<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconStar from '~icons/mdi/star';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiSeparator } from '@/components/ui';

interface Props {
  open: boolean;
  targetShip: Ship | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  restore: [ship: Ship];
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

function getShipName(master: ShipMaster): string {
  if (!master.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('')
    : master.name;
}

function getItemName(name: string): string {
  if (needTrans.value && name) return t(name);
  return name || t('Fleet.未装備');
}

function pushCurrent(): void {
  if (!props.targetShip || props.targetShip.isEmpty || !canPush.value) return;
  canPush.value = false;
  airCalcStore.pushTempShip(props.targetShip);
}

function restoreOne(ship: Ship): void {
  emit('restore', ship);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦娘クリップボード')"
    class="w-[min(95vw,56rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <div v-if="props.targetShip && !props.targetShip.isEmpty" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div class="rounded-md border border-border-subtle bg-elevated/60 p-1.5">
          <div class="mb-1 flex items-center gap-1.5 border-b border-border-subtle pb-1">
            <img :src="assetUrl(`img/ship/banner/${props.targetShip.data.id}.png`)" alt="" class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 text-[10px] tabular-nums">
                <span class="font-bold text-accent">Lv {{ props.targetShip.level }}</span>
                <span class="text-text-muted">{{ t('Common.制空') }} {{ props.targetShip.fullAirPower }}</span>
              </div>
              <div class="truncate text-xs font-medium">{{ getShipName(props.targetShip.data) }}</div>
            </div>
          </div>
          <div
            v-for="(item, idx) in props.targetShip.items.concat(props.targetShip.exItem)"
            :key="idx"
            class="flex h-5 items-center gap-1 text-[11px]"
          >
            <span class="w-4 text-right text-[10px] text-text-muted tabular-nums">{{ item.fullSlot }}</span>
            <img v-if="item.data.iconTypeId > 0" :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)" alt="" class="h-4 w-4 shrink-0 object-contain" />
            <span class="min-w-0 flex-1 truncate">{{ getItemName(item.data.name) }}</span>
            <span v-if="item.remodel > 0" class="inline-flex items-center text-[10px] text-remodel tabular-nums">
              <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
            </span>
          </div>
        </div>
        <div class="flex items-center">
          <UiButton variant="primary" size="sm" :disabled="!canPush" @click="pushCurrent">
            <IconClipboardArrowDown class="h-4 w-4" />
            <span>{{ t('Fleet.クリップボードへ追加') }}</span>
          </UiButton>
        </div>
      </div>

      <UiSeparator v-if="props.targetShip && !props.targetShip.isEmpty" />
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-baseline gap-2">
          <span class="text-xs font-semibold">{{ t('Fleet.クリップボード') }}</span>
          <span v-if="airCalcStore.tempShipList.length" class="text-[10px] text-text-muted">※ {{ t('Fleet.クリックで展開') }}</span>
        </div>
        <UiButton
          variant="danger"
          size="sm"
          :disabled="!airCalcStore.tempShipList.length"
          @click="canPush = true; airCalcStore.clearTempShipList()"
        >
          <IconTrashCanOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.リセット') }}</span>
        </UiButton>
      </div>

      <template v-if="airCalcStore.tempShipList.length > 0">
        <div class="grid max-h-[52vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          <div
            v-for="(temp, i) in airCalcStore.tempShipList"
            :key="i"
            class="relative flex cursor-pointer flex-col rounded-md border border-border-subtle bg-elevated/60 p-1.5 transition-colors hover:border-accent hover:bg-accent-soft/30"
            @click="restoreOne(temp)"
          >
            <UiButton
              variant="ghost"
              size="icon"
              class="absolute right-0.5 top-0.5 h-6 w-6"
              @click.stop="airCalcStore.deleteTempShip(i)"
            >
              <IconTrashCanOutline class="h-3.5 w-3.5" />
            </UiButton>
            <div class="mb-1 flex items-center gap-1.5 border-b border-border-subtle pb-1 pr-6">
              <img :src="assetUrl(`img/ship/banner/${temp.data.id}.png`)" alt="" class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 text-[10px] tabular-nums">
                  <span class="font-bold text-accent">Lv {{ temp.level }}</span>
                  <span class="text-text-muted">{{ t('Common.制空') }} {{ temp.fullAirPower }}</span>
                </div>
                <div class="truncate text-[11px] font-medium">{{ getShipName(temp.data) }}</div>
              </div>
            </div>
            <div
              v-for="(item, j) in temp.items.concat(temp.exItem)"
              :key="j"
              class="flex h-5 items-center gap-1 text-[10px]"
            >
              <span class="w-4 text-right tabular-nums" :class="item.fullSlot < 1 ? 'text-text-muted' : 'text-text-secondary'">{{ item.fullSlot }}</span>
              <img v-if="item.data.iconTypeId > 0" :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)" alt="" class="h-3.5 w-3.5 shrink-0 object-contain" />
              <span class="min-w-0 flex-1 truncate">{{ getItemName(item.data.name) }}</span>
              <span v-if="item.remodel > 0" class="inline-flex items-center text-[9px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
              </span>
            </div>
          </div>
        </div>
      </template>
    </div>
  </UiDialog>
</template>
