<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { batchUpdateFleetAreaTag, hasUnmatchedDeployedShip } from '@/classes/fleet/areaTagUpdater';
import type Fleet from '@/classes/fleet/fleet';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
  fleet: Fleet | null;
  fleetIndex: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  updated: [fleetIndex: number, fleet: Fleet, fleetChanged: boolean, updatedUniqueIds: number[]];
}>();

const { t } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();

const selectedArea = ref(0);
const overwriteTag = ref(false);

const hasUnmatched = computed(() => (
  props.fleet ? hasUnmatchedDeployedShip(props.fleet, stockStore.shipStock, masterStore.ships) : false
));

watch(
  () => props.open,
  (open) => {
    if (open) {
      selectedArea.value = 0;
      overwriteTag.value = false;
    }
  },
);

async function apply(): Promise<void> {
  if (!props.fleet || stockStore.existsTempStock || selectedArea.value === 0) return;
  const result = batchUpdateFleetAreaTag({
    fleet: props.fleet,
    shipStock: stockStore.shipStock,
    shipMasters: masterStore.ships,
    targetArea: selectedArea.value,
    overwriteTag: overwriteTag.value,
  });
  if (result.stockChanged) {
    stockStore.setNeedShipStockDiff(false);
    await stockStore.updateShipStock(result.shipStock);
  }
  emit('updated', props.fleetIndex, result.fleet, result.fleetChanged, result.updatedUniqueIds);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Database.お札一括更新')"
    class="w-[min(95vw,42rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3 text-xs">
      <div>
        <p class="text-text-primary">{{ t('Fleet.この艦隊に属する全ての艦娘が対象です。') }}</p>
        <p v-if="hasUnmatched" class="mt-0.5 text-[11px] text-text-muted">
          {{ t('Fleet.在籍データと一致しない艦娘はお札更新の対象外です。') }}
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-center gap-3 py-2">
        <button
          v-for="area in masterStore.areaCount"
          :key="area"
          type="button"
          class="cursor-pointer transition-opacity"
          :class="selectedArea === area ? 'opacity-100 ring-2 ring-accent rounded' : 'opacity-40 hover:opacity-70'"
          @click="selectedArea = area"
        >
          <img :src="assetUrl(`img/tags/area${area}.webp`)" alt="" class="h-[68px] w-[50px] object-contain" />
        </button>
        <button
          type="button"
          class="cursor-pointer rounded border-2 border-border-strong px-2 py-1 text-xs font-medium transition-opacity"
          :class="selectedArea === -1 ? 'opacity-100 border-status-danger text-status-danger' : 'opacity-50 hover:opacity-80'"
          @click="selectedArea = -1"
        >
          {{ t('Database.札なし') }}
        </button>
      </div>
    </div>

    <template #footer>
      <label v-if="selectedArea !== -1" class="mr-auto inline-flex cursor-pointer items-center gap-1.5 text-[11px]">
        <input v-model="overwriteTag" type="checkbox" class="accent-accent" />
        <span>{{ t('Fleet.既に札がついている艦娘も上書きする') }}</span>
      </label>
      <span v-else class="mr-auto text-[11px] text-text-secondary">{{ t('Fleet.選択中の艦隊のお札を解除します。') }}</span>
      <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">{{ t('Common.戻る') }}</UiButton>
      <UiButton
        :variant="selectedArea === -1 ? 'danger' : 'primary'"
        size="sm"
        :disabled="selectedArea === 0"
        @click="apply"
      >
        {{ selectedArea === -1 ? t('Database.解除') : t('Common.更新') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
