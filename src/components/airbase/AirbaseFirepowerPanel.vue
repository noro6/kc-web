<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconSync from '~icons/mdi/sync';
import {
  calculateAirstrikeRows,
  createAirstrikeItem,
  getAirbaseMapBonus,
  getRikuteiBonus,
  histogramToSlotDist,
  type AirstrikeDamageRow,
  type AirstrikeOptions,
} from '@/classes/aerialCombat/airstrikeDamage';
import type Airbase from '@/classes/airbase/airbase';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import Item from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiInput, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';
import AirstrikeTermsTooltip from './AirstrikeTermsTooltip.vue';

interface Props {
  airbase: Airbase;
  item: Item | null;
  enemyFleets: EnemyFleet[];
}

const props = defineProps<Props>();

const { t } = useI18n();
const settingStore = useSettingStore();

const CONTACT_OPTIONS = [
  { value: '1', label: '-' },
  { value: '1.2', label: '120%' },
  { value: '1.17', label: '117%' },
  { value: '1.12', label: '112%' },
];

const rikuteiOptions = computed(() => [
  { value: '1', label: '-' },
  { value: '1.12', label: t('Result.二式陸偵') },
  { value: '1.15', label: t('Result.二式陸偵(熟練)') },
]);

const defenseFleet = computed<EnemyFleet | undefined>(() => (
  props.enemyFleets[Math.min(props.airbase.battleTarget[1], props.enemyFleets.length - 1)]
));
const defenses = computed(() => defenseFleet.value?.enemies.filter((v) => v.data.id > 0) ?? []);
const defenseRadius = computed(() => Math.max(0, ...(defenseFleet.value?.radius ?? [])));

const remodel = ref(0);
const manualSlot = ref(0);
const useResult = ref(true);
const contactBonus = ref(1);
const defaultRikuteiBonus = computed(() => getRikuteiBonus(props.airbase.items));
const defaultAfterCapBonus = computed(() => getAirbaseMapBonus(defenseFleet.value?.area ?? 0, props.airbase.items));
const rikuteiBonus = ref(defaultRikuteiBonus.value);
const afterCapBonus = ref(defaultAfterCapBonus.value);
const isCritical = ref(false);

// 装備変更で既定値が変わったときだけ追従し、それ以外は手動で入れた値を残す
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

const resultDist = computed(() => histogramToSlotDist(props.item?.slotHistogram ?? []));
const enabledDist = computed(() => resultDist.value.length > 0);
const slotDist = computed(() => (
  useResult.value && enabledDist.value ? resultDist.value : [{ slot: manualSlot.value, rate: 1 }]
));
const minSlot = computed(() => slotDist.value[0].slot);
const maxSlot = computed(() => slotDist.value[slotDist.value.length - 1].slot);

const options = computed<AirstrikeOptions>(() => ({
  attacker: props.airbase,
  item: createAirstrikeItem(props.item ?? new Item(), manualSlot.value, remodel.value),
  isUnion: defenseFleet.value?.isUnion ?? false,
  isCritical: isCritical.value,
  contactBonus: contactBonus.value,
  rikuteiBonus: rikuteiBonus.value,
  manualAfterCapBonus: afterCapBonus.value,
}));

const rows = computed(() => calculateAirstrikeRows(options.value, slotDist.value, defenses.value));

function clampInteger(raw: string, max: number): number {
  return Math.max(0, Math.min(max, Math.floor(Number(raw) || 0)));
}

function getDamageText(row: AirstrikeDamageRow): string {
  if (row.status !== 'normal') return '';
  if (row.maxDamage === 0) return maxSlot.value > 0 ? t('Result.割合ダメージ') : '';
  if (row.minDamage > 0) return `${row.minDamage} ~ ${row.maxDamage}`;
  // 全滅していないのに 0 なら割合ダメージ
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
        <UiInput
          type="number"
          :model-value="remodel"
          :min="0"
          :max="10"
          class="text-right tabular-nums"
          @update:model-value="(v) => { remodel = clampInteger(v, 10); }"
        />
      </label>
      <label class="flex w-16 flex-col gap-0.5">
        <span>{{ t('Result.搭載数') }}</span>
        <UiInput
          type="number"
          :model-value="manualSlot"
          :min="0"
          :max="999"
          :disabled="enabledDist && useResult"
          class="text-right tabular-nums"
          @update:model-value="(v) => { manualSlot = clampInteger(v, 999); }"
        />
      </label>
      <div class="flex w-36 flex-col gap-0.5">
        <span>{{ t('EType.陸上偵察機') }}</span>
        <UiSelect :model-value="String(rikuteiBonus)" :options="rikuteiOptions" @update:model-value="(v) => { rikuteiBonus = Number(v); }" />
      </div>
      <div class="flex w-20 flex-col gap-0.5">
        <span>{{ t('Fleet.触接') }}</span>
        <UiSelect :model-value="String(contactBonus)" :options="CONTACT_OPTIONS" @update:model-value="(v) => { contactBonus = Number(v); }" />
      </div>
      <div class="flex flex-col gap-0.5">
        <span class="inline-flex items-center gap-1">
          {{ t('Result.特効') }}
          <UiTooltip :text="t('Result.キャップ後火力に適用される倍率です。')">
            <IconHelpCircleOutline class="h-3 w-3 text-text-muted" />
          </UiTooltip>
        </span>
        <div class="flex items-center gap-1">
          <UiInput
            type="number"
            step="0.01"
            :model-value="afterCapBonus"
            :min="0"
            class="w-20 text-right tabular-nums"
            @update:model-value="(v) => { afterCapBonus = Math.max(0, Number(v) || 0); }"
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
              {{ t('Result.クリティカル補正') }}(×1.50) × {{ t('Result.熟練度クリティカル補正') }}(×{{ options.item.getProfCriticalBonus().toFixed(2) }})
            </p>
          </template>
        </UiTooltip>
      </div>
    </div>

    <div class="flex items-center justify-between border-t border-border-subtle pt-2 text-xs">
      <span class="font-medium text-text-primary">{{ t('Result.ダメージ計算結果') }}</span>
      <span class="text-[11px] text-text-secondary tabular-nums">
        <template v-if="defenseFleet">{{ defenseFleet.nodeName || t('Result.x戦目', { number: Math.min(props.airbase.battleTarget[1], props.enemyFleets.length - 1) + 1 }) }}</template>
        <template v-if="defenseRadius"> / {{ t('Common.半径') }} {{ defenseRadius }}</template>
      </span>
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
              <td class="py-0.5">
                <img
                  :src="assetUrl(`img/ship/banner/${row.defense.data.id}.png`)"
                  :alt="row.defense.data.name"
                  :title="row.defense.data.name"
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
    <p v-else class="py-6 text-center text-[11px] text-text-muted">{{ t('UI.敵艦隊が設定されていません。') }}</p>
  </div>
</template>
