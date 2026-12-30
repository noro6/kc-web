<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconStar from '~icons/mdi/star';
import Const from '@/classes/const';
import ShipMaster from '@/classes/fleet/shipMaster';
import ItemMaster from '@/classes/item/itemMaster';
import type { ViewShip } from '@/composables/shipPickerFilter';
import {
  buildShipItemSynergyRows,
  SYNERGY_STATUS_KEYS,
} from '@/lib/shipItemSynergyLogic';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import ShipPickerDialog from '@/components/fleet/ShipPickerDialog.vue';
import { UiBadge, UiButton } from '@/components/ui';

const STATUS_LABEL_KEYS: Record<(typeof SYNERGY_STATUS_KEYS)[number], string> = {
  firePower: 'Common.火力',
  torpedo: 'Common.雷装',
  antiAir: 'Common.対空',
  armor: 'Common.装甲',
  asw: 'Common.対潜',
  scout: 'Common.索敵',
  avoid: 'Common.回避',
  accuracy: 'Common.命中',
  bomber: 'Common.爆装',
  range: 'Common.射程',
};

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const selectedShip = shallowRef<ShipMaster>(new ShipMaster());
const pickerOpen = ref(false);
const showMultiple = ref(true);
const showOneTime = ref(true);
const selectedTypes = ref<number[]>(Const.ITEM_TYPES_ALT.map((v) => v.id));

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const itemMap = computed(() => {
  const map = new Map<number, ItemMaster>();
  for (let i = 0; i < masterStore.items.length; i += 1) {
    map.set(masterStore.items[i].id, masterStore.items[i]);
  }
  return map;
});

function getItem(id: number): ItemMaster {
  return itemMap.value.get(id) ?? new ItemMaster();
}

function getItemName(item: ItemMaster): string {
  return needTrans.value ? String(t(item.name)) : item.name;
}

function getShipName(ship: ShipMaster): string {
  if (needTrans.value) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function getApiTypes(ids: number[]) {
  return ids
    .map((id) => Const.ITEM_API_TYPE.find((v) => v.id === id))
    .filter((v): v is (typeof Const.ITEM_API_TYPE)[number] => Boolean(v));
}

const allBonuses = computed(() => (
  buildShipItemSynergyRows(selectedShip.value, masterStore.items, {
    showMultiple: showMultiple.value,
    showOneTime: showOneTime.value,
  })
));

const enabledTypes = computed(() => {
  const apis = new Set(allBonuses.value.map((v) => v.master.apiTypeId));
  return Const.ITEM_TYPES_ALT.filter((type) => type.types.some((api) => apis.has(api)));
});

const visibleRows = computed(() => {
  const viewTypes = new Set(
    enabledTypes.value
      .filter((v) => selectedTypes.value.includes(v.id))
      .flatMap((v) => v.types),
  );
  return allBonuses.value.filter((v) => viewTypes.has(v.master.apiTypeId));
});

function toggleType(id: number): void {
  if (id === -1) {
    const allIds = Const.ITEM_TYPES_ALT.map((v) => v.id);
    selectedTypes.value = selectedTypes.value.length === allIds.length ? [] : allIds;
  } else if (selectedTypes.value.includes(id)) {
    selectedTypes.value = selectedTypes.value.filter((v) => v !== id);
  } else {
    selectedTypes.value = selectedTypes.value.concat(id);
  }
}

function handleSelectShip(viewShip: ViewShip): void {
  selectedShip.value = viewShip.ship;
  showMultiple.value = true;
  showOneTime.value = true;
  if (selectedTypes.value.length === 0) {
    selectedTypes.value = Const.ITEM_TYPES_ALT.map((v) => v.id);
  }
}

function formatRemodel(level: number): string {
  return level === 10 ? 'max' : `+${level}`;
}
</script>

<template>
  <section class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-3.5">
    <header class="border-b border-border-subtle pb-2 text-xs font-semibold text-text-primary">
      {{ t('Extra.装備シナジーチェッカー') }}
    </header>

    <div class="flex flex-wrap items-center gap-2.5">
      <button
        v-if="selectedShip.id"
        type="button"
        class="flex cursor-pointer items-center gap-2 rounded-md border border-border-subtle bg-elevated px-1.5 py-1 pr-3 transition-colors hover:border-accent/60 hover:bg-subtle"
        @click="pickerOpen = true"
      >
        <img
          :src="assetUrl(`img/ship/banner/${selectedShip.id}.png`)"
          :alt="getShipName(selectedShip)"
          class="h-[30px] w-[120px] rounded-xs object-contain"
        />
        <span class="text-xs font-medium text-text-primary">{{ getShipName(selectedShip) }}</span>
      </button>
      <UiButton v-else variant="primary" size="sm" @click="pickerOpen = true">
        {{ t('Fleet.艦娘選択') }}
      </UiButton>

      <div v-if="selectedShip.id" class="flex flex-wrap items-center gap-1.5">
        <span class="text-[11px] text-text-secondary">{{ t('Database.表示') }}</span>
        <UiButton
          :variant="showMultiple ? 'soft' : 'outline'"
          size="xs"
          @click="showMultiple = !showMultiple"
        >
          {{ t('Extra.累積可') }}
        </UiButton>
        <UiButton
          :variant="showOneTime ? 'secondary' : 'outline'"
          size="xs"
          @click="showOneTime = !showOneTime"
        >
          {{ t('Extra.累積不可') }}
        </UiButton>
      </div>
    </div>

    <div v-if="enabledTypes.length > 0" class="flex flex-wrap items-center gap-1">
      <button
        v-for="typeItem in enabledTypes"
        :key="typeItem.id"
        type="button"
        class="cursor-pointer rounded-md border p-1 transition-colors"
        :class="selectedTypes.includes(typeItem.id)
          ? 'border-accent/60 bg-accent-soft'
          : 'border-transparent hover:bg-subtle'"
        :title="t(`EType.${typeItem.text}`)"
        @click="toggleType(typeItem.id)"
      >
        <img :src="assetUrl(`img/type/type${typeItem.id}.png`)" alt="" class="h-7 w-7 object-contain" />
      </button>
      <button
        type="button"
        class="cursor-pointer rounded-md border border-border-subtle px-2 py-1 text-[11px] font-semibold text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
        @click="toggleType(-1)"
      >
        ALL
      </button>
    </div>

    <div v-if="selectedShip.id && visibleRows.length > 0" class="grid grid-cols-1 gap-4 pt-1 lg:grid-cols-2">
      <article
        v-for="row in visibleRows"
        :key="row.master.id"
        class="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-elevated/40 p-2.5"
      >
        <div class="flex items-center gap-1.5 border-b border-border-subtle/70 pb-1.5">
          <img :src="assetUrl(`img/type/icon${row.master.iconTypeId}.png`)" alt="" class="h-6 w-6 shrink-0 object-contain" />
          <span class="min-w-0 flex-1 truncate text-xs font-medium text-text-primary">
            {{ getItemName(row.master) }}
          </span>
          <a
            :href="row.wiki"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-accent hover:underline"
          >
            <span>wiki</span>
            <IconOpenInNew class="h-3 w-3" />
          </a>
        </div>

        <div
          v-for="(detail, j) in row.bonuses"
          :key="`${row.master.id}-${j}`"
          class="flex flex-col gap-1 border-b border-border-subtle/40 py-1.5 last:border-b-0 last:pb-0"
        >
          <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
            <UiBadge :variant="detail.raw.num ? 'neutral' : 'info'" size="xs" class="shrink-0">
              {{ detail.raw.num ? t('Extra.累積不可') : t('Extra.累積可') }}
            </UiBadge>
            <span v-if="detail.hasCond" class="text-text-muted">{{ t('Extra.条件') }}</span>

            <!-- Multiple equip condition -->
            <span v-if="detail.count > 1" class="inline-flex items-center gap-0.5 text-text-primary">
              <img :src="assetUrl(`img/type/icon${row.master.iconTypeId}.png`)" alt="" class="h-4 w-4 object-contain" />
              <span>{{ getItemName(row.master) }}</span>
              <span v-if="detail.remodel" class="inline-flex items-center text-accent tabular-nums">
                <IconStar class="h-3 w-3" />{{ formatRemodel(detail.remodel) }}
              </span>
              <span class="ml-0.5 tabular-nums">x{{ detail.count }}</span>
            </span>
            <span v-else-if="detail.remodel" class="inline-flex items-center text-accent tabular-nums">
              <IconStar class="h-3 w-3" />{{ formatRemodel(detail.remodel) }}
            </span>

            <!-- Radar conditions -->
            <span v-if="detail.raw.requiresSR" class="inline-flex items-center gap-0.5 text-text-primary">
              <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Extra.水上電探') }}</span>
            </span>
            <span v-if="detail.raw.requiresAR" class="inline-flex items-center gap-0.5 text-text-primary">
              <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Extra.対空電探') }}</span>
            </span>
            <span v-if="detail.raw.requiresAccR" class="inline-flex items-center gap-0.5 text-text-primary">
              <img :src="assetUrl('img/type/icon11.png')" alt="" class="h-4 w-4 object-contain" />
              <span>{{ t('Extra.命中電探') }}</span>
            </span>

            <!-- Equip type condition -->
            <span v-if="detail.raw.requiresType" class="inline-flex flex-wrap items-center gap-1 text-text-primary">
              <span
                v-for="tp in getApiTypes(detail.raw.requiresType)"
                :key="tp.id"
                class="inline-flex items-center gap-0.5"
              >
                <img :src="assetUrl(`img/type/type${tp.id}.png`)" alt="" class="h-4 w-4 object-contain" />
                <span>{{ t(`EType.${tp.name}`) }}</span>
              </span>
            </span>

            <!-- Specific item IDs -->
            <span v-if="detail.showRequiresId && detail.raw.requiresId" class="inline-flex flex-wrap items-center gap-1 text-text-primary">
              <span
                v-for="(id, k) in detail.raw.requiresId"
                :key="`req1-${id}`"
                class="inline-flex items-center gap-0.5"
              >
                <img :src="assetUrl(`img/type/icon${getItem(id).iconTypeId}.png`)" alt="" class="h-4 w-4 object-contain" />
                <span>{{ getItemName(getItem(id)) }}</span>
                <span v-if="detail.raw.requiresIdLevel" class="inline-flex items-center text-accent tabular-nums">
                  <IconStar class="h-3 w-3" />{{ formatRemodel(detail.raw.requiresIdLevel) }}
                </span>
                <span v-if="detail.raw.requiresIdNum" class="tabular-nums">x{{ detail.raw.requiresIdNum }}</span>
                <span v-if="k + 1 < detail.raw.requiresId.length" class="mx-0.5 text-text-muted">or</span>
              </span>
            </span>

            <span v-if="detail.raw.requiresId2" class="inline-flex flex-wrap items-center gap-1 text-text-primary">
              <span class="text-text-muted">+</span>
              <span
                v-for="(id, k) in detail.raw.requiresId2"
                :key="`req2-${id}`"
                class="inline-flex items-center gap-0.5"
              >
                <img :src="assetUrl(`img/type/icon${getItem(id).iconTypeId}.png`)" alt="" class="h-4 w-4 object-contain" />
                <span>{{ getItemName(getItem(id)) }}</span>
                <span v-if="detail.raw.requiresIdLevel2" class="inline-flex items-center text-accent tabular-nums">
                  <IconStar class="h-3 w-3" />{{ formatRemodel(detail.raw.requiresIdLevel2) }}
                </span>
                <span v-if="k + 1 < detail.raw.requiresId2.length" class="mx-0.5 text-text-muted">or</span>
              </span>
            </span>

            <template v-if="detail.raw.requiresEquipList">
              <span
                v-for="(group, g) in detail.raw.requiresEquipList"
                :key="`eq-${g}`"
                class="inline-flex flex-wrap items-center gap-1 text-text-primary"
              >
                <span
                  v-if="g > 0 || detail.showRequiresId || detail.raw.requiresId2"
                  class="text-text-muted"
                >
                  +
                </span>
                <span
                  v-for="(id, k) in group.requiresId"
                  :key="`eq-${g}-${id}`"
                  class="inline-flex items-center gap-0.5"
                >
                  <img :src="assetUrl(`img/type/icon${getItem(id).iconTypeId}.png`)" alt="" class="h-4 w-4 object-contain" />
                  <span>{{ getItemName(getItem(id)) }}</span>
                  <span v-if="group.requiresIdLevel" class="inline-flex items-center text-accent tabular-nums">
                    <IconStar class="h-3 w-3" />{{ formatRemodel(group.requiresIdLevel) }}
                  </span>
                  <span v-if="group.requiresIdNum" class="tabular-nums">x{{ group.requiresIdNum }}</span>
                  <span v-if="k + 1 < group.requiresId.length" class="mx-0.5 text-text-muted">or</span>
                </span>
              </span>
            </template>
          </div>

          <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] tabular-nums">
            <template v-for="key in SYNERGY_STATUS_KEYS" :key="key">
              <div
                v-if="row.show[key]"
                class="inline-flex items-center gap-1"
                :class="detail.bonus[key] ? '' : 'opacity-25'"
              >
                <span class="text-text-secondary">{{ t(STATUS_LABEL_KEYS[key]) }}</span>
                <span
                  :class="detail.bonus[key] < 0
                    ? 'font-bold text-status-danger'
                    : detail.bonus[key] > 0
                      ? 'font-bold text-accent'
                      : 'text-text-muted'"
                >
                  {{ detail.bonus[key] > 0 ? `+${detail.bonus[key]}` : detail.bonus[key] }}
                </span>
              </div>
            </template>
          </div>
        </div>
      </article>
    </div>

    <p v-else-if="selectedShip.id" class="py-6 text-center text-xs text-text-muted">
      {{ t('UI.データがありません') }}
    </p>

    <ShipPickerDialog
      v-model:open="pickerOpen"
      :enabled-user-ship="false"
      @select="handleSelectShip"
    />
  </section>
</template>
