<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { EquippedLocationSummary } from '@/composables/useItemPicker';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
  locations: EquippedLocationSummary;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? t(v) : '')).join('');
  }
  return ship.name || '';
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.既に配備されています。')"
    :description="`※ ${t('Common.配備を押せば無視して配備できます。')}`"
    class="w-[min(92vw,30rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <template v-if="props.locations.fleets.length > 0">
        <div class="text-[11px] font-medium text-text-secondary">
          {{ t('ItemList.この装備を搭載している艦') }}
        </div>
        <div v-for="fleet in props.locations.fleets" :key="fleet.fleetIndex" class="flex flex-col gap-1">
          <div class="text-[10px] text-text-muted">
            {{ t('Fleet.第x艦隊', { number: fleet.fleetIndex + 1 }) }}
          </div>
          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <div
              v-for="row in fleet.ships"
              :key="`${row.ship.data.id}-${row.ship.level}`"
              class="flex items-center gap-2 rounded border border-border-subtle bg-elevated/60 p-1"
            >
              <img :src="assetUrl(`img/ship/banner/${row.ship.data.id}.png`)" alt="" class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain" />
              <div class="min-w-0 flex-1">
                <div class="text-[10px] text-accent tabular-nums">Lv.{{ row.ship.level }}</div>
                <div class="truncate text-xs text-text-primary">{{ getShipName(row.ship.data) }}</div>
              </div>
              <span v-if="row.count > 1" class="pr-1 text-[10px] text-text-muted tabular-nums">×{{ row.count }}</span>
            </div>
          </div>
        </div>
      </template>

      <template v-if="props.locations.airbases.length > 0">
        <div class="text-[11px] font-medium text-text-secondary">{{ t('Airbase.基地航空隊') }}</div>
        <div class="flex flex-col gap-1">
          <div
            v-for="ab in props.locations.airbases"
            :key="ab.airbaseIndex"
            class="flex items-center gap-2 rounded border border-border-subtle bg-elevated/60 px-2 py-1.5"
          >
            <img :src="assetUrl('img/util/airbase.png')" alt="" class="h-6 w-12 shrink-0 object-contain" />
            <span class="text-xs text-text-primary">
              {{ t('Airbase.第x基地航空隊', { number: ab.airbaseIndex + 1 }) }}
            </span>
            <span v-if="ab.count > 1" class="ml-auto text-[10px] text-text-muted tabular-nums">×{{ ab.count }}</span>
          </div>
        </div>
      </template>
    </div>

    <template #footer>
      <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="emit('confirm')">
        {{ t('Common.配備') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
