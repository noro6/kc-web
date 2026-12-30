<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBriefcaseVariant from '~icons/mdi/briefcase-variant';
import type Ship from '@/classes/fleet/ship';
import ItemPreset, { type OldItemPreset } from '@/classes/item/itemPreset';
import {
  buildAvailableStockPool,
  buildItemMasterMap,
  buildShipAACIPresets,
  evaluatePresetForTarget,
  type AACIPresetItem,
  type EvaluatedPreset,
} from '@/composables/itemPresetLogic';
import { useMasterStore } from '@/stores/master';
import { useStockStore } from '@/stores/stock';
import ItemPresetAaciTab from '@/components/item/ItemPresetAaciTab.vue';
import ItemPresetCard from '@/components/item/ItemPresetCard.vue';
import { UiDialog, UiTabs, UiTabsContent, UiTabsList, UiTabsTrigger } from '@/components/ui';

interface Props {
  open: boolean;
  ship: Ship;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  expand: [preset: ItemPreset, forceStock: boolean];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();

const activeTab = ref<'user' | 'aaci'>('user');

watch(
  () => props.open,
  (open) => {
    if (open) {
      activeTab.value = 'user';
    }
  },
);

const masterMap = computed(() => buildItemMasterMap(masterStore.items));

const activeItemStock = computed(() => (
  stockStore.existsTempStock ? stockStore.tempItemStock : stockStore.itemStock
));

const stockState = computed(() => (
  buildAvailableStockPool(activeItemStock.value, [], [])
));

const normalizedPresets = computed<ItemPreset[]>(() => (
  ItemPreset.convertOldItemPresets(stockStore.itemPresets as (ItemPreset | OldItemPreset)[])
));

const evaluatedShipPresets = computed<EvaluatedPreset[]>(() => (
  normalizedPresets.value
    .map((preset) => evaluatePresetForTarget({
      preset,
      target: props.ship,
      masterMap: masterMap.value,
      stockPool: stockState.value.pool,
      hasStock: stockState.value.hasStock,
      expandMode: 'exact',
    }))
    .filter((ev) => ev.scope === 'ship')
));

const aaciPresets = computed(() => (
  buildShipAACIPresets({
    ship: props.ship,
    allItems: masterStore.items,
    stockPool: stockState.value.pool,
    hasStock: stockState.value.hasStock,
  })
));

function handleExpandUser(evaluated: EvaluatedPreset, forceStock: boolean): void {
  const preset = forceStock ? evaluated.forceResolvedPreset : evaluated.resolvedPreset;
  emit('expand', preset, forceStock);
  emit('update:open', false);
}

function handleExpandAaci(item: AACIPresetItem, forceStock: boolean): void {
  emit('expand', item.preset, forceStock);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.装備プリセット展開')"
    class="flex h-[82vh] w-[min(96vw,40rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-3"
    @update:open="(val) => emit('update:open', val)"
  >
    <UiTabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col gap-2.5">
      <UiTabsList class="shrink-0">
        <UiTabsTrigger value="user">
          {{ t('UI.装備プリセット') }}
          <span class="ml-1 text-[10px] opacity-70 tabular-nums">{{ evaluatedShipPresets.length }}</span>
        </UiTabsTrigger>
        <UiTabsTrigger value="aaci">
          {{ t('UI.対空CI') }}
          <span class="ml-1 text-[10px] opacity-70 tabular-nums">
            {{ aaciPresets.unique.length + aaciPresets.generic.length }}
          </span>
        </UiTabsTrigger>
      </UiTabsList>

      <UiTabsContent value="user" class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
        <div
          v-if="evaluatedShipPresets.length === 0"
          class="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-xs text-text-muted"
        >
          <IconBriefcaseVariant class="h-6 w-6 opacity-50" />
          <p>{{ t('UI.データがありません') }}</p>
        </div>
        <ItemPresetCard
          v-for="ev in evaluatedShipPresets"
          :key="ev.preset.id"
          :evaluated="ev"
          expand-mode="exact"
          :has-target="!props.ship.isEmpty"
          :can-overwrite="false"
          @expand="(forceStock) => handleExpandUser(ev, forceStock)"
        />
      </UiTabsContent>

      <UiTabsContent value="aaci" class="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ItemPresetAaciTab
          :data="aaciPresets"
          @expand="handleExpandAaci"
        />
      </UiTabsContent>
    </UiTabs>
  </UiDialog>
</template>
