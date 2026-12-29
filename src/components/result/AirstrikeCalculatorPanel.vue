<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconSync from '~icons/mdi/sync';
import {
  calculateAirstrikeRows,
  createAirstrikeItem,
  getAirbaseMapBonus,
  getCriticalBonus,
  getRikuteiBonus,
  histogramToSlotDist,
  type AirstrikeDamageRow,
  type AirstrikeOptions,
} from '@/classes/aerialCombat/airstrikeDamage';
import Airbase from '@/classes/airbase/airbase';
import { FLEET_TYPE } from '@/classes/const';
import Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type FleetInfo from '@/classes/fleet/fleetInfo';
import Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { getItemBattleHistogram } from '@/composables/fleetFirepowerLogic';
import { useSettingStore } from '@/stores/setting';
import AirstrikeTermsTooltip from '@/components/airbase/AirstrikeTermsTooltip.vue';
import { UiNumberInput, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';

interface Props {
  attacker: Ship | Airbase | Enemy;
  item: Item | null;
  battleFleets: EnemyFleet[];
  fleetInfo?: FleetInfo;
  defenseIndex?: number;
  hideDefenseSelector?: boolean;
  /** 残機数分布を使わず、搭載数を直接指定して計算する */
  disableDistribution?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  fleetInfo: undefined,
  defenseIndex: undefined,
  hideDefenseSelector: false,
  disableDistribution: false,
});

const emit = defineEmits<{
  'update:defenseIndex': [index: number];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const CONTACT_OPTIONS = [
  { value: '1', label: '-' },
  { value: '1.2', label: '120%' },
  { value: '1.17', label: '117%' },
  { value: '1.12', label: '112%' },
];

const AMMO_OPTIONS = [
  { value: '1', label: '～50%' },
  { value: '0.9', label: '45%' },
  { value: '0.8', label: '40%' },
  { value: '0.7', label: '35%' },
  { value: '0.6', label: '30%' },
  { value: '0.5', label: '25%' },
  { value: '0.4', label: '20%' },
  { value: '0.3', label: '15%' },
  { value: '0.2', label: '10%' },
  { value: '0.1', label: '5%' },
];

interface DefenseOption {
  label: string;
  value: number;
  ships: (Ship | Enemy)[];
  isUnion: boolean;
  area: number;
  node: string;
  radius: number;
}

const isAirbase = computed(() => props.attacker instanceof Airbase);
const isEnemy = computed(() => props.attacker instanceof Enemy);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const rikuteiOptions = computed(() => [
  { value: '1', label: '-' },
  { value: '1.12', label: t('Result.二式陸偵') },
  { value: '1.15', label: t('Result.二式陸偵(熟練)') },
]);

const defenseFleets = computed<DefenseOption[]>(() => {
  if (isEnemy.value) {
    const list: DefenseOption[] = [];
    const fi = props.fleetInfo;
    if (fi) {
      if (fi.unionFleet && fi.unionFleet.ships.length) {
        list.push({
          label: t('Fleet.連合艦隊'),
          value: 0,
          ships: fi.unionFleet.ships.filter((v) => !v.isEmpty),
          isUnion: true,
          area: 0,
          node: '',
          radius: 0,
        });
      }
      for (let i = 0; i < Math.max(0, fi.fleets.length - 1); i += 1) {
        list.push({
          label: t('Fleet.第x艦隊', { number: i + 1 }),
          value: list.length,
          ships: fi.fleets[i].ships.filter((v) => !v.isEmpty),
          isUnion: false,
          area: 0,
          node: '',
          radius: 0,
        });
      }
    }
    return list;
  }

  return props.battleFleets.map((f, i) => ({
    label: f.nodeName ? `${t('Result.x戦目', { number: i + 1 })} (${f.nodeName})` : t('Result.x戦目', { number: i + 1 }),
    value: i,
    ships: f.enemies.filter((v) => v.data.id > 0),
    isUnion: f.isUnion,
    area: f.area,
    node: f.nodeName,
    radius: Math.max(0, ...f.radius),
  }));
});

const localDefenseIndex = ref(0);
const activeDefenseIndex = computed<number>(() => {
  const raw = props.defenseIndex !== undefined ? props.defenseIndex : localDefenseIndex.value;
  return Math.max(0, Math.min(raw, Math.max(0, defenseFleets.value.length - 1)));
});

watch(
  () => [props.attacker, defenseFleets.value.length] as const,
  () => {
    if (props.defenseIndex !== undefined) return;
    if (props.attacker instanceof Airbase) {
      localDefenseIndex.value = Math.min(
        props.attacker.battleTarget[1] ?? 0,
        Math.max(0, defenseFleets.value.length - 1),
      );
    } else if (props.attacker instanceof Ship) {
      localDefenseIndex.value = Math.max(0, defenseFleets.value.length - 1);
    } else {
      localDefenseIndex.value = 0;
    }
  },
  { immediate: true },
);

const defenseFleet = computed<DefenseOption | undefined>(() => defenseFleets.value[activeDefenseIndex.value]);
const defenseRadius = computed(() => defenseFleet.value?.radius ?? 0);
const defenseSelectOptions = computed(() =>
  defenseFleets.value.map((d) => ({ value: String(d.value), label: d.label })),
);

const remodel = ref(0);
const manualSlot = ref(0);
const useResult = ref(true);
const contactBonus = ref(1);
const ammoRate = ref(1);
const isCritical = ref(false);

const defaultRikuteiBonus = computed(() => (
  props.attacker instanceof Airbase ? getRikuteiBonus(props.attacker.items) : 1
));
const defaultAfterCapBonus = computed(() => (
  props.attacker instanceof Airbase
    ? getAirbaseMapBonus(defenseFleet.value?.area ?? 0, props.attacker.items)
    : 1
));
const rikuteiBonus = ref(defaultRikuteiBonus.value);
const afterCapBonus = ref(defaultAfterCapBonus.value);

watch(defaultRikuteiBonus, (value) => { rikuteiBonus.value = value; });
watch(defaultAfterCapBonus, (value) => { afterCapBonus.value = value; });

watch(
  () => props.item,
  (item) => {
    remodel.value = item?.remodel ?? 0;
    manualSlot.value = item?.fullSlot ?? 0;
  },
  { immediate: true },
);

const resultDist = computed(() => {
  const item = props.item;
  if (!item) return [];
  if (props.attacker instanceof Ship) {
    const battleHist = getItemBattleHistogram(item, activeDefenseIndex.value);
    if (battleHist.length > 0) return histogramToSlotDist(battleHist);
  }
  return histogramToSlotDist(item.slotHistogram ?? []);
});
const enabledDist = computed(() => !props.disableDistribution && resultDist.value.length > 0);
const slotDist = computed(() => (
  useResult.value && enabledDist.value ? resultDist.value : [{ slot: manualSlot.value, rate: 1 }]
));
const minSlot = computed(() => slotDist.value[0].slot);
const maxSlot = computed(() => slotDist.value[slotDist.value.length - 1].slot);

const calcItem = computed(() => createAirstrikeItem(props.item ?? new Item(), manualSlot.value, remodel.value));
const criticalBonus = computed(() => getCriticalBonus(props.attacker, calcItem.value));

const options = computed<AirstrikeOptions>(() => {
  const isUnion = defenseFleet.value?.isUnion ?? false;
  const fleetType = isUnion && isEnemy.value && props.fleetInfo
    ? props.fleetInfo.fleetType
    : FLEET_TYPE.SINGLE;
  return {
    attacker: props.attacker,
    item: calcItem.value,
    isUnion,
    fleetType,
    isCritical: isCritical.value,
    contactBonus: contactBonus.value,
    rikuteiBonus: isAirbase.value ? rikuteiBonus.value : 1,
    manualAfterCapBonus: afterCapBonus.value,
    ammoRate: isAirbase.value ? 1 : ammoRate.value,
  };
});

const rows = computed(() => calculateAirstrikeRows(options.value, slotDist.value, defenseFleet.value?.ships ?? []));

function handleDefenseChange(val: string): void {
  const idx = Number(val);
  if (!Number.isFinite(idx)) return;
  localDefenseIndex.value = idx;
  emit('update:defenseIndex', idx);
}

function getDefenseName(ship: Ship | Enemy): string {
  const { data } = ship;
  if (needTrans.value) {
    if (data instanceof ShipMaster) {
      return ShipMaster.getSuffix(data).map((v) => (v ? t(v) : '')).join('');
    }
    if (data.name) {
      return EnemyMaster.getSuffix(data.name).map((v) => (v ? t(v) : '')).join('');
    }
  }
  return data.name || '';
}

function getDamageText(row: AirstrikeDamageRow): string {
  if (row.status !== 'normal') return '';
  if (row.maxDamage === 0) return maxSlot.value > 0 ? t('Result.割合ダメージ') : '';
  if (row.minDamage > 0) return `${row.minDamage} ~ ${row.maxDamage}`;
  return `${minSlot.value > 0 ? t('Result.割合ダメージ') : 0} ~ ${row.maxDamage}`;
}

function getRowClass(row: AirstrikeDamageRow): string {
  if (row.death >= 90) return 'bg-status-info-soft/60';
  if (row.death + row.taiha >= 70) return 'bg-status-danger-soft/60';
  if (row.death + row.taiha + row.chuha >= 50) return 'bg-status-warning-soft/60';
  return '';
}

function formatRate(row: AirstrikeDamageRow, rate: number): string {
  return getDamageText(row) ? `${rate}%` : '';
}
</script>

<template>
  <div class="flex flex-col gap-2.5 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
    <span class="text-xs font-semibold text-text-primary">{{ t('Result.火力計算') }}</span>

    <div class="flex flex-wrap items-end gap-2 text-[10px] text-text-secondary">
      <label class="flex w-16 flex-col gap-0.5">
        <span>{{ t('Common.改修値') }}</span>
        <UiNumberInput
          v-model="remodel"
          :min="0"
          :max="10"
          class="text-right tabular-nums"
        />
      </label>
      <label class="flex w-16 flex-col gap-0.5">
        <span>{{ t('Result.搭載数') }}</span>
        <UiNumberInput
          v-model="manualSlot"
          :min="0"
          :max="999"
          :disabled="enabledDist && useResult"
          class="text-right tabular-nums"
        />
      </label>
      <div v-if="isAirbase" class="flex w-36 flex-col gap-0.5">
        <span>{{ t('EType.陸上偵察機') }}</span>
        <UiSelect
          :model-value="String(rikuteiBonus)"
          :options="rikuteiOptions"
          @update:model-value="(v) => { rikuteiBonus = Number(v); }"
        />
      </div>
      <div class="flex w-20 flex-col gap-0.5">
        <span>{{ t('Fleet.触接') }}</span>
        <UiSelect
          :model-value="String(contactBonus)"
          :options="CONTACT_OPTIONS"
          @update:model-value="(v) => { contactBonus = Number(v); }"
        />
      </div>
      <div class="flex flex-col gap-0.5">
        <span class="inline-flex items-center gap-1">
          {{ t('Result.特効') }}
          <UiTooltip :text="t('Result.キャップ後火力に適用される倍率です。')">
            <IconHelpCircleOutline class="h-3 w-3 text-text-muted" />
          </UiTooltip>
        </span>
        <div class="flex items-center gap-1">
          <UiNumberInput
            v-model="afterCapBonus"
            :min="0"
            :max="9999"
            :step="0.01"
            :integer="false"
            class="w-20 text-right tabular-nums"
          />
          <button
            type="button"
            class="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary"
            :aria-label="t('Common.リセット')"
            :title="t('Common.リセット')"
            @click="afterCapBonus = defaultAfterCapBonus"
          >
            <IconSync class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div v-if="!isAirbase" class="flex w-24 flex-col gap-0.5">
        <span>{{ t('Result.残弾薬') }}</span>
        <UiSelect
          :model-value="String(ammoRate)"
          :options="AMMO_OPTIONS"
          @update:model-value="(v) => { ammoRate = Number(v); }"
        />
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <div v-if="enabledDist" class="inline-flex items-center gap-1">
        <UiSwitch v-model="useResult" :label="t('Result.残機数分布を利用')" />
        <UiTooltip class="max-w-72">
          <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
          <template #content>
            <p>{{ t('Result.対空砲火により撃墜される機数の確率分布を利用して計算します。') }}</p>
            <p>{{ t('Result.搭載数を固定してダメージを確認したい場合はチェックを外してください。') }}</p>
          </template>
        </UiTooltip>
      </div>
      <div class="inline-flex items-center gap-1">
        <UiSwitch v-model="isCritical" :label="t('Result.クリティカル')" />
        <UiTooltip class="max-w-72">
          <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
          <template #content>
            <p>{{ t('Result.クリティカル発生時のダメージを表示します。') }}</p>
            <p class="tabular-nums">
              {{ t('Result.クリティカル補正') }}(×1.50) × {{ t('Result.熟練度クリティカル補正') }}(×{{ criticalBonus.toFixed(2) }})
            </p>
          </template>
        </UiTooltip>
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2 text-xs">
      <span class="font-medium text-text-primary">{{ t('Result.ダメージ計算結果') }}</span>
      <span v-if="isAirbase" class="text-[11px] text-text-secondary tabular-nums">
        <template v-if="defenseFleet">{{ defenseFleet.node || t('Result.x戦目', { number: activeDefenseIndex + 1 }) }}</template>
        <template v-if="defenseRadius"> / {{ t('Common.半径') }} {{ defenseRadius }}</template>
      </span>
      <div v-else-if="!props.hideDefenseSelector && defenseSelectOptions.length > 0" class="flex items-center gap-2">
        <span class="hidden text-[11px] text-text-secondary sm:inline">{{ t('Result.防御艦隊') }}</span>
        <div class="w-40">
          <UiSelect
            :model-value="String(activeDefenseIndex)"
            :options="defenseSelectOptions"
            @update:model-value="handleDefenseChange"
          />
        </div>
      </div>
    </div>

    <div v-if="rows.length" class="overflow-x-auto">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-y border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
            <th></th>
            <th class="px-1.5 py-1">{{ t('Common.耐久') }}</th>
            <th class="px-1.5 py-1">{{ t('Common.装甲') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.ダメージ幅') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.撃沈率') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.大破率') }}</th>
            <th class="px-1.5 py-1">{{ t('Result.中破率') }}</th>
          </tr>
        </thead>
        <tbody>
          <UiTooltip
            v-for="(row, i) in rows"
            :key="i"
            :disabled="row.status !== 'normal'"
            :delay-duration="settingStore.setting.popUpCount"
            side="top"
            follow-cursor
            class="p-2.5"
          >
            <tr class="border-b border-border-subtle" :class="getRowClass(row)">
              <td class="py-0.5 text-left">
                <img
                  :src="assetUrl(`img/ship/banner/${row.defense.data.id}.png`)"
                  :alt="getDefenseName(row.defense)"
                  :title="getDefenseName(row.defense)"
                  class="h-[24px] w-24 object-contain"
                />
              </td>
              <td class="px-1.5">{{ row.defense.hp }}</td>
              <td class="px-1.5">{{ row.defense.actualArmor }}</td>
              <td v-if="row.status === 'disabledAsw'" colspan="4" class="px-1.5 text-center text-text-muted">
                {{ t('Result.対潜攻撃不可') }}
              </td>
              <template v-else>
                <td class="px-1.5">{{ getDamageText(row) }}</td>
                <td v-if="row.death >= 100" colspan="3" class="px-1.5 text-center font-semibold text-status-danger">
                  {{ t('Result.確殺') }}
                </td>
                <template v-else>
                  <td class="px-1.5">{{ formatRate(row, row.death) }}</td>
                  <td class="px-1.5">{{ formatRate(row, row.taiha) }}</td>
                  <td class="px-1.5">{{ formatRate(row, row.chuha) }}</td>
                </template>
              </template>
            </tr>
            <template #content>
              <AirstrikeTermsTooltip :options="options" :defense="row.defense" :min-slot="minSlot" :max-slot="maxSlot" />
            </template>
          </UiTooltip>
        </tbody>
      </table>
    </div>
    <p v-else class="py-6 text-center text-[11px] text-text-muted">
      {{ isEnemy ? t('UI.この艦隊に艦娘が配備されていません。') : t('UI.敵艦隊が設定されていません。') }}
    </p>
  </div>
</template>
