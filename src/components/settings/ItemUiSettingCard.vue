<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconViewListOutline from '~icons/mdi/view-list-outline';
import Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import type { MasterItem } from '@/classes/interfaces/master';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';
import { UiSeparator, UiSwitch } from '@/components/ui';

const { t } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const setting = computed(() => settingStore.setting);

function buildPreviewItem(
  masterId: number,
  fallback: MasterItem,
  opts: { slot: number; remodel: number; level: number; deathRate: number },
): Item {
  const real = masterStore.items.find((v) => v.id === masterId);
  const master = real ?? new ItemMaster(fallback);
  const it = new Item({ master, slot: opts.slot, remodel: opts.remodel, level: opts.level });
  it.deathRate = opts.deathRate;
  return it;
}

const previewItems = computed(() => [
  buildPreviewItem(
    55,
    { id: 55, name: '紫電改二', type: 6, itype: 6, antiAir: 9, canRemodel: 1 },
    { slot: 18, remodel: 6, level: 100, deathRate: 0 },
  ),
  buildPreviewItem(
    52,
    { id: 52, name: '流星改', type: 8, itype: 8, torpedo: 13, antiAir: 2, canRemodel: 1 },
    { slot: 24, remodel: 0, level: 100, deathRate: 14 },
  ),
  buildPreviewItem(
    30,
    { id: 30, name: '21号対空電探', type: 13, itype: 11, antiAir: 4, scout: 4, canRemodel: 1 },
    { slot: 0, remodel: 4, level: 0, deathRate: 0 },
  ),
]);

function updateItemUI(patch: Partial<{ border: boolean; bold: boolean; radius: boolean }>): void {
  void settingStore.patchSetting({
    itemUI: {
      ...setting.value.itemUI,
      ...patch,
    },
  });
}
</script>

<template>
  <section class="flex flex-col density-gap rounded-lg border border-border-subtle bg-surface density-pad">
    <header class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
      <IconViewListOutline class="h-4 w-4 text-accent" />
      <span>{{ t('Setting.装備・艦娘の詳細表示') }}</span>
    </header>

    <div class="flex flex-col gap-2">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.装備表示UI調整') }}</div>
      <div class="flex flex-wrap gap-3">
        <UiSwitch
          :model-value="setting.itemUI.border"
          :label="t('Setting.枠線')"
          @update:model-value="(val) => updateItemUI({ border: val })"
        />
        <UiSwitch
          :model-value="setting.itemUI.bold"
          :disabled="!setting.itemUI.border"
          :label="t('Setting.太枠')"
          @update:model-value="(val) => updateItemUI({ bold: val })"
        />
        <UiSwitch
          :model-value="setting.itemUI.radius"
          :disabled="!setting.itemUI.border"
          :label="t('Setting.角丸')"
          @update:model-value="(val) => updateItemUI({ radius: val })"
        />
      </div>
      <div class="flex flex-wrap gap-3 pt-0.5">
        <UiSwitch
          :model-value="setting.showDeathRateIndicator"
          :label="t('Setting.全滅率インジケーター表示')"
          @update:model-value="(val) => settingStore.patchSetting({ showDeathRateIndicator: val })"
        />
        <UiSwitch
          :model-value="setting.isGraphicModeDeathRateIndicator"
          :disabled="!setting.showDeathRateIndicator"
          :label="t('Setting.図形で区別')"
          @update:model-value="(val) => settingStore.patchSetting({ isGraphicModeDeathRateIndicator: val })"
        />
      </div>

      <!-- Live preview using real ItemSlotRow component -->
      <div
        class="mt-1 flex max-w-sm flex-col rounded-md border border-border-subtle bg-elevated/60 p-2"
        data-item-ui-scope
        :data-item-ui-border="setting.itemUI.border ? 'true' : 'false'"
        :data-item-ui-bold="setting.itemUI.bold ? 'true' : 'false'"
        :data-item-ui-radius="setting.itemUI.radius ? 'true' : 'false'"
      >
        <div class="mb-1 text-[10px] font-medium text-text-muted">{{ t('UI.プレビュー') }}</div>
        <div class="flex flex-col">
          <div class="kc-item-slot-top-divider" aria-hidden="true"></div>
          <ItemSlotRow
            v-for="(item, idx) in previewItems"
            :key="item.data.id || idx"
            :item="item"
            :index="idx"
            readonly
          />
        </div>
      </div>
    </div>

    <UiSeparator />

    <div class="flex flex-col gap-1.5">
      <div class="text-[11px] font-medium text-text-secondary">{{ t('Setting.未所持艦娘の表示') }}</div>
      <UiSwitch
        :model-value="setting.isAvoidSpoiler"
        :label="t('Setting.未所持艦娘の画像を隠す')"
        @update:model-value="(val) => settingStore.patchSetting({ isAvoidSpoiler: val })"
      />
    </div>
  </section>
</template>
