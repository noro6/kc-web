<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { useI18n } from 'vue-i18n';
import IconAirplaneTakeoff from '~icons/mdi/airplane-takeoff';
import IconAlert from '~icons/mdi/alert';
import IconBomb from '~icons/mdi/bomb';
import IconCamera from '~icons/mdi/camera';
import IconDatabaseSync from '~icons/mdi/database-sync';
import IconDotsHorizontal from '~icons/mdi/dots-horizontal';
import IconHelpCircleOutline from '~icons/mdi/help-circle-outline';
import IconMinus from '~icons/mdi/minus';
import IconReload from '~icons/mdi/reload';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconWrench from '~icons/mdi/wrench';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import Const, { AB_MODE, CELL_TYPE } from '@/classes/const';
import Convert from '@/classes/convert';
import Item from '@/classes/item/item';
import type ItemPreset from '@/classes/item/itemPreset';
import { captureElement } from '@/lib/captureElement';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import ItemPresetDialog from '@/components/item/ItemPresetDialog.vue';
import { UiButton, UiCard, UiPopover, UiSelect, UiSwitch, UiTooltip } from '@/components/ui';
import AirbaseBulkUpdateDialog from './AirbaseBulkUpdateDialog.vue';
import AirbaseClipboardDialog from './AirbaseClipboardDialog.vue';
import AirbaseDetailDialog from './AirbaseDetailDialog.vue';
import AirbaseTargetDialog from './AirbaseTargetDialog.vue';
import AirbaseUnitCard from './AirbaseUnitCard.vue';
import AirStatusResultBar from './AirStatusResultBar.vue';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
  'open-sync': [];
}>();

const { t, locale } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const captureRef = ref<HTMLElement | null>(null);
const capturing = ref(false);
const mobileTab = ref(0);
const mobileMenuOpen = ref(false);

const pickerOpen = ref(false);
const pickerBaseIndex = ref(0);
const pickerSlotIndex = ref(0);
const pickerBatchMax = ref(0);

const targetDialogOpen = ref(false);
const bulkDialogOpen = ref(false);
const presetDialogOpen = ref(false);
const presetBaseIndex = ref(0);
const clipboardDialogOpen = ref(false);
const clipboardBaseIndex = ref(0);
const detailDialogOpen = ref(false);
const detailBaseIndex = ref(0);

const airbaseInfo = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.airbaseInfo;
});

const battleInfo = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo;
});

const isDefenseMode = computed(() => airbaseInfo.value.isDefense);
const isNormalAirRaidMode = computed(() => (
  isDefenseMode.value && battleInfo.value.airRaidFleet.cellType !== CELL_TYPE.SUPER_HIGH_AIR_RAID
));
const lastBattleIndex = computed(() => Math.max(0, battleInfo.value.battleCount - 1));
const existsBattleAirbase = computed(() => airbaseInfo.value.airbases.some((v) => v.mode === AB_MODE.BATTLE));

const airRaidAreas = computed(() => masterStore.maps.filter((m) => m.has_air_raid).map((m) => m.area));
const needAirRaid = computed(() => {
  const hasAirRaid = battleInfo.value.fleets.some((f) => airRaidAreas.value.includes(f.area));
  const hasDefense = airbaseInfo.value.airbases.some((ab) => ab.mode === AB_MODE.DEFENSE);
  const firstSlots = airbaseInfo.value.airbases
    .filter((ab) => ab.mode === AB_MODE.BATTLE)
    .map((ab) => ab.items.find((it) => it.data.id > 0));
  // 出撃札の基地がなければ被害を受ける対象もないため、every の空配列 true をそのまま使う
  const doneAirRaid = firstSlots.every((it) => it && it.fullSlot < it.data.airbaseMaxSlot);
  return hasAirRaid && !hasDefense && !doneAirRaid;
});

const rangeError = computed(() => {
  const errors: number[] = [];
  let hasVariableRadius = false;
  const { airbases } = airbaseInfo.value;
  for (let i = 0; i < airbases.length; i += 1) {
    const ab = airbases[i];
    if (ab.mode !== AB_MODE.BATTLE || !ab.items.some((v) => v.data.id > 0)) continue;
    const [cell1, cell2] = ab.battleTarget.map((v) => battleInfo.value.fleets[v]);
    const check = (cell: typeof cell1) => {
      if (!cell || !cell.radius.some((r) => ab.radius < r)) return false;
      if (cell.area === 64 && cell.nodeName === 'N' && ab.hasJet && ab.can64BaseRadiusRelax) return false;
      hasVariableRadius = hasVariableRadius || cell.radius.length > 1;
      return true;
    };
    if (check(cell1) || check(cell2)) errors.push(i + 1);
  }
  if (!errors.length) return '';
  if (locale.value !== 'ja') {
    const target = errors.map((n) => t('Airbase.第x基地航空隊', { number: n })).join(' & ');
    return hasVariableRadius
      ? t('Airbase.{target}基地航空隊の半径が不足している可能性があります。', { target })
      : t('Airbase.{target}基地航空隊の半径が不足しています。', { target });
  }
  const label = `第${errors.join(', 第')}`;
  return hasVariableRadius
    ? `${label}基地航空隊の半径が不足している可能性があります。`
    : `${label}基地航空隊の半径が不足しています。`;
});

const unmatchedModes = computed(() => (
  airbaseInfo.value.airbases.map((ab) => (isDefenseMode.value ? ab.mode !== AB_MODE.DEFENSE : ab.mode !== AB_MODE.BATTLE))
));

const difficultyOptions = computed(() => (
  Const.DIFFICULTY_LEVELS.map((d) => ({
    value: String(d.value),
    label: locale.value !== 'ja' ? t(`Difficulty.${d.text}`) : d.text,
  }))
));

const draggableAirbases = computed<Airbase[]>({
  get: () => airbaseInfo.value.airbases,
  set: (nextList) => {
    void airCalcStore.updateAirbase(new AirbaseInfo({ info: airbaseInfo.value, airbases: nextList.slice() }));
  },
});

const pickerParent = computed(() => airbaseInfo.value.airbases[pickerBaseIndex.value] ?? null);
const presetTarget = computed(() => airbaseInfo.value.airbases[presetBaseIndex.value] ?? null);
const clipboardTarget = computed(() => airbaseInfo.value.airbases[clipboardBaseIndex.value] ?? null);
const detailTarget = computed(() => airbaseInfo.value.airbases[detailBaseIndex.value] ?? null);

// 常に最新ストア状態から新しいインスタンスを構築する（D&D の 2 連続更新での上書き防止）
function mutateAirbase(baseIdx: number, updater: (ab: Airbase) => Airbase): void {
  const current = airCalcStore.calcManager.airbaseInfo;
  const target = current.airbases[baseIdx];
  if (!target) return;
  const nextAirbases = current.airbases.slice();
  nextAirbases[baseIdx] = updater(new Airbase({ airbase: target, items: target.items.slice() }));
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, airbases: nextAirbases }));
}

function setDefenseMode(isDefense: boolean): void {
  const current = airCalcStore.calcManager.airbaseInfo;
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, isDefense }));
}

function setDifficulty(val: string): void {
  const num = Number(val) as 0 | 1 | 2 | 3 | 4;
  const current = airCalcStore.calcManager.airbaseInfo;
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, difficultyLevel: num }));
}

function setMode(baseIdx: number, mode: number): void {
  mutateAirbase(baseIdx, (ab) => new Airbase({ airbase: ab, items: ab.items.slice(), mode }));
}

function updateSlotItem(baseIdx: number, slotIdx: number, nextItem: Item): void {
  mutateAirbase(baseIdx, (ab) => {
    const nextItems = ab.items.slice();
    nextItems[slotIdx] = nextItem;
    return new Airbase({ airbase: ab, items: nextItems });
  });
}

function removeSlotItem(baseIdx: number, slotIdx: number): void {
  updateSlotItem(baseIdx, slotIdx, new Item());
}

function resetUnit(baseIdx: number): void {
  mutateAirbase(baseIdx, () => new Airbase());
}

function resetAll(): void {
  void airCalcStore.updateAirbase(new AirbaseInfo());
}

function supplyAll(): void {
  const current = airCalcStore.calcManager.airbaseInfo;
  const nextAirbases = current.airbases.map((ab) => (
    new Airbase({ airbase: ab, items: ab.items.slice() }).bulkUpdateAllItem({ slot: 99 })
  ));
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: current, airbases: nextAirbases }));
}

function doAirRaid(): void {
  const current = airCalcStore.calcManager.airbaseInfo;
  const clonedAirbases = current.airbases.map((ab) => new Airbase({ airbase: ab, items: ab.items.slice() }));
  const clonedInfo = new AirbaseInfo({ info: current, airbases: clonedAirbases });
  clonedInfo.shootDownByAirRaid();
  void airCalcStore.updateAirbase(new AirbaseInfo({ info: clonedInfo, airbases: clonedInfo.airbases.slice() }));
}

function openSlotPicker(baseIdx: number, slotIdx: number): void {
  pickerBaseIndex.value = baseIdx;
  pickerSlotIndex.value = slotIdx;
  pickerBatchMax.value = 0;
  pickerOpen.value = true;
}

function openBatchPicker(baseIdx: number): void {
  pickerBaseIndex.value = baseIdx;
  pickerSlotIndex.value = 0;
  pickerBatchMax.value = 4;
  pickerOpen.value = true;
}

function handleEquipItem(item: Item): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  mutateAirbase(pickerBaseIndex.value, (ab) => (
    ab.putItem(item, pickerSlotIndex.value, initialLevels, isDefenseMode.value, lastBattleIndex.value)
  ));
}

function handleBatchEquip(items: Item[]): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  mutateAirbase(pickerBaseIndex.value, (ab) => {
    let next = ab;
    for (let slot = 0; slot < next.items.length; slot += 1) {
      const picked = items[slot];
      next = next.putItem(
        picked && picked.data.id ? picked : new Item(),
        slot,
        initialLevels,
        isDefenseMode.value,
        lastBattleIndex.value,
      );
    }
    return next;
  });
}

function handleExpandPreset(preset: ItemPreset): void {
  const initialLevels = settingStore.setting.planeInitialLevels;
  const items = preset.items.map((slot) => {
    const master = masterStore.items.find((v) => v.id === slot.id);
    return master ? new Item({ master, remodel: slot.remodel }) : new Item();
  });
  mutateAirbase(presetBaseIndex.value, (ab) => (
    ab.expandPreset(items, initialLevels, isDefenseMode.value, lastBattleIndex.value)
  ));
}

function handleRestoreClipboard(source: Airbase): void {
  const items = source.items.map((it) => new Item({ item: it }));
  mutateAirbase(clipboardBaseIndex.value, (ab) => {
    if (ab.mode === AB_MODE.WAIT) {
      return new Airbase({
        airbase: ab,
        items,
        mode: isDefenseMode.value ? AB_MODE.DEFENSE : AB_MODE.BATTLE,
        battleTarget: [lastBattleIndex.value, lastBattleIndex.value],
      });
    }
    return new Airbase({ airbase: ab, items });
  });
}

function handleDetailUpdateItems(items: Item[]): void {
  mutateAirbase(detailBaseIndex.value, (ab) => new Airbase({ airbase: ab, items }));
}

function handleTargetUpdate(next: AirbaseInfo): void {
  void airCalcStore.updateAirbase(next);
}

function handleBulkUpdate(next: AirbaseInfo): void {
  void airCalcStore.updateAirbase(next);
}

async function captureAirbase(): Promise<void> {
  if (!captureRef.value) return;
  capturing.value = true;
  await nextTick();
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  try {
    const canvas = await captureElement(captureRef.value);
    const imageType = settingStore.setting.imageType === 'png' ? 'png' : 'jpg';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(imageType === 'png' ? 'image/png' : 'image/jpeg');
    link.download = `airbase_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${imageType}`;
    link.click();
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.エラーが発生しました。'), 'error');
  } finally {
    capturing.value = false;
  }
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconAirplaneTakeoff class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Airbase.基地航空隊') }}</h3>
      </div>
    </template>

    <template #actions>
      <!-- Desktop action buttons -->
      <div class="hidden items-center gap-0.5 sm:flex">
        <UiTooltip :text="t('Fleet.現在の登録情報に置き換え')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('open-sync')">
            <IconDatabaseSync class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.一括設定')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="bulkDialogOpen = true">
            <IconWrench class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Airbase.搭載数を最大に戻す')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="supplyAll">
            <IconReload class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="`${t('Airbase.基地空襲被害を発生させる')}（${t('Airbase.第1スロットから順に搭載数を4機減らします。')}）`" side="bottom">
          <UiButton variant="ghost" size="icon" @click="doAirRaid">
            <IconBomb class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Airbase.全基地航空隊リセット')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="resetAll">
            <IconTrashCanOutline class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.スクリーンショットを保存')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="captureAirbase">
            <IconCamera class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
        <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
          <UiButton variant="ghost" size="icon" @click="emit('minimize')">
            <IconMinus class="h-4 w-4" />
          </UiButton>
        </UiTooltip>
      </div>

      <!-- Mobile compact actions -->
      <div class="flex items-center gap-0.5 sm:hidden">
        <UiButton variant="ghost" size="icon" @click="supplyAll"><IconReload class="h-4 w-4" /></UiButton>
        <UiButton variant="ghost" size="icon" @click="doAirRaid"><IconBomb class="h-4 w-4" /></UiButton>
        <UiPopover v-model:open="mobileMenuOpen" align="end" side="bottom" class="w-48 p-1">
          <template #trigger>
            <UiButton variant="ghost" size="icon"><IconDotsHorizontal class="h-4 w-4" /></UiButton>
          </template>
          <div class="flex flex-col text-xs">
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-subtle" @click="mobileMenuOpen = false; emit('open-sync')">
              <IconDatabaseSync class="h-4 w-4" /><span>{{ t('Fleet.現在の登録情報に置き換え') }}</span>
            </button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-subtle" @click="mobileMenuOpen = false; bulkDialogOpen = true">
              <IconWrench class="h-4 w-4" /><span>{{ t('Common.一括設定') }}</span>
            </button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-subtle" @click="mobileMenuOpen = false; resetAll()">
              <IconTrashCanOutline class="h-4 w-4" /><span>{{ t('Airbase.全基地航空隊リセット') }}</span>
            </button>
            <button type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-subtle" @click="mobileMenuOpen = false; captureAirbase()">
              <IconCamera class="h-4 w-4" /><span>{{ t('Common.スクリーンショットを保存') }}</span>
            </button>
            <button v-if="props.showMinimize" type="button" class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-subtle" @click="mobileMenuOpen = false; emit('minimize')">
              <IconMinus class="h-4 w-4" /><span>{{ t('Common.最小化') }}</span>
            </button>
          </div>
        </UiPopover>
      </div>
    </template>

    <!-- Controls & warnings -->
    <div class="mb-2 flex flex-col gap-1.5">
      <div class="flex flex-wrap items-center gap-2.5">
        <UiSwitch
          :model-value="isDefenseMode"
          :label="t('Airbase.防空計算モード')"
          @update:model-value="setDefenseMode"
        />

        <UiButton
          v-if="!isDefenseMode && battleInfo.battleCount > 1 && existsBattleAirbase"
          variant="secondary"
          size="sm"
          class="border-status-success/60 text-status-success"
          @click="targetDialogOpen = true"
        >
          {{ t('Airbase.基地派遣先設定') }}
        </UiButton>

        <div
          v-if="rangeError"
          class="flex flex-1 items-center gap-1.5 rounded-md border border-status-warning/60 bg-status-warning-soft px-2.5 py-1 text-[11px] text-status-warning"
        >
          <IconAlert class="h-4 w-4 shrink-0" />
          <span>{{ rangeError }}</span>
        </div>
      </div>

      <div
        v-if="!isDefenseMode && needAirRaid"
        class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-status-danger/60 bg-status-danger-soft px-2.5 py-1.5 text-[11px] text-status-danger"
      >
        <span>{{ t('Airbase.基地空襲が発生します。基地空襲による被害を考慮してください。') }}</span>
        <UiButton variant="danger" size="sm" @click="doAirRaid">
          <IconBomb class="h-3.5 w-3.5" />
          <span>{{ t('Airbase.基地空襲被害を発生させる') }}</span>
        </UiButton>
      </div>

      <!-- Defense mode stats -->
      <div v-if="isDefenseMode" class="flex flex-wrap items-center gap-3 rounded-md bg-subtle/60 px-2.5 py-1.5 text-xs tabular-nums">
        <template v-if="isNormalAirRaidMode">
          <span class="text-text-secondary">{{ t('Airbase.防空時制空値') }} <strong class="text-text-primary">{{ airbaseInfo.defenseAirPower }}</strong></span>
          <span class="text-text-secondary">{{ t('Airbase.対重爆制空値') }} <strong class="text-text-primary">{{ airbaseInfo.highDefenseAirPower }}</strong></span>
          <span class="text-text-secondary">{{ t('Airbase.対重爆補正') }} <strong class="text-text-primary">×{{ airbaseInfo.highDefenseCoefficient }}</strong></span>
          <div class="ml-auto w-28">
            <UiSelect
              :model-value="String(airbaseInfo.difficultyLevel)"
              :options="difficultyOptions"
              @update:model-value="setDifficulty"
            />
          </div>
        </template>
        <template v-else>
          <span class="text-text-secondary">{{ t('Airbase.防空時制空値') }} <strong class="text-text-primary">{{ airbaseInfo.defenseAirPower }}</strong></span>
          <span class="inline-flex items-center gap-1 text-text-secondary">
            {{ t('Airbase.対超重爆補正') }}
            <strong class="text-text-primary">×{{ Math.floor(100 * airbaseInfo.superHighAirRaidCoefficient) / 100 }}</strong>
            <UiTooltip side="bottom" class="max-w-[calc(100vw-16px)] p-2">
              <IconHelpCircleOutline class="h-3.5 w-3.5 text-text-muted" />
              <template #content>
                <div class="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-[11px] tabular-nums">
                  <span>{{ t('Airbase.補正A') }}</span><span class="text-right">{{ airbaseInfo.superHighAirRaidCorrA }}</span>
                  <span>{{ t('Airbase.補正B') }}</span><span class="text-right">{{ airbaseInfo.superHighAirRaidCorrB }}</span>
                  <span>{{ t('Airbase.補正C') }}</span><span class="text-right">{{ airbaseInfo.superHighAirRaidCorrC }}</span>
                  <span>{{ t('Airbase.補正D1') }}</span><span class="text-right">{{ airbaseInfo.superHighAirRaidRocketCoefficientA }}</span>
                  <span>{{ t('Airbase.補正D2') }}</span><span class="text-right">{{ airbaseInfo.superHighAirRaidRocketCoefficientB }}</span>
                </div>
              </template>
            </UiTooltip>
          </span>
          <span class="text-text-secondary">{{ t('Airbase.対超重爆制空値') }} <strong class="text-text-primary">{{ airbaseInfo.fullSuperHighDefenseAirPower }}</strong></span>
        </template>
      </div>
    </div>

    <!-- Mobile tabs -->
    <div v-if="!capturing" class="mb-2 grid grid-cols-3 gap-1 rounded-md border border-border-subtle bg-subtle p-0.5 md:hidden">
      <button
        v-for="idx in 3"
        :key="idx"
        type="button"
        class="h-7 cursor-pointer rounded text-[11px] font-medium transition-colors"
        :class="mobileTab === idx - 1 ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary'"
        @click="mobileTab = idx - 1"
      >
        {{ t('Airbase.第x航空隊', { number: idx }) }}
      </button>
    </div>

    <!-- Capture target -->
    <!-- 画面幅に関係なく 3 部隊が横に並ぶ幅で撮影する -->
    <div ref="captureRef" :class="capturing ? 'w-[75rem] bg-surface p-2.5' : ''">
      <!-- Mobile active unit -->
      <div v-if="!capturing" class="md:hidden">
        <AirbaseUnitCard
          v-if="airbaseInfo.airbases[mobileTab]"
          :airbase="airbaseInfo.airbases[mobileTab]"
          :index="mobileTab"
          :is-defense-mode="isDefenseMode"
          :enemy-fleets="battleInfo.fleets"
          :unmatched="unmatchedModes[mobileTab]"
          @change-mode="(m) => setMode(mobileTab, m)"
          @update-item="(sIdx, it) => updateSlotItem(mobileTab, sIdx, it)"
          @remove-item="(sIdx) => removeSlotItem(mobileTab, sIdx)"
          @select-slot="(sIdx) => openSlotPicker(mobileTab, sIdx)"
          @open-batch="openBatchPicker(mobileTab)"
          @open-target="targetDialogOpen = true"
          @open-detail="detailBaseIndex = mobileTab; detailDialogOpen = true"
          @open-clipboard="clipboardBaseIndex = mobileTab; clipboardDialogOpen = true"
          @open-preset="presetBaseIndex = mobileTab; presetDialogOpen = true"
          @reset="resetUnit(mobileTab)"
        />
      </div>

      <!-- Desktop 3-column draggable grid -->
      <VueDraggable
        v-model="draggableAirbases"
        handle=".airbase-drag-handle"
        :animation="150"
        :class="capturing ? 'grid grid-cols-3 gap-2' : 'hidden gap-2 md:grid md:grid-cols-2 xl:grid-cols-3'"
      >
        <AirbaseUnitCard
          v-for="(ab, idx) in draggableAirbases"
          :key="idx"
          :airbase="ab"
          :index="idx"
          :is-defense-mode="isDefenseMode"
          :enemy-fleets="battleInfo.fleets"
          :unmatched="unmatchedModes[idx]"
          @change-mode="(m) => setMode(idx, m)"
          @update-item="(sIdx, it) => updateSlotItem(idx, sIdx, it)"
          @remove-item="(sIdx) => removeSlotItem(idx, sIdx)"
          @select-slot="(sIdx) => openSlotPicker(idx, sIdx)"
          @open-batch="openBatchPicker(idx)"
          @open-target="targetDialogOpen = true"
          @open-detail="detailBaseIndex = idx; detailDialogOpen = true"
          @open-clipboard="clipboardBaseIndex = idx; clipboardDialogOpen = true"
          @open-preset="presetBaseIndex = idx; presetDialogOpen = true"
          @reset="resetUnit(idx)"
        />
      </VueDraggable>

      <!-- Defense results -->
      <div v-if="isNormalAirRaidMode" class="mt-2.5">
        <AirStatusResultBar :result="airbaseInfo.airbases[0].resultWave1" />
      </div>
      <div v-else-if="isDefenseMode" class="mt-2.5 flex flex-col gap-2">
        <div
          v-for="(res, idx) in airbaseInfo.superHighAirRaidResults"
          :key="idx"
          class="flex items-center gap-2"
        >
          <span class="w-12 shrink-0 text-[10px] text-text-muted">{{ t('Airbase.第x波', { number: idx + 1 }) }}</span>
          <div class="min-w-0 flex-1">
            <AirStatusResultBar :result="res" />
          </div>
        </div>
      </div>
    </div>

    <!-- Dialogs -->
    <ItemPickerDialog
      v-model:open="pickerOpen"
      :parent="pickerParent"
      :slot-index="pickerSlotIndex"
      :batch-max="pickerBatchMax"
      @equip="handleEquipItem"
      @batch-equip="handleBatchEquip"
    />

    <AirbaseTargetDialog
      v-model:open="targetDialogOpen"
      :airbase-info="airbaseInfo"
      :battle-info="battleInfo"
      @update="handleTargetUpdate"
    />

    <AirbaseBulkUpdateDialog
      v-model:open="bulkDialogOpen"
      :airbase-info="airbaseInfo"
      @update="handleBulkUpdate"
    />

    <AirbaseClipboardDialog
      v-model:open="clipboardDialogOpen"
      :target-airbase="clipboardTarget"
      :all-airbases="airbaseInfo.airbases"
      @restore="handleRestoreClipboard"
    />

    <AirbaseDetailDialog
      v-model:open="detailDialogOpen"
      :airbase="detailTarget"
      :index="detailBaseIndex"
      :enemy-fleets="battleInfo.fleets"
      @update-items="handleDetailUpdateItems"
    />

    <ItemPresetDialog
      v-model:open="presetDialogOpen"
      :target="presetTarget"
      @expand="(preset) => handleExpandPreset(preset)"
    />
  </UiCard>
</template>
