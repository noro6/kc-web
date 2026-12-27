<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type Airbase from '@/classes/airbase/airbase';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import Item from '@/classes/item/item';
import { useAirbaseDetail } from '@/composables/useAirbaseDetail';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import {
  UiButton,
  UiDialog,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';
import AirstrikeCalculatorPanel from '@/components/result/AirstrikeCalculatorPanel.vue';
import AirStatusResultBar from './AirStatusResultBar.vue';
import ContactRatePanel from './ContactRatePanel.vue';
import SlotHistogramChart from './SlotHistogramChart.vue';

interface Props {
  open: boolean;
  airbase: Airbase | null;
  index: number;
  enemyFleets: EnemyFleet[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'update-items': [items: Item[]];
}>();

const { t } = useI18n();
const detail = useAirbaseDetail();
const { airbase: editableAirbase, isCalculating } = detail;

const activeTab = ref<'detail' | 'contact'>('detail');
const selectedSlot = ref(0);
const pickerOpen = ref(false);
const pickerSlot = ref(0);
const pickerUsedItems = shallowRef<Item[]>([]);

watch(
  () => props.open,
  (open) => {
    if (!open || !props.airbase) return;
    detail.open(props.airbase, props.index);
    const { items } = props.airbase;
    const attackerIndex = items.findIndex((v) => v.data.isAttacker);
    const planeIndex = items.findIndex((v) => v.data.isPlane);
    selectedSlot.value = Math.max(0, attackerIndex >= 0 ? attackerIndex : planeIndex);
    activeTab.value = 'detail';
  },
  { immediate: true },
);

const contactRates = computed(() => editableAirbase.value?.getContactRates() ?? []);
const selectedItem = computed(() => editableAirbase.value?.items[selectedSlot.value] ?? null);

function openPicker(slotIdx: number): void {
  pickerSlot.value = slotIdx;
  pickerUsedItems.value = detail.collectUsedItems();
  pickerOpen.value = true;
}

function handleEquipFromPicker(item: Item): void {
  detail.updateItem(pickerSlot.value, new Item({ item, slot: item.data.airbaseMaxSlot }));
}

function handleClose(): void {
  if (detail.isDirty.value && editableAirbase.value) {
    emit('update-items', editableAirbase.value.items.map((it) => new Item({ item: it })));
  }
  detail.close();
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="`${t('Airbase.基地航空隊詳細')} - ${t('Airbase.第x基地航空隊', { number: props.index + 1 })}`"
    class="w-[min(96vw,72rem)]"
    @update:open="(val) => { if (!val) handleClose(); }"
  >
    <UiTabs v-if="editableAirbase" v-model="activeTab" :unmount-on-hide="false" class="flex flex-col gap-3">
      <UiTabsList class="w-fit">
        <UiTabsTrigger value="detail">{{ t('Result.詳細計算') }}</UiTabsTrigger>
        <UiTabsTrigger value="contact">{{ t('Fleet.触接') }}</UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="detail">
        <div class="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
          <div class="flex min-w-0 flex-col gap-3">
            <div class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
              <div class="flex items-center gap-2 text-xs font-semibold text-text-primary">
                <span>{{ t('Airbase.第x基地航空隊', { number: props.index + 1 }) }}</span>
                <span class="text-[11px] font-normal text-text-muted tabular-nums">
                  ({{ t('Common.半径') }} {{ editableAirbase.radius }})
                </span>
              </div>

              <div class="flex flex-col gap-0.5">
                <div v-for="(item, sIdx) in editableAirbase.items" :key="sIdx" class="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="airbase-detail-slot"
                    class="accent-accent"
                    :checked="selectedSlot === sIdx"
                    :disabled="!item.data.isPlane"
                    @change="selectedSlot = sIdx"
                  />
                  <div class="min-w-0 flex-1">
                    <ItemSlotRow
                      :item="item"
                      :index="sIdx"
                      :max-slot="item.data.airbaseMaxSlot"
                      :init-slot="item.data.airbaseMaxSlot"
                      is-airbase
                      :item-parent="editableAirbase"
                      :drag-source-id="`ab-detail-${props.index}-${sIdx}`"
                      @select="openPicker(sIdx)"
                      @remove="detail.updateItem(sIdx, new Item())"
                      @update:item="(next) => detail.updateItem(sIdx, next)"
                    />
                  </div>
                </div>
              </div>

              <div
                class="mt-1 flex flex-col gap-2 border-t border-border-subtle pt-2 transition-opacity"
                :class="isCalculating ? 'opacity-50' : ''"
              >
                <AirStatusResultBar :result="editableAirbase.resultWave1" dense />
                <AirStatusResultBar :result="editableAirbase.resultWave2" dense />
              </div>
            </div>

            <SlotHistogramChart :item="selectedItem" class="transition-opacity" :class="isCalculating ? 'opacity-50' : ''" />
          </div>

          <AirstrikeCalculatorPanel :attacker="editableAirbase" :item="selectedItem" :battle-fleets="props.enemyFleets" />
        </div>
      </UiTabsContent>

      <UiTabsContent value="contact">
        <ContactRatePanel :rates="contactRates" />
      </UiTabsContent>
    </UiTabs>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="handleClose">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>

    <ItemPickerDialog
      v-model:open="pickerOpen"
      :parent="editableAirbase"
      :slot-index="pickerSlot"
      :used-items="pickerUsedItems"
      @equip="handleEquipFromPicker"
    />
  </UiDialog>
</template>
