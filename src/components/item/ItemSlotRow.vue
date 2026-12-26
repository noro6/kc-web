<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCancel from '~icons/mdi/cancel';
import IconClose from '~icons/mdi/close';
import IconRecord from '~icons/mdi/record';
import IconStar from '~icons/mdi/star';
import IconTriangle from '~icons/mdi/triangle';
import IconWrench from '~icons/mdi/wrench';
import type Item from '@/classes/item/item';
import type { ItemBonusStatus } from '@/classes/item/ItemBonus';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiTooltip } from '@/components/ui';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  item: Item;
  index?: number;
  maxSlot?: number;
  initSlot?: number;
  isExpandSlot?: boolean;
  isReleased?: boolean;
  isAirbase?: boolean;
  /** 防空札の基地で防空制空値を表示する */
  isDefense?: boolean;
  isEnemy?: boolean;
  readonly?: boolean;
  dense?: boolean;
  disableTooltip?: boolean;
  bonusStatus?: ItemBonusStatus;
}

const props = withDefaults(defineProps<Props>(), {
  index: 0,
  maxSlot: 0,
  initSlot: 0,
  isExpandSlot: false,
  isReleased: true,
  isAirbase: false,
  isDefense: false,
  isEnemy: false,
  readonly: false,
  dense: false,
  disableTooltip: false,
  bonusStatus: undefined,
});

const emit = defineEmits<{
  select: [index: number];
  remove: [index: number];
  'update:item': [item: Item];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);
const isNoItem = computed(() => props.item.data.id === 0);

const itemName = computed(() => {
  if (needTrans.value && props.item.data.name) {
    return t(props.item.data.name);
  }
  if (props.isExpandSlot && !props.isReleased && isNoItem.value) {
    return t('Fleet.補強増設未開放');
  }
  return props.item.data.name || t('Fleet.未装備');
});

const displayAirPower = computed(() => {
  if (!props.item.data.isPlane || props.isExpandSlot) return 0;
  return props.isAirbase && props.isDefense ? props.item.fullDefenseAirPower : props.item.fullAirPower;
});

const deathIndicatorClass = computed(() => {
  if (!props.item.data.isPlane || !props.item.deathRate || !setting.value.showDeathRateIndicator) {
    return '';
  }
  if (props.item.deathRate < 10) return 'text-status-warning';
  if (props.item.deathRate < 20) return 'text-orange-500';
  return 'text-status-danger';
});

const isTriangleIcon = computed(() =>
  setting.value.isGraphicModeDeathRateIndicator && props.item.deathRate >= 10,
);

const remodelColorClass = computed(() => {
  if (!props.item.data.canRemodel) return 'text-status-danger/80';
  return props.item.remodel > 0 ? 'text-remodel' : 'text-text-muted/60';
});

const tooltipDisabled = computed(() =>
  props.disableTooltip || setting.value.disabledItemTooltip || isNoItem.value,
);

const slotClass = computed(() => [
  'kc-item-slot group/slot relative flex w-full items-center gap-1 px-1.5 text-left transition-colors',
  `type-${props.item.data.iconTypeId}`,
  props.dense ? 'min-h-[22px] text-[11px]' : 'density-row',
  isNoItem.value ? 'text-text-muted' : 'text-text-primary',
  props.readonly ? 'cursor-default' : 'cursor-pointer',
  props.item.noStock ? 'ring-1 ring-inset ring-status-danger/40' : '',
]);
</script>

<template>
  <UiTooltip
    :disabled="tooltipDisabled"
    :delay-duration="setting.popUpCount"
    side="right"
    class="max-w-none bg-overlay p-2.5"
  >
    <div
      :class="slotClass"
      @click="emit('select', props.index)"
    >
      <!-- Slot count / Expand icon -->
      <span
        v-if="!props.dense"
        class="flex w-5 shrink-0 items-center justify-end text-[10px] text-text-secondary tabular-nums"
      >
        <template v-if="props.isExpandSlot">
          <IconCancel v-if="!props.isReleased" class="h-3.5 w-3.5 text-text-muted" />
          <IconWrench v-else class="h-3.5 w-3.5 text-text-muted" />
        </template>
        <template v-else-if="props.item.data.isPlane || props.item.fullSlot > 0">
          {{ props.item.fullSlot }}
        </template>
      </span>

      <!-- Icon -->
      <span class="flex h-4 w-4 shrink-0 items-center justify-center">
        <img
          v-if="props.item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.item.data.iconTypeId}.png`)"
          alt=""
          class="h-4 w-4 select-none object-contain"
          draggable="false"
        />
      </span>

      <!-- Name -->
      <span
        class="min-w-0 flex-1 truncate"
        :class="[
          isNoItem ? 'text-text-muted' : 'text-text-primary',
          props.item.data.isSpecial ? 'text-status-success' : '',
        ]"
      >
        {{ itemName }}
      </span>

      <!-- Remodel -->
      <span
        v-if="!isNoItem && (!props.readonly || props.item.remodel > 0) && (props.item.remodel > 0 || !props.dense)"
        class="inline-flex w-6 shrink-0 items-center justify-end gap-0.5 text-[10px] font-medium tabular-nums"
        :class="[remodelColorClass, props.item.remodel === 0 ? 'opacity-35' : '']"
      >
        <IconStar class="h-2.5 w-2.5" />
        <span>{{ props.item.remodel }}</span>
      </span>

      <!-- Proficiency -->
      <span
        v-if="!isNoItem && props.item.data.isPlane && !props.isExpandSlot && (!props.readonly || props.item.level > 0)"
        class="flex w-4 shrink-0 items-center justify-center"
      >
        <img
          :src="assetUrl(`img/util/prof${props.item.levelAlt}.png`)"
          alt=""
          class="h-4 w-3 object-contain"
          draggable="false"
        />
      </span>

      <!-- Air power (compact indicator) -->
      <span
        v-if="!isNoItem && displayAirPower > 0 && !props.dense"
        class="hidden w-6 shrink-0 text-right text-[10px] text-text-muted tabular-nums sm:inline"
      >
        {{ displayAirPower }}
      </span>

      <!-- Death rate indicator / Remove button -->
      <span
        v-if="!isNoItem && (deathIndicatorClass || !props.readonly)"
        class="flex w-4 shrink-0 items-center justify-center"
      >
        <button
          v-if="!props.readonly"
          type="button"
          class="hidden h-4 w-4 cursor-pointer items-center justify-center rounded hover:bg-subtle group-hover/slot:inline-flex"
          :class="deathIndicatorClass || 'text-text-muted hover:text-text-primary'"
          :aria-label="t('Common.削除')"
          @click.stop="emit('remove', props.index)"
        >
          <IconClose class="h-3 w-3" />
        </button>
        <UiTooltip
          v-if="deathIndicatorClass"
          :text="`${t('Result.全滅率')} ${props.item.deathRate}%`"
          side="top"
        >
          <span
            class="inline-flex h-4 w-4 items-center justify-center"
            :class="[deathIndicatorClass, !props.readonly ? 'group-hover/slot:hidden' : '']"
          >
            <IconTriangle v-if="isTriangleIcon" class="h-2.5 w-2.5" />
            <IconRecord v-else class="h-3 w-3" />
          </span>
        </UiTooltip>
      </span>
    </div>

    <template #content>
      <ItemTooltip :item="props.item" :bonus-status="props.bonusStatus" :is-airbase="props.isAirbase" />
    </template>
  </UiTooltip>
</template>
