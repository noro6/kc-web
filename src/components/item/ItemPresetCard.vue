<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import IconContentCopy from '~icons/mdi/content-copy';
import IconContentSaveEditOutline from '~icons/mdi/content-save-edit-outline';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconPin from '~icons/mdi/pin';
import IconPinOutline from '~icons/mdi/pin-outline';
import IconPlayOutline from '~icons/mdi/play-outline';
import IconStar from '~icons/mdi/star';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type ItemMaster from '@/classes/item/itemMaster';
import type { EvaluatedPreset, EvaluatedPresetSlot, PresetExpandMode } from '@/composables/itemPresetLogic';
import {
  ITEM_PRESET_AIRBASE_DRAG_MIME,
  ITEM_PRESET_SHIP_DRAG_MIME,
  useItemPresetDrag,
} from '@/composables/useItemPresetDrag';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiTooltip } from '@/components/ui';

interface Props {
  evaluated: EvaluatedPreset;
  expandMode: PresetExpandMode;
  hasTarget: boolean;
  canOverwrite: boolean;
  showScopeBadge?: boolean;
  showMoveButtons?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  canDrag?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showScopeBadge: false,
  showMoveButtons: false,
  canMoveUp: false,
  canMoveDown: false,
  canDrag: false,
});

const emit = defineEmits<{
  expand: [forceStock: boolean];
  overwrite: [];
  edit: [];
  duplicate: [];
  'toggle-pin': [];
  remove: [];
  'move-up': [];
  'move-down': [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const presetDrag = useItemPresetDrag();

const isDraggable = computed(() => props.canDrag && props.evaluated.nonEmptyCount > 0);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const visibleSlots = computed(() => props.evaluated.slots.filter((s) => s.status !== 'empty'));
const isIncompatible = computed(() => props.evaluated.compatibilityLevel === 'incompatible');
const isPartial = computed(() => props.evaluated.compatibilityLevel === 'partial');
const showForceStockButton = computed(() => (
  props.hasTarget
  && !isIncompatible.value
  && props.expandMode === 'stock_best'
  && props.evaluated.hasLack
));

const primaryDeployLabel = computed(() => {
  if (showForceStockButton.value) return t('UI.在庫分を展開');
  return t('Common.展開');
});

function itemLabel(slot: EvaluatedPresetSlot): string {
  if (!slot.master) return '';
  return needTrans.value ? String(t(slot.master.name)) : slot.master.name;
}

function slotTextClass(slot: EvaluatedPresetSlot): string {
  if (slot.status === 'invalid' || slot.status === 'overflow') {
    return 'text-status-danger/85 line-through';
  }
  if (slot.status === 'lack') {
    return 'text-status-warning';
  }
  return 'text-text-primary';
}

function displayRemodel(slot: EvaluatedPresetSlot): number {
  return slot.status === 'ok' ? slot.resolvedRemodel : slot.originalRemodel;
}

function buildLocalMasterMap(): Map<number, ItemMaster> {
  const map = new Map<number, ItemMaster>();
  for (let i = 0; i < props.evaluated.slots.length; i += 1) {
    const m = props.evaluated.slots[i].master;
    if (m) map.set(m.id, m);
  }
  const exM = props.evaluated.exSlot?.master;
  if (exM) map.set(exM.id, exM);
  return map;
}

function onDragStart(e: DragEvent): void {
  if (!isDraggable.value) {
    e.preventDefault();
    return;
  }
  // dataTransfer は reactive 状態更新（DOM/pointer-events 変更）より先に設定する
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'copy';
    const mime = props.evaluated.scope === 'airbase'
      ? ITEM_PRESET_AIRBASE_DRAG_MIME
      : ITEM_PRESET_SHIP_DRAG_MIME;
    e.dataTransfer.setData(mime, String(props.evaluated.preset.id));
    e.dataTransfer.setData('text/plain', `item-preset-${props.evaluated.preset.id}`);
  }
  const started = presetDrag.startPresetDrag(
    props.evaluated.preset,
    props.evaluated.scope,
    buildLocalMasterMap(),
  );
  if (!started) {
    e.preventDefault();
  }
}

function onDragEnd(): void {
  presetDrag.finishPresetDrag();
}
</script>

<template>
  <article
    class="flex flex-col gap-1.5 rounded-md border bg-surface p-2 shadow-2xs transition-colors"
    :class="[
      props.evaluated.preset.pinned
        ? 'border-accent/40 hover:border-accent/70'
        : 'border-border-subtle hover:border-border-strong',
      props.hasTarget && isIncompatible ? 'opacity-75' : '',
      isDraggable ? 'cursor-grab select-none active:cursor-grabbing' : '',
    ]"
    :draggable="isDraggable"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
  >
    <!-- Header -->
    <div class="flex items-start gap-1">
      <UiTooltip :text="props.evaluated.preset.pinned ? t('UI.ピン解除') : t('UI.ピン留め')" side="top">
        <button
          type="button"
          class="mt-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded transition-colors hover:bg-subtle"
          :class="props.evaluated.preset.pinned ? 'text-accent' : 'text-text-muted hover:text-text-primary'"
          @click="emit('toggle-pin')"
        >
          <IconPin v-if="props.evaluated.preset.pinned" class="h-3.5 w-3.5" />
          <IconPinOutline v-else class="h-3.5 w-3.5" />
        </button>
      </UiTooltip>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-1">
          <span class="min-w-0 truncate text-xs font-semibold text-text-primary">
            {{ props.evaluated.preset.name }}
          </span>
          <UiBadge v-if="props.showScopeBadge" variant="neutral" size="xs">
            {{ props.evaluated.scope === 'airbase' ? t('UI.基地短縮') : t('UI.艦娘短縮') }}
          </UiBadge>
          <UiBadge v-if="props.hasTarget && isIncompatible" variant="danger" size="xs">
            {{ t('UI.装備不可') }}
          </UiBadge>
          <UiBadge v-else-if="props.hasTarget && isPartial" variant="warning" size="xs">
            {{ props.evaluated.hasOverflow ? t('UI.枠超過') : t('UI.一部不可') }}
          </UiBadge>
          <UiBadge v-if="props.evaluated.hasLack" variant="warning" size="xs">
            {{ t('UI.在庫不足') }}
          </UiBadge>
        </div>
        <p v-if="props.evaluated.preset.memo" class="mt-0.5 truncate text-[10.5px] text-text-muted">
          {{ props.evaluated.preset.memo }}
        </p>
      </div>
    </div>

    <!-- Equipment preview -->
    <div class="flex flex-col gap-0.5 rounded border border-border-subtle/75 bg-surface/75 px-1.5 py-1">
      <div
        v-for="slot in visibleSlots"
        :key="`slot-${slot.index}`"
        class="flex h-4.5 items-center gap-1 text-[11px] leading-tight"
      >
        <span class="w-3.5 shrink-0 text-right text-[9.5px] text-text-muted tabular-nums">{{ slot.index + 1 }}</span>
        <img
          v-if="slot.master?.iconTypeId"
          :src="assetUrl(`img/type/icon${slot.master.iconTypeId}.png`)"
          alt=""
          draggable="false"
          class="h-3.5 w-3.5 shrink-0 object-contain"
        />
        <span v-else class="h-3.5 w-3.5 shrink-0"></span>
        <span class="min-w-0 flex-1 truncate" :class="slotTextClass(slot)">
          {{ itemLabel(slot) }}
        </span>
        <span
          v-if="displayRemodel(slot) > 0 || slot.remodelChanged"
          class="inline-flex shrink-0 items-center gap-0.5 text-[10px] tabular-nums"
          :class="slot.remodelChanged ? 'rounded bg-accent-soft/75 px-1 text-accent font-semibold' : 'text-remodel'"
          :title="slot.remodelChanged ? `★${slot.originalRemodel} → ★${slot.resolvedRemodel}` : undefined"
        >
          <IconStar class="h-2.5 w-2.5" />{{ displayRemodel(slot) }}
          <span v-if="slot.remodelChanged" class="text-[9px] text-text-muted">({{ slot.originalRemodel }})</span>
        </span>
        <UiTooltip
          v-if="slot.status === 'lack'"
          :text="slot.anyRemodelAvailable ? t('UI.別改修値なら在庫あり') : t('UI.空き在庫なし')"
          side="left"
        >
          <IconAlertOutline class="h-3.5 w-3.5 shrink-0 text-status-warning" />
        </UiTooltip>
        <span v-else-if="slot.status === 'overflow'" class="shrink-0 text-[9.5px] text-status-danger">
          {{ t('UI.枠超過') }}
        </span>
        <span v-else-if="slot.status === 'invalid'" class="shrink-0 text-[9.5px] text-status-danger">
          {{ t('UI.不可') }}
        </span>
      </div>

      <div
        v-if="props.evaluated.exSlot"
        class="mt-0.5 flex h-4.5 items-center gap-1 border-t border-border-subtle/60 pt-0.5 text-[11px] leading-tight"
      >
        <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-accent-soft text-[9px] font-bold text-accent">
          {{ t('UI.増') }}
        </span>
        <img
          v-if="props.evaluated.exSlot.master?.iconTypeId"
          :src="assetUrl(`img/type/icon${props.evaluated.exSlot.master.iconTypeId}.png`)"
          alt=""
          draggable="false"
          class="h-3.5 w-3.5 shrink-0 object-contain"
        />
        <span v-else class="h-3.5 w-3.5 shrink-0"></span>
        <span class="min-w-0 flex-1 truncate" :class="slotTextClass(props.evaluated.exSlot)">
          {{ itemLabel(props.evaluated.exSlot) }}
        </span>
        <span
          v-if="displayRemodel(props.evaluated.exSlot) > 0 || props.evaluated.exSlot.remodelChanged"
          class="inline-flex shrink-0 items-center gap-0.5 text-[10px] tabular-nums"
          :class="props.evaluated.exSlot.remodelChanged ? 'rounded bg-accent-soft/75 px-1 text-accent font-semibold' : 'text-remodel'"
          :title="props.evaluated.exSlot.remodelChanged
            ? `★${props.evaluated.exSlot.originalRemodel} → ★${props.evaluated.exSlot.resolvedRemodel}`
            : undefined"
        >
          <IconStar class="h-2.5 w-2.5" />{{ displayRemodel(props.evaluated.exSlot) }}
          <span v-if="props.evaluated.exSlot.remodelChanged" class="text-[9px] text-text-muted">({{ props.evaluated.exSlot.originalRemodel }})</span>
        </span>
        <UiTooltip
          v-if="props.evaluated.exSlot.status === 'lack'"
          :text="props.evaluated.exSlot.anyRemodelAvailable ? t('UI.別改修値なら在庫あり') : t('UI.空き在庫なし')"
          side="left"
        >
          <IconAlertOutline class="h-3.5 w-3.5 shrink-0 text-status-warning" />
        </UiTooltip>
        <span v-else-if="props.evaluated.exSlot.status === 'invalid'" class="shrink-0 text-[9.5px] text-status-danger">
          {{ t('UI.不可') }}
        </span>
      </div>

      <div v-if="visibleSlots.length === 0 && !props.evaluated.exSlot" class="py-1 text-center text-[10.5px] text-text-muted">
        {{ t('UI.装備未設定') }}
      </div>
    </div>

    <!-- Actions -->
    <div class="flex flex-wrap items-center justify-between gap-1">
      <div class="flex items-center gap-1">
        <UiButton
          v-if="props.hasTarget"
          variant="primary"
          size="xs"
          class="h-6.5 gap-1 px-2 text-[11px]"
          :disabled="isIncompatible"
          @click="emit('expand', false)"
        >
          <IconPlayOutline class="h-3.5 w-3.5" />
          <span>{{ primaryDeployLabel }}</span>
        </UiButton>
        <UiButton
          v-if="showForceStockButton"
          variant="secondary"
          size="xs"
          class="h-6.5 px-2 text-[10.5px] text-status-warning hover:text-status-warning"
          @click="emit('expand', true)"
        >
          {{ t('UI.在庫無視で展開') }}
        </UiButton>
      </div>

      <div class="ml-auto flex items-center gap-0.5">
        <UiTooltip v-if="props.canOverwrite" :text="t('ItemList.現在の装備構成で上書き')" side="top">
          <UiButton variant="ghost" size="icon" class="h-6 w-6 text-text-muted hover:text-accent" @click="emit('overwrite')">
            <IconContentSaveEditOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('Common.編集')" side="top">
          <UiButton variant="ghost" size="icon" class="h-6 w-6 text-text-muted hover:text-text-primary" @click="emit('edit')">
            <IconPencilOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <UiTooltip :text="t('UI.複製')" side="top">
          <UiButton variant="ghost" size="icon" class="h-6 w-6 text-text-muted hover:text-text-primary" @click="emit('duplicate')">
            <IconContentCopy class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
        <template v-if="props.showMoveButtons">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6 text-text-muted hover:text-text-primary"
            :disabled="!props.canMoveUp"
            :title="t('UI.上へ移動')"
            @click="emit('move-up')"
          >
            <IconArrowUp class="h-3.5 w-3.5" />
          </UiButton>
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6 text-text-muted hover:text-text-primary"
            :disabled="!props.canMoveDown"
            :title="t('UI.下へ移動')"
            @click="emit('move-down')"
          >
            <IconArrowDown class="h-3.5 w-3.5" />
          </UiButton>
        </template>
        <UiTooltip :text="t('Common.削除')" side="top">
          <UiButton
            variant="ghost"
            size="icon"
            class="h-6 w-6 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
            @click="emit('remove')"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
          </UiButton>
        </UiTooltip>
      </div>
    </div>
  </article>
</template>
