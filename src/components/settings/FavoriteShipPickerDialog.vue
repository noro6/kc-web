<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCheck from '~icons/mdi/check';
import IconMagnify from '~icons/mdi/magnify';
import Const from '@/classes/const';
import Convert from '@/classes/convert';
import type ShipMaster from '@/classes/fleet/shipMaster';
import { getEnabledShipTypes } from '@/composables/shipPickerFilter';
import { formatShipName } from '@/lib/shipDisplayHelper';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiDialog, UiInput } from '@/components/ui';

interface Props {
  open: boolean;
  selectedShipId: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  select: [shipId: number];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const keyword = ref('');
const finalOnly = ref(true);
const stockOnly = ref(false);
const typeIndex = ref(0);

const isNotJapanese = computed(() => locale.value !== 'ja');
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const hasShipStock = computed(() => stockStore.shipStock.length > 0);
const ownedShipIdSet = computed(() => new Set(stockStore.shipStock.map((s) => s.id)));
const types = computed(() => getEnabledShipTypes(masterStore.ships));

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      keyword.value = '';
      stockOnly.value = false;
    }
  },
);

const groupedShips = computed(() => {
  const all = masterStore.ships;
  const word = keyword.value.trim().toUpperCase();
  const ownedSet = ownedShipIdSet.value;
  let filtered: ShipMaster[];

  if (word) {
    const num = Number(word);
    const isPositiveInt = Number.isInteger(num) && num > 0;
    filtered = all.filter((v) => {
      if (isPositiveInt && (v.id === num || v.albumId === num)) return true;
      if (v.name.toUpperCase().includes(word)) return true;
      if (v.yomi.toUpperCase().includes(word)) return true;
      if (needTrans.value && formatShipName(v, true, t).toUpperCase().includes(word)) return true;
      return false;
    });
  } else {
    const def = types.value[typeIndex.value];
    filtered = def ? all.filter((v) => def.types.includes(v.type)) : all.slice();
    if (finalOnly.value) {
      filtered = filtered.filter((v) => v.isFinal);
    }
  }

  if (stockOnly.value && hasShipStock.value) {
    filtered = filtered.filter((v) => ownedSet.has(v.id));
  }

  const groups: { typeName: string; ships: ShipMaster[] }[] = [];
  for (let i = 0; i < Const.SHIP_TYPES_ALT_INFO.length; i += 1) {
    const info = Const.SHIP_TYPES_ALT_INFO[i];
    const ships = filtered
      .filter((v) => v.type2 === info.id)
      .sort((a, b) => a.sort - b.sort);
    if (ships.length) groups.push({ typeName: info.name, ships });
  }
  return groups;
});

function getShipName(ship: ShipMaster): string {
  return formatShipName(ship, needTrans.value, t);
}

function getTypeName(name: string): string {
  if (!isNotJapanese.value) return name;
  return Convert.getShipTypeNameArray(name).map((v) => (v ? String(t(v)) : '')).join('');
}

function chooseShip(shipId: number): void {
  emit('select', shipId);
  emit('update:open', false);
}

function clearSelection(): void {
  emit('select', 0);
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Setting.好きな艦娘を選択')"
    class="flex h-[82vh] w-[min(96vw,70rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-0"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex shrink-0 flex-wrap items-center gap-3 border-b border-border-subtle px-3 py-2">
      <div class="relative w-52">
        <IconMagnify class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
        <UiInput
          v-model="keyword"
          type="search"
          :placeholder="t('ItemList.図鑑id 名称検索')"
          class="h-8 pl-7 text-xs"
        />
      </div>
      <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs" :class="keyword ? 'opacity-40' : ''">
        <input v-model="finalOnly" :disabled="Boolean(keyword)" type="checkbox" class="accent-accent" />
        <span>{{ t('Fleet.最終改造') }}</span>
      </label>
      <label v-if="hasShipStock" class="inline-flex cursor-pointer items-center gap-1.5 text-xs">
        <input v-model="stockOnly" type="checkbox" class="accent-accent" />
        <span>{{ t('Setting.在籍艦のみ') }}</span>
      </label>
    </div>

    <div class="flex shrink-0 flex-wrap items-center gap-1 border-b border-border-subtle px-3 py-1.5">
      <button
        v-for="(def, idx) in types"
        :key="def.text"
        type="button"
        :disabled="Boolean(keyword)"
        class="cursor-pointer rounded px-2 py-1 text-[11px] transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="idx === typeIndex && !keyword ? 'border border-accent/60 bg-accent-soft text-text-primary' : 'border border-transparent text-text-secondary hover:bg-subtle'"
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
            v-for="ship in group.ships"
            :key="ship.id"
            type="button"
            class="relative flex cursor-pointer items-center gap-1.5 rounded border p-1 text-left transition-colors"
            :class="ship.id === props.selectedShipId ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-subtle'"
            @click="chooseShip(ship.id)"
          >
            <img
              :src="assetUrl(`img/ship/banner/${ship.id}.png`)"
              :alt="getShipName(ship)"
              draggable="false"
              class="h-[30px] w-[120px] shrink-0 rounded-xs object-contain"
              loading="lazy"
            />
            <div class="min-w-0 flex-1">
              <div class="text-[10px] text-accent tabular-nums">id {{ ship.id }}</div>
              <div class="truncate text-xs text-text-primary">{{ getShipName(ship) }}</div>
            </div>
            <IconCheck v-if="ship.id === props.selectedShipId" class="absolute right-1 top-1 h-3.5 w-3.5 text-accent" />
          </button>
        </div>
      </div>

      <p v-if="groupedShips.length === 0" class="py-10 text-center text-xs text-text-muted">
        {{ t('UI.該当する艦娘がありません') }}
      </p>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" :disabled="props.selectedShipId <= 0" @click="clearSelection">
        {{ t('Setting.未設定に戻す') }}
      </UiButton>
      <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
