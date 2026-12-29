<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconArrowRight from '~icons/mdi/arrow-right';
import IconCheck from '~icons/mdi/check';
import IconInformationOutline from '~icons/mdi/information-outline';
import IconLoading from '~icons/mdi/loading';
import IconSync from '~icons/mdi/sync';
import type Item from '@/classes/item/item';
import type { FleetDetailTarget } from '@/composables/fleetFirepowerLogic';
import { useFleetDetailSession } from '@/composables/useFleetDetailSession';
import { useAirCalcStore } from '@/stores/airCalc';
import ContactRatePanel from '@/components/airbase/ContactRatePanel.vue';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import AircraftNightAttackPanel from '@/components/result/AircraftNightAttackPanel.vue';
import AirstrikeFleetPanel from '@/components/result/AirstrikeFleetPanel.vue';
import AirstrikeSupportPanel from '@/components/result/AirstrikeSupportPanel.vue';
import AntiAirCalculatorPanel from '@/components/result/AntiAirCalculatorPanel.vue';
import AntiSubmarineSupportPanel from '@/components/result/AntiSubmarineSupportPanel.vue';
import {
  UiBadge,
  UiButton,
  UiDialog,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';
import FleetStatusPanel from './FleetStatusPanel.vue';

interface Props {
  open: boolean;
  target: FleetDetailTarget | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const session = useFleetDetailSession();

const activeTab = ref('status');
const sharedDefenseIndex = ref(0);
const confirmCloseOpen = ref(false);
const pickerOpen = ref(false);
const pickerShipIndex = ref(0);
const pickerSlotIndex = ref(0);

const battleFleetCount = computed(() => {
  void airCalcStore.calcRevision;
  return airCalcStore.calcManager.battleInfo.fleets.length;
});

const isFirepowerTab = computed(() => (
  activeTab.value === 'night'
  || activeTab.value === 'airstrike'
  || activeTab.value === 'support'
  || activeTab.value === 'asw'
));

const pickerParent = computed(() => (
  pickerOpen.value ? (session.displayFleet.value?.ships[pickerShipIndex.value] ?? null) : null
));
const pickerUsedItems = computed<Item[]>(() => (
  pickerOpen.value ? session.collectUsedItems() : []
));

const airStateBadgeVariant = computed(() => {
  const change = session.airStateChange.value;
  if (!change || !change.stateChanged) return 'neutral' as const;
  return change.worsened ? ('warning' as const) : ('info' as const);
});

const formattedAirPowerDiff = computed(() => {
  const diff = session.airStateChange.value?.airPowerDiff ?? 0;
  if (diff === 0) return '';
  return diff > 0 ? `+${diff}` : String(diff);
});

const showStatusBar = computed(() => (
  Boolean(session.currentAirState.value) || session.isCalculating.value || session.isDirty.value
));

watch(
  () => [props.open, props.target] as const,
  ([open, target]) => {
    if (open && target) {
      pickerOpen.value = false;
      confirmCloseOpen.value = false;
      activeTab.value = 'status';
      sharedDefenseIndex.value = Math.max(0, battleFleetCount.value - 1);
      session.open(target);
    } else if (!open) {
      pickerOpen.value = false;
      confirmCloseOpen.value = false;
      session.close();
    }
  },
  { immediate: true },
);

watch(battleFleetCount, (len) => {
  if (sharedDefenseIndex.value >= len) {
    sharedDefenseIndex.value = Math.max(0, len - 1);
  }
});

function handleRootOpenChange(val: boolean): void {
  if (val) {
    emit('update:open', true);
    return;
  }
  if (pickerOpen.value || confirmCloseOpen.value) return;
  if (session.isDirty.value) {
    confirmCloseOpen.value = true;
    return;
  }
  emit('update:open', false);
}

function handleOpenPicker(shipIndex: number, slotIndex: number): void {
  pickerShipIndex.value = shipIndex;
  pickerSlotIndex.value = slotIndex;
  pickerOpen.value = true;
}

function handleEquip(item: Item): void {
  session.equipShipItem(pickerShipIndex.value, pickerSlotIndex.value, item);
}

function handleDiscardAndClose(): void {
  confirmCloseOpen.value = false;
  emit('update:open', false);
}

function handleCommitAndClose(): void {
  session.commitToStore();
  confirmCloseOpen.value = false;
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦隊詳細')"
    class="flex h-[88vh] w-[min(96vw,74rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-2.5"
    @update:open="handleRootOpenChange"
  >
    <UiTabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col">
      <UiTabsList class="mb-2 flex shrink-0 flex-wrap gap-0.5 overflow-x-auto">
        <UiTabsTrigger value="status">{{ t('Fleet.艦隊ステータス') }}</UiTabsTrigger>
        <UiTabsTrigger value="stage2">{{ t('Fleet.対空砲火') }}</UiTabsTrigger>
        <UiTabsTrigger value="contact">{{ t('Fleet.触接') }}</UiTabsTrigger>
        <UiTabsTrigger value="night">{{ t('Fleet.夜間航空攻撃') }}</UiTabsTrigger>
        <UiTabsTrigger value="airstrike">{{ t('Fleet.航空戦火力') }}</UiTabsTrigger>
        <UiTabsTrigger value="support">{{ t('Fleet.航空支援火力') }}</UiTabsTrigger>
        <UiTabsTrigger value="asw">{{ t('Fleet.対潜支援火力') }}</UiTabsTrigger>
      </UiTabsList>

      <!-- Final battle air state & dirty actions bar -->
      <div
        v-if="showStatusBar"
        class="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px] tabular-nums"
        :class="session.airStateChange.value?.worsened
          ? 'border-status-warning/60 bg-status-warning-soft/35'
          : (session.airStateChange.value?.improved
            ? 'border-status-info/60 bg-status-info-soft/35'
            : 'border-border-subtle bg-elevated/40')"
      >
        <div class="flex flex-wrap items-center gap-2">
          <template v-if="session.currentAirState.value">
            <span class="text-text-secondary">
              {{ session.currentAirState.value.isSupport ? t('Result.最終戦闘支援制空') : t('Result.最終戦闘制空') }}
              <template v-if="session.finalBattleLabel.value">({{ session.finalBattleLabel.value }})</template>
            </span>

            <template v-if="session.airStateChange.value?.stateChanged">
              <IconAlertOutline
                v-if="session.airStateChange.value.worsened"
                class="h-3.5 w-3.5 shrink-0 text-status-warning"
              />
              <IconInformationOutline
                v-else
                class="h-3.5 w-3.5 shrink-0 text-status-info"
              />
              <UiBadge :variant="airStateBadgeVariant" size="xs" class="gap-1 font-semibold">
                <span>{{ t(`Common.${session.airStateChange.value.before.stateText}`) }}</span>
                <IconArrowRight class="h-3 w-3" />
                <span>{{ t(`Common.${session.airStateChange.value.after.stateText}`) }}</span>
              </UiBadge>
              <span class="text-text-secondary">
                {{ session.airStateChange.value.before.rate }}% → {{ session.airStateChange.value.after.rate }}%
              </span>
            </template>
            <template v-else>
              <UiBadge variant="neutral" size="xs" class="font-semibold">
                {{ t(`Common.${session.currentAirState.value.stateText}`) }}
                ({{ session.currentAirState.value.rate }}%)
              </UiBadge>
            </template>

            <span v-if="session.currentAirState.value.airPower > 0" class="text-text-muted">
              {{ t('Common.制空') }} {{ session.currentAirState.value.airPower }}
              <template v-if="formattedAirPowerDiff">
                ({{ formattedAirPowerDiff }})
              </template>
            </span>
          </template>

          <span v-if="session.isCalculating.value" class="inline-flex items-center gap-1 text-text-muted">
            <IconLoading class="h-3.5 w-3.5 animate-spin" />
            <span>{{ t('UI.計算中') }}</span>
          </span>
        </div>

        <div v-if="session.isDirty.value" class="flex items-center gap-1.5">
          <UiBadge variant="warning" size="xs">{{ t('Result.装備変更中') }}</UiBadge>
          <UiButton
            variant="ghost"
            size="sm"
            class="h-6 gap-1 px-2 text-[11px]"
            @click="session.resetAll()"
          >
            <IconSync class="h-3 w-3" />
            <span>{{ t('Common.リセット') }}</span>
          </UiButton>
          <UiButton
            variant="primary"
            size="sm"
            class="h-6 gap-1 px-2.5 text-[11px]"
            @click="session.commitToStore()"
          >
            <IconCheck class="h-3 w-3" />
            <span>{{ t('Result.艦隊へ反映') }}</span>
          </UiButton>
        </div>
      </div>

      <div
        v-if="session.displayFleet.value"
        class="min-h-0 flex-1 overflow-y-auto pr-0.5"
        :class="isFirepowerTab ? 'lg:overflow-hidden lg:pr-0' : ''"
      >
        <UiTabsContent value="status">
          <FleetStatusPanel :fleet="session.displayFleet.value" />
        </UiTabsContent>
        <UiTabsContent value="stage2">
          <AntiAirCalculatorPanel :fleet="session.displayFleet.value" />
        </UiTabsContent>
        <UiTabsContent value="contact">
          <ContactRatePanel
            :rates="session.displayFleet.value.getContactRates()"
            :union-rates="session.displayFleet.value.getContactRates(true)"
          />
        </UiTabsContent>
        <UiTabsContent value="night" class="lg:h-full">
          <AircraftNightAttackPanel
            v-model:defense-index="sharedDefenseIndex"
            :fleet="session.displayFleet.value"
            :dirty-ship-indices="session.dirtyShipIndices.value"
            @open-picker="handleOpenPicker"
            @update-item="(si, sl, it) => session.updateShipItem(si, sl, it)"
            @remove-item="(si, sl) => session.removeShipItem(si, sl)"
            @reset-ship="(si) => session.resetShip(si)"
          />
        </UiTabsContent>
        <UiTabsContent value="airstrike" class="lg:h-full">
          <AirstrikeFleetPanel
            v-model:defense-index="sharedDefenseIndex"
            :fleet="session.displayFleet.value"
            :dirty-ship-indices="session.dirtyShipIndices.value"
            @open-picker="handleOpenPicker"
            @remove-item="(si, sl) => session.removeShipItem(si, sl)"
            @reset-ship="(si) => session.resetShip(si)"
          />
        </UiTabsContent>
        <UiTabsContent value="support" class="lg:h-full">
          <AirstrikeSupportPanel
            v-model:defense-index="sharedDefenseIndex"
            :fleet="session.displayFleet.value"
            :dirty-ship-indices="session.dirtyShipIndices.value"
            @open-asw-tab="activeTab = 'asw'"
            @open-picker="handleOpenPicker"
            @remove-item="(si, sl) => session.removeShipItem(si, sl)"
            @reset-ship="(si) => session.resetShip(si)"
          />
        </UiTabsContent>
        <UiTabsContent value="asw" class="lg:h-full">
          <AntiSubmarineSupportPanel
            :fleet="session.displayFleet.value"
            :dirty-ship-indices="session.dirtyShipIndices.value"
            @open-picker="handleOpenPicker"
            @remove-item="(si, sl) => session.removeShipItem(si, sl)"
            @reset-ship="(si) => session.resetShip(si)"
          />
        </UiTabsContent>
      </div>
    </UiTabs>

    <ItemPickerDialog
      v-model:open="pickerOpen"
      :parent="pickerParent"
      :slot-index="pickerSlotIndex"
      :used-items="pickerUsedItems"
      @equip="handleEquip"
    />

    <UiDialog
      v-model:open="confirmCloseOpen"
      :title="t('Result.装備変更の反映確認')"
      class="w-[min(92vw,26rem)]"
    >
      <div class="flex flex-col gap-2 text-xs text-text-primary">
        <p>{{ t('Result.火力計算画面で装備が変更されています。艦隊へ反映しますか？') }}</p>
        <p
          v-if="session.airStateChange.value?.stateChanged"
          class="flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-[11px]"
          :class="session.airStateChange.value.worsened
            ? 'border-status-warning/60 bg-status-warning-soft/40 text-status-warning'
            : 'border-status-info/60 bg-status-info-soft/40 text-status-info'"
        >
          <IconAlertOutline v-if="session.airStateChange.value.worsened" class="h-3.5 w-3.5 shrink-0" />
          <IconInformationOutline v-else class="h-3.5 w-3.5 shrink-0" />
          <span>
            {{ t(
              session.airStateChange.value.after.isSupport
                ? 'Result.最終戦闘の航空支援制空が変化しました'
                : 'Result.最終戦闘の制空状態が変化しました',
              {
                before: t(`Common.${session.airStateChange.value.before.stateText}`),
                after: t(`Common.${session.airStateChange.value.after.stateText}`),
              },
            ) }}
          </span>
        </p>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="confirmCloseOpen = false">
          {{ t('Common.キャンセル') }}
        </UiButton>
        <UiButton variant="secondary" size="sm" @click="handleDiscardAndClose">
          {{ t('Result.変更を破棄') }}
        </UiButton>
        <UiButton variant="primary" size="sm" @click="handleCommitAndClose">
          {{ t('Result.変更を反映') }}
        </UiButton>
      </template>
    </UiDialog>
  </UiDialog>
</template>
