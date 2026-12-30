<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconInformationOutline from '~icons/mdi/information-outline';
import Const from '@/classes/const';
import type Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import type { HabitatCellResult } from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import EnemyTooltip from '@/components/enemy/EnemyTooltip.vue';
import { UiButton, UiDialog, UiTooltip } from '@/components/ui';

interface Props {
  open: boolean;
  cell: HabitatCellResult | null;
  fleet: EnemyFleet | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'open-detail': [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const mapImageFailed = ref(false);

watch(
  () => props.cell?.data.area,
  () => {
    mapImageFailed.value = false;
  },
);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getEnemyName(name: string): string {
  return formatEnemyDisplayName(name, needTrans.value, t);
}

function getLevelText(level: number): string {
  const label = ['', '丁', '丙', '乙', '甲'][level];
  return label ? t(`Difficulty.${label}`) : '';
}

function getCellName(type: number): string {
  const found = Const.CELL_TYPES.find((v) => v.value === type);
  return found ? t(`Common.${found.text}`) : '';
}

function enemyAirPowerText(enemy: Enemy): string {
  if (!enemy.fullAirPower) return '';
  return `${t('Common.制空')} ${enemy.fullAirPower}`;
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="props.cell ? `(${props.cell.area}) ${props.cell.name}` : t('Extra.艦隊詳細')"
    class="w-[min(96vw,40rem)] max-w-none"
    body-class="max-h-[78vh] overflow-y-auto px-4 py-3"
    @update:open="(val) => emit('update:open', val)"
  >
    <div v-if="props.cell && props.fleet" class="flex flex-col gap-3">
      <div v-if="!mapImageFailed" class="overflow-hidden rounded-lg border border-border-subtle bg-subtle/40">
        <img
          :src="assetUrl(`img/maps/${props.cell.data.area}.webp`)"
          :alt="props.cell.name"
          class="mx-auto block h-auto w-full max-w-[467px] object-contain"
          @error="mapImageFailed = true"
        />
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <div class="flex items-center gap-1">
          <span class="text-text-muted">{{ t('Enemies.セル') }}</span>
          <span class="font-medium text-text-primary">{{ props.cell.node }}</span>
        </div>
        <div class="flex items-center gap-1">
          <span class="text-text-muted">{{ t('Enemies.戦闘形式') }}</span>
          <span class="font-medium text-text-primary">{{ getCellName(props.cell.type) }}</span>
        </div>
        <div v-if="props.cell.level" class="flex items-center gap-1">
          <span class="text-text-muted">{{ t('Difficulty.難易度') }}</span>
          <span class="font-medium text-text-primary">{{ getLevelText(props.cell.level) }}</span>
        </div>
        <UiButton
          variant="outline"
          size="xs"
          class="ml-auto"
          @click="emit('open-detail')"
        >
          <IconInformationOutline class="h-3.5 w-3.5 text-accent" />
          <span>{{ t('Enemies.詳細') }}</span>
        </UiButton>
      </div>

      <div
        class="grid gap-2"
        :class="props.fleet.isUnion ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'"
      >
        <!-- Escort fleet (for union) -->
        <div v-if="props.fleet.isUnion" class="flex flex-col divide-y divide-border-subtle/70 rounded-lg border border-border-subtle">
          <div class="bg-subtle/50 px-2 py-1 text-[10.5px] font-semibold text-status-success">
            {{ t('Fleet.第x艦隊', { number: 2 }) }}
          </div>
          <UiTooltip
            v-for="(enemy, i) in props.fleet.escortEnemies"
            :key="`escort-${i}`"
            :delay-duration="Math.max(settingStore.setting.popUpCount, 10)"
            side="bottom"
            align="start"
            follow-cursor
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <div class="flex items-center gap-1.5 px-1.5 py-1 hover:bg-subtle/50">
              <img
                :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                :alt="getEnemyName(enemy.data.name)"
                class="h-[30px] w-[120px] shrink-0 object-contain"
              />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-x-1.5 text-[10px] tabular-nums">
                  <span class="font-semibold text-accent">id {{ enemy.data.id }}</span>
                  <span v-if="enemy.fullAirPower" class="text-text-secondary">{{ enemyAirPowerText(enemy) }}</span>
                  <span v-if="enemy.fullLBAirPower !== enemy.fullAirPower" class="text-text-secondary">
                    {{ t('Common.制空') }}: ({{ enemy.fullLBAirPower }})
                  </span>
                  <span v-if="enemy.data.isUnknown && enemy.fullLBAirPower" class="text-status-warning">?</span>
                </div>
                <div
                  class="truncate text-[11.5px] font-medium"
                  :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'"
                >
                  {{ getEnemyName(enemy.data.name) }}
                </div>
              </div>
            </div>
            <template #content>
              <EnemyTooltip :enemy="enemy" />
            </template>
          </UiTooltip>
        </div>

        <!-- Main fleet -->
        <div class="flex flex-col divide-y divide-border-subtle/70 rounded-lg border border-border-subtle">
          <div v-if="props.fleet.isUnion" class="bg-subtle/50 px-2 py-1 text-[10.5px] font-semibold text-accent">
            {{ t('Fleet.第x艦隊', { number: 1 }) }}
          </div>
          <UiTooltip
            v-for="(enemy, i) in props.fleet.mainEnemies"
            :key="`main-${i}`"
            :delay-duration="Math.max(settingStore.setting.popUpCount, 10)"
            side="bottom"
            align="start"
            follow-cursor
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <div class="flex items-center gap-2 px-1.5 py-1 hover:bg-subtle/50">
              <img
                :src="assetUrl(`img/ship/banner/${enemy.data.id}.png`)"
                :alt="getEnemyName(enemy.data.name)"
                class="h-[30px] w-[120px] shrink-0 object-contain"
              />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-x-2 text-[10px] tabular-nums">
                  <span class="font-semibold text-accent">id {{ enemy.data.id }}</span>
                  <span v-if="enemy.fullAirPower" class="text-text-secondary">{{ enemyAirPowerText(enemy) }}</span>
                  <span v-if="enemy.fullLBAirPower !== enemy.fullAirPower" class="text-text-secondary">
                    {{ t('Common.制空') }}: ({{ enemy.fullLBAirPower }})
                  </span>
                  <span v-if="enemy.data.isUnknown && enemy.fullLBAirPower" class="text-status-warning">?</span>
                  <span v-if="!props.fleet.isUnion" class="text-text-secondary">{{ t('Common.耐久') }} {{ enemy.data.hp }}</span>
                  <span v-if="!props.fleet.isUnion" class="text-text-secondary">{{ t('Common.装甲') }} {{ enemy.actualArmor }}</span>
                </div>
                <div
                  class="truncate text-[11.5px] font-medium"
                  :class="enemy.data.isUnknown ? 'text-status-warning' : 'text-text-primary'"
                >
                  {{ getEnemyName(enemy.data.name) }}
                </div>
              </div>

              <div v-if="!props.fleet.isUnion" class="hidden shrink-0 items-center gap-1 sm:flex">
                <div
                  v-for="(item, k) in enemy.items"
                  :key="k"
                  class="relative flex items-center"
                >
                  <img
                    v-if="item.data.iconTypeId"
                    :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                    alt=""
                    :class="enemy.items.length < 5 ? 'h-7 w-7' : 'h-6 w-6'"
                    class="object-contain"
                  />
                  <span
                    v-if="item.data.isPlane"
                    class="absolute -right-1 -bottom-0.5 rounded bg-surface/90 px-0.5 text-[10px] font-semibold leading-none text-text-secondary tabular-nums"
                  >
                    {{ item.fullSlot }}
                  </span>
                </div>
              </div>
            </div>
            <template #content>
              <EnemyTooltip :enemy="enemy" />
            </template>
          </UiTooltip>
        </div>
      </div>
    </div>
  </UiDialog>
</template>
