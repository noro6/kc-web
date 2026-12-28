<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import IconCheck from '~icons/mdi/check';
import IconClose from '~icons/mdi/close';
import IconPencilOutline from '~icons/mdi/pencil-outline';
import IconPin from '~icons/mdi/pin';
import IconPinOutline from '~icons/mdi/pin-outline';
import IconPlusCircleOutline from '~icons/mdi/plus-circle-outline';
import IconStar from '~icons/mdi/star';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import ShipMaster from '@/classes/fleet/shipMaster';
import { CLIPBOARD_SHIP_DRAG_MIME, useShipDrag } from '@/composables/useShipDrag';
import {
  MAX_CLIPBOARD_MEMO_LENGTH,
  type ShipClipboardEntry,
} from '@/lib/shipClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiInput, UiTooltip } from '@/components/ui';
import ShipTooltip from './ShipTooltip.vue';

interface Props {
  entry: ShipClipboardEntry;
  compact?: boolean;
  canDrag?: boolean;
  showDeployAction?: boolean;
  deployLabel?: string;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  showMoveButtons?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  compact: false,
  canDrag: false,
  showDeployAction: false,
  deployLabel: '',
  canMoveUp: false,
  canMoveDown: false,
  showMoveButtons: false,
});

const emit = defineEmits<{
  select: [];
  deploy: [];
  'toggle-pin': [];
  remove: [];
  'update-memo': [memo: string];
  'move-up': [];
  'move-down': [];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const shipDrag = useShipDrag();

const editingMemo = ref(false);
const memoDraft = ref('');
const memoInputRef = ref<HTMLElement | null>(null);

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

const shipName = computed(() => {
  const master = props.entry.ship.data;
  if (!master.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(master).map((v) => (v ? String(t(v)) : '')).join('')
    : master.name;
});

const showExItem = computed(() => (
  props.entry.ship.exItem.data.id > 0 || props.entry.ship.releaseExpand
));

const resolvedDeployLabel = computed(() => props.deployLabel || t('UI.空き枠へ配備'));

function getItemName(name: string): string {
  if (needTrans.value && name) return t(name);
  return name || t('Fleet.未装備');
}

function startEditMemo(): void {
  memoDraft.value = props.entry.memo;
  editingMemo.value = true;
  nextTick(() => {
    const el = memoInputRef.value;
    if (el instanceof HTMLInputElement) {
      el.focus();
      el.select();
    } else {
      el?.querySelector?.('input')?.focus();
    }
  });
}

function commitMemo(): void {
  if (!editingMemo.value) return;
  editingMemo.value = false;
  const next = memoDraft.value.trim().slice(0, MAX_CLIPBOARD_MEMO_LENGTH);
  if (next !== props.entry.memo) {
    emit('update-memo', next);
  }
}

function cancelMemo(): void {
  editingMemo.value = false;
}

function onMemoKeydown(event: KeyboardEvent): void {
  // 日本語変換の確定・取消では編集を終えない
  if (event.isComposing) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    commitMemo();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    cancelMemo();
  }
}

function onDragStart(e: DragEvent): void {
  if (!props.canDrag || editingMemo.value) {
    e.preventDefault();
    return;
  }
  if (props.entry.ship.isEmpty || props.entry.ship.isTray || props.entry.ship.data.id <= 0) {
    e.preventDefault();
    return;
  }
  // dataTransfer は reactive 状態更新（DOM/pointer-events 変更）より先に設定する
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'copyMove';
    e.dataTransfer.setData(CLIPBOARD_SHIP_DRAG_MIME, props.entry.id);
    e.dataTransfer.setData('text/plain', `clipboard-ship-${props.entry.id}`);
  }
  const started = shipDrag.startClipboardShipDrag(props.entry.id, props.entry.ship);
  if (!started) {
    e.preventDefault();
  }
}

function onDragEnd(): void {
  shipDrag.finishShipDrag();
}
</script>

<template>
  <!-- Root article stays outside UiTooltip so Reka Slot cloneVNode never re-patches a dragging element -->
  <article
    class="group/clip relative flex flex-col rounded-md border bg-surface shadow-2xs transition-colors"
    :class="[
      props.entry.pinned
        ? 'border-accent/40 hover:border-accent/70'
        : props.compact
          ? 'border-border-subtle hover:border-accent/60 hover:bg-elevated'
          : 'border-border-subtle hover:border-border-strong',
      props.compact ? 'cursor-pointer p-1.5' : 'p-2',
      props.canDrag && !editingMemo ? 'cursor-grab select-none active:cursor-grabbing' : '',
    ]"
    :draggable="props.canDrag && !editingMemo"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
    @click="props.compact ? emit('select') : undefined"
  >
    <!-- Header: banner + ship info + compact actions -->
    <div class="flex items-start gap-1.5 border-b border-border-subtle/70 pb-1">
      <UiTooltip
        :disabled="setting.disabledShipTooltip || shipDrag.isAnyShipDragging.value || editingMemo"
        :delay-duration="setting.popUpCount"
        side="left"
        align="start"
        disable-hoverable-content
        class="max-w-[calc(100vw-16px)] p-2.5"
      >
        <div class="flex min-w-0 flex-1 items-start gap-1.5">
          <div class="relative shrink-0">
            <img
              :src="assetUrl(`img/ship/banner/${props.entry.ship.data.id}.png`)"
              :alt="shipName"
              draggable="false"
              class="rounded-xs object-contain"
              :class="props.compact ? 'h-[26px] w-[104px]' : 'h-[30px] w-[120px]'"
            />
            <img
              v-if="props.entry.ship.area > 0 && props.entry.ship.area <= masterStore.areaCount"
              :src="assetUrl(`img/tags/area${props.entry.ship.area}.webp`)"
              alt=""
              draggable="false"
              class="pointer-events-none absolute -top-0.5 left-3.5 h-7 w-5 object-contain"
            />
            <img
              v-if="props.entry.ship.spEffectItemId"
              :src="assetUrl(`img/util/${props.entry.ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)"
              alt=""
              draggable="false"
              class="pointer-events-none absolute right-0.5 bottom-0 h-[26px] w-2.5 object-contain"
            />
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5 text-[10px] leading-tight tabular-nums">
              <span class="font-bold text-accent">Lv {{ props.entry.ship.level }}</span>
              <span v-if="props.entry.ship.fullAirPower > 0" class="text-text-muted">
                {{ t('Common.制空') }} <strong class="font-semibold text-text-secondary">{{ props.entry.ship.fullAirPower }}</strong>
              </span>
            </div>
            <div class="truncate text-xs font-semibold text-text-primary">{{ shipName }}</div>
            <div v-if="props.compact && props.entry.memo" class="mt-0.5 truncate text-[10px] text-accent">
              {{ props.entry.memo }}
            </div>
          </div>
        </div>
        <template #content>
          <ShipTooltip :ship="props.entry.ship" />
        </template>
      </UiTooltip>

      <!-- Actions (top right) -->
      <div class="flex shrink-0 items-center gap-0.5" @click.stop @dragstart.stop.prevent>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-5.5 w-5.5"
          :class="props.entry.pinned ? 'text-accent hover:text-accent' : 'text-text-muted hover:text-text-primary'"
          :title="props.entry.pinned ? t('UI.ピン解除') : t('UI.ピン留め')"
          @click.stop="emit('toggle-pin')"
        >
          <IconPin v-if="props.entry.pinned" class="h-3.5 w-3.5" />
          <IconPinOutline v-else class="h-3.5 w-3.5" />
        </UiButton>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-5.5 w-5.5 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
          :title="t('Common.削除')"
          @click.stop="emit('remove')"
        >
          <IconTrashCanOutline class="h-3.5 w-3.5" />
        </UiButton>
      </div>
    </div>

    <!-- Memo row (drawer mode) -->
    <div v-if="!props.compact" class="mt-1 flex items-center gap-1" @click.stop @dragstart.stop.prevent>
      <template v-if="editingMemo">
        <div ref="memoInputRef" class="min-w-0 flex-1">
          <UiInput
            v-model="memoDraft"
            :maxlength="MAX_CLIPBOARD_MEMO_LENGTH"
            :placeholder="t('UI.メモを入力')"
            class="h-6 px-1.5 text-[11px]"
            @keydown="onMemoKeydown"
            @blur="commitMemo"
          />
        </div>
        <UiButton variant="ghost" size="icon" class="h-5.5 w-5.5 text-status-success" @mousedown.prevent="commitMemo">
          <IconCheck class="h-3.5 w-3.5" />
        </UiButton>
        <UiButton variant="ghost" size="icon" class="h-5.5 w-5.5 text-text-muted" @mousedown.prevent="cancelMemo">
          <IconClose class="h-3.5 w-3.5" />
        </UiButton>
      </template>
      <button
        v-else
        type="button"
        class="inline-flex max-w-full cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] transition-colors hover:bg-subtle"
        :class="props.entry.memo ? 'font-medium text-accent' : 'text-text-muted'"
        @click="startEditMemo"
      >
        <IconPencilOutline class="h-3 w-3 shrink-0" />
        <span class="truncate">{{ props.entry.memo || t('UI.メモを入力') }}</span>
      </button>
    </div>

    <!-- Equipment list -->
    <div class="mt-1 flex flex-col gap-0.5">
      <div
        v-for="(item, idx) in props.entry.ship.items"
        :key="idx"
        class="flex items-center gap-1 text-[10.5px] leading-tight"
        :class="props.compact ? 'h-4' : 'h-4.5'"
      >
        <span
          class="w-3.5 shrink-0 text-right text-[10px] tabular-nums"
          :class="item.fullSlot < 1 ? 'text-text-muted/60' : 'text-text-secondary'"
        >
          {{ item.fullSlot }}
        </span>
        <img
          v-if="item.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
          alt=""
          draggable="false"
          class="h-3.5 w-3.5 shrink-0 object-contain"
        />
        <span v-else class="h-3.5 w-3.5 shrink-0"></span>
        <span
          class="min-w-0 flex-1 truncate"
          :class="item.data.id > 0 ? 'text-text-primary' : 'text-text-muted/65'"
        >
          {{ getItemName(item.data.name) }}
        </span>
        <img
          v-if="item.data.isPlane && item.levelAlt > 0"
          :src="assetUrl(`img/util/prof${item.levelAlt}.png`)"
          alt=""
          draggable="false"
          class="h-3 w-3 shrink-0 object-contain"
        />
        <span v-if="item.remodel > 0" class="inline-flex shrink-0 items-center text-[9.5px] text-remodel tabular-nums">
          <IconStar class="h-2.5 w-2.5" />{{ item.remodel }}
        </span>
      </div>

      <!-- Expand slot -->
      <div
        v-if="showExItem"
        class="mt-0.5 flex items-center gap-1 border-t border-dashed border-border-subtle/80 pt-0.5 text-[10.5px] leading-tight"
        :class="props.compact ? 'h-4.5' : 'h-5'"
      >
        <span class="w-3.5 shrink-0 text-right text-[9px] font-medium text-text-muted">
          {{ t('UI.増') }}
        </span>
        <img
          v-if="props.entry.ship.exItem.data.iconTypeId > 0"
          :src="assetUrl(`img/type/icon${props.entry.ship.exItem.data.iconTypeId}.png`)"
          alt=""
          draggable="false"
          class="h-3.5 w-3.5 shrink-0 object-contain"
        />
        <span v-else class="h-3.5 w-3.5 shrink-0"></span>
        <span
          class="min-w-0 flex-1 truncate"
          :class="props.entry.ship.exItem.data.id > 0 ? 'text-text-primary' : 'text-text-muted/65'"
        >
          {{ getItemName(props.entry.ship.exItem.data.name) }}
        </span>
        <span
          v-if="props.entry.ship.exItem.remodel > 0"
          class="inline-flex shrink-0 items-center text-[9.5px] text-remodel tabular-nums"
        >
          <IconStar class="h-2.5 w-2.5" />{{ props.entry.ship.exItem.remodel }}
        </span>
      </div>
    </div>

    <!-- Footer actions (drawer mode) -->
    <div
      v-if="!props.compact && (props.showDeployAction || props.showMoveButtons)"
      class="mt-1.5 flex items-center justify-between gap-1 border-t border-border-subtle/70 pt-1.5"
      @click.stop
      @dragstart.stop.prevent
    >
      <div v-if="props.showMoveButtons" class="flex items-center gap-0.5">
        <UiButton
          variant="ghost"
          size="icon"
          class="h-6 w-6 text-text-muted hover:text-text-primary"
          :disabled="!props.canMoveUp"
          @click="emit('move-up')"
        >
          <IconArrowUp class="h-3.5 w-3.5" />
        </UiButton>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-6 w-6 text-text-muted hover:text-text-primary"
          :disabled="!props.canMoveDown"
          @click="emit('move-down')"
        >
          <IconArrowDown class="h-3.5 w-3.5" />
        </UiButton>
      </div>
      <span v-else></span>

      <UiButton
        v-if="props.showDeployAction"
        variant="primary"
        size="xs"
        class="h-6 gap-1 px-2 text-[11px]"
        @click="emit('deploy')"
      >
        <IconPlusCircleOutline class="h-3.5 w-3.5" />
        <span>{{ resolvedDeployLabel }}</span>
      </UiButton>
    </div>
  </article>
</template>
