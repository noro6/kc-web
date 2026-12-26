<script setup lang="ts">
import sum from 'lodash/sum';
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCheck from '~icons/mdi/check';
import IconCheckAll from '~icons/mdi/check-all';
import IconClose from '~icons/mdi/close';
import IconStar from '~icons/mdi/star';
import IconSync from '~icons/mdi/sync';
import Const from '@/classes/const';
import type Fleet from '@/classes/fleet/fleet';
import ShipMaster from '@/classes/fleet/shipMaster';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiInput } from '@/components/ui';

interface Props {
  fleet: Fleet;
}

const props = defineProps<Props>();
const { t, locale } = useI18n();
const masterStore = useMasterStore();
const stockStore = useStockStore();
const settingStore = useSettingStore();

const worlds = ref<{ world: number; text: string; isChecked: boolean }[]>([]);
const structureText = ref('');
const structureText2 = ref('');
const outputLang = ref<'ja' | 'en'>('ja');

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const ships = computed(() => props.fleet.ships.filter((v) => v.data.id > 0 && v.isActive));
const totalLevel = computed(() => sum(ships.value.map((v) => v.level)));
const totalFirePower = computed(() => sum(ships.value.map((v) => v.displayStatus.firePower + Math.floor(sum(v.items.map((w) => w.bonusExpeditionFire))))));
const totalAntiAir = computed(() => sum(ships.value.map((v) => v.displayStatus.antiAir + Math.floor(sum(v.items.map((w) => w.bonusExpeditionAntiAir))))));
const totalAsw = computed(() => sum(ships.value.map((v) => v.displayStatus.asw + Math.floor(sum(v.items.map((w) => w.bonusExpeditionAsw))))));
const totalLoS = computed(() => sum(ships.value.map((v) => v.displayStatus.LoS + Math.floor(sum(v.items.map((w) => w.bonusExpeditionScout))))));
const includePlane = computed(() => ships.value.some((v) => v.items.some((x) => x.data.isPlane)));

function getShipName(master: ShipMaster): string {
  if (needTrans.value && master.name) {
    return ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return master.name || '';
}

function buildStructureText(): void {
  const text1: string[] = [];
  const text2: string[] = [];
  const ships1 = ships.value.filter((v) => !v.isEscort);
  const ships2 = ships.value.filter((v) => v.isEscort);

  for (let i = 0; i < Const.SHIP_TYPES_ALT3.length; i += 1) {
    const type = Const.SHIP_TYPES_ALT3[i];
    const c1 = ships1.filter((v) => type.type === v.data.type).length;
    if (c1) {
      text1.push(outputLang.value === 'ja' ? `${c1 > 1 ? c1 : ''}${t(`SType.${type.text}`, {}, { locale: 'en' })}` : `${type.text}${c1 > 1 ? c1 : ''}`);
    }
    const c2 = ships2.filter((v) => type.type === v.data.type).length;
    if (c2) {
      text2.push(outputLang.value === 'ja' ? `${c2 > 1 ? c2 : ''}${t(`SType.${type.text}`, {}, { locale: 'en' })}` : `${type.text}${c2 > 1 ? c2 : ''}`);
    }
  }
  outputLang.value = outputLang.value === 'ja' ? 'en' : 'ja';
  structureText.value = text1.join(' ');
  structureText2.value = text2.join(' ');
}

const expeditionRows = computed(() => {
  const checkedWorlds = new Set(worlds.value.filter((w) => w.isChecked).map((w) => w.world));
  return Const.EXPEDITIONS
    .filter((exp) => checkedWorlds.has(exp.world))
    .map((exp) => {
      const flagshipLevel = (ships.value[0]?.level ?? 0) - exp.minFlagshipLv;
      const level = totalLevel.value - exp.totalLevel;
      const calcRatio = (cur: number, req?: number) => {
        const diff = cur - (req ?? 0);
        if (diff < 0) return diff;
        if (!req) return 0;
        return Math.min(999, Math.floor((100 * cur) / req));
      };
      const fire = calcRatio(totalFirePower.value, exp.statuses.fire);
      const antiAir = calcRatio(totalAntiAir.value, exp.statuses.antiAir);
      const asw = calcRatio(totalAsw.value, exp.statuses.asw);
      const scout = calcRatio(totalLoS.value, exp.statuses.scout);
      return {
        id: exp.id,
        name: exp.name,
        flagshipLevel,
        level: level >= 0 ? '' : String(level),
        fire,
        antiAir,
        asw,
        scout,
        failed: flagshipLevel < 0 || level < 0 || fire < 0 || antiAir < 0 || asw < 0 || scout < 0,
      };
    });
});

function toggleWorld(worldId: number): void {
  worlds.value = worlds.value.map((w) => (w.world === worldId ? { ...w, isChecked: !w.isChecked } : w));
  stockStore.updateExpeditionWorlds(worlds.value.filter((w) => w.isChecked).map((w) => w.world));
}

function toggleAllWorlds(): void {
  const next = worlds.value.some((w) => !w.isChecked);
  worlds.value = worlds.value.map((w) => ({ ...w, isChecked: next }));
  stockStore.updateExpeditionWorlds(worlds.value.filter((w) => w.isChecked).map((w) => w.world));
}

function selectOnFocus(e: FocusEvent): void {
  if (e.target instanceof HTMLInputElement) e.target.select();
}

onMounted(() => {
  const checked = stockStore.checkedExpeditionWorlds;
  worlds.value = masterStore.worlds
    .filter((w) => Const.EXPEDITIONS.some((e) => e.world === w.world))
    .map((w) => ({
      world: w.world,
      text: w.name,
      isChecked: !checked.length || checked.includes(w.world),
    }));
  buildStructureText();
});
</script>

<template>
  <div class="flex flex-col gap-3 p-1 text-xs">
    <!-- Structure text -->
    <div class="flex flex-wrap items-center justify-end gap-2">
      <UiButton variant="ghost" size="icon" class="h-7 w-7" @click="buildStructureText">
        <IconSync class="h-4 w-4" />
      </UiButton>
      <UiInput :model-value="structureText" readonly class="h-7 w-52 text-xs" @focus="selectOnFocus" />
      <UiInput v-if="structureText2" :model-value="structureText2" readonly class="h-7 w-48 text-xs" @focus="selectOnFocus" />
    </div>

    <!-- Ship status table -->
    <div class="overflow-x-auto rounded-md border border-border-subtle">
      <table class="w-full border-collapse text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-subtle bg-subtle text-text-secondary">
            <th class="px-2 py-1.5 text-left font-medium"></th>
            <th class="px-2 py-1.5 text-right font-medium">Lv</th>
            <th class="px-2 py-1.5 text-right font-medium">{{ t('Common.火力') }}</th>
            <th class="px-2 py-1.5 text-right font-medium">{{ t('Common.対空') }}</th>
            <th class="px-2 py-1.5 text-right font-medium">{{ t('Common.対潜') }}</th>
            <th class="px-2 py-1.5 text-right font-medium">{{ t('Common.索敵') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(ship, i) in ships" :key="i" class="border-b border-border-subtle/60" :class="ship.isEscort ? 'bg-subtle/40' : ''">
            <td class="flex items-center gap-1.5 px-1 py-1">
              <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" alt="" class="h-[26px] w-[104px] shrink-0 rounded-xs object-contain" />
              <span class="truncate">{{ getShipName(ship.data) }}</span>
            </td>
            <td class="px-2 py-1 text-right">{{ ship.level }}</td>
            <td class="px-2 py-1 text-right">{{ ship.displayStatus.firePower }}</td>
            <td class="px-2 py-1 text-right">{{ ship.displayStatus.antiAir }}</td>
            <td class="px-2 py-1 text-right">{{ ship.displayStatus.asw }}</td>
            <td class="px-2 py-1 text-right">{{ ship.displayStatus.LoS }}</td>
          </tr>
          <tr class="bg-elevated font-semibold">
            <td class="px-2 py-1.5">{{ t('Common.合計') }}</td>
            <td class="px-2 py-1.5 text-right">{{ totalLevel }}</td>
            <td class="px-2 py-1.5 text-right">{{ totalFirePower }}</td>
            <td class="px-2 py-1.5 text-right">{{ totalAntiAir }}</td>
            <td class="px-2 py-1.5 text-right">{{ totalAsw }}</td>
            <td class="px-2 py-1.5 text-right">{{ totalLoS }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Expedition checker -->
    <div class="flex flex-col gap-2">
      <h4 class="text-xs font-semibold text-text-primary">{{ t('Common.遠征ステータスチェッカー') }}</h4>
      <div v-if="includePlane" class="rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1.5 text-[11px] text-status-warning">
        {{ t('Common.艦隊に艦載機が含まれています。遠征における艦載機の性能に対する補正の計算式が不明なため、遠征のステータス調整に利用する際は十分注意してください。') }}
      </div>

      <div class="rounded-md border border-border-subtle bg-elevated/40 p-2">
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-2.5 text-[11px]">
            <label v-for="w in worlds" :key="w.world" class="inline-flex cursor-pointer items-center gap-1">
              <input type="checkbox" :checked="w.isChecked" class="accent-accent" @change="toggleWorld(w.world)" />
              <span>{{ w.text }}</span>
            </label>
          </div>
          <UiButton variant="secondary" size="sm" class="h-6 px-2 text-[10px]" @click="toggleAllWorlds">
            <IconCheckAll class="h-3.5 w-3.5" />
            <span>{{ t('Database.一括チェック') }}</span>
          </UiButton>
        </div>

        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-[11px] tabular-nums">
            <thead>
              <tr class="border-y border-border-subtle text-text-secondary">
                <th class="px-2 py-1 text-left font-medium">{{ t('ItemList.名称') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.旗艦Lv') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.合計Lv') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.火力') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.対空') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.対潜') }}</th>
                <th class="whitespace-nowrap px-1.5 py-1 text-right font-medium">{{ t('Common.索敵') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in expeditionRows" :key="row.id" class="border-b border-border-subtle/50" :class="row.failed ? 'bg-status-danger-soft/40' : ''">
                <td class="whitespace-nowrap px-2 py-1 text-[10px]">{{ row.id }} : {{ row.name }}</td>
                <td class="whitespace-nowrap px-1.5 py-1 text-right">
                  <IconCheck v-if="row.flagshipLevel >= 0" class="inline h-3.5 w-3.5 text-status-success" />
                  <IconClose v-else class="inline h-3.5 w-3.5 text-status-danger" />
                  <span class="inline-block w-8 text-[10px]">{{ row.flagshipLevel >= 0 ? `+${row.flagshipLevel}` : row.flagshipLevel }}</span>
                </td>
                <td class="whitespace-nowrap px-1.5 py-1 text-right">
                  <IconCheck v-if="!row.level" class="inline h-3.5 w-3.5 text-status-success" />
                  <IconClose v-else class="inline h-3.5 w-3.5 text-status-danger" />
                  <span class="inline-block w-8 text-[10px]">{{ row.level }}</span>
                </td>
                <td v-for="(val, colIdx) in [row.fire, row.antiAir, row.asw, row.scout]" :key="colIdx" class="whitespace-nowrap px-1.5 py-1 text-right">
                  <IconStar v-if="val >= 217" class="inline h-3.5 w-3.5 text-accent" />
                  <IconCheck v-else-if="val >= 0" class="inline h-3.5 w-3.5 text-status-success" />
                  <IconClose v-else class="inline h-3.5 w-3.5 text-status-danger" />
                  <span class="inline-block w-8 text-[10px]">{{ val ? (val > 0 ? `${val}%` : val) : '' }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
