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
import IconPlus from '~icons/mdi/plus';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import {
  MAX_FLEET_CLIPBOARD_MEMO_LENGTH,
  type FleetClipboardEntry,
} from '@/lib/fleetClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiInput, UiTooltip } from '@/components/ui';
import ShipTooltip from './ShipTooltip.vue';

interface Props {
  entry: FleetClipboardEntry;
  deployLabel: string;
  deployNewLabel: string;
  deployNewTitle?: string;
  canAddNewFleet: boolean;
  showMoveButtons?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  deployNewTitle: '',
  showMoveButtons: false,
  canMoveUp: false,
  canMoveDown: false,
});

const emit = defineEmits<{
  deploy: [];
  'deploy-new': [];
  'toggle-pin': [];
  remove: [];
  'update-memo': [memo: string];
  'move-up': [];
  'move-down': [];
}>();

const { t, locale } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();

const editingMemo = ref(false);
const memoDraft = ref('');
const memoInputRef = ref<HTMLElement | null>(null);

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

const activeShipCount = computed(() => (
  props.entry.fleet.ships.filter((s) => !s.isEmpty && !s.isTray && s.data.id > 0).length
));

// 最後の有効艦までを表示し、途中の空枠は位置維持のため残し末尾の空枠は省く
const displaySlots = computed(() => {
  const ships = props.entry.fleet.ships;
  let lastValid = -1;
  for (let i = ships.length - 1; i >= 0; i -= 1) {
    const s = ships[i];
    if (!s.isEmpty && !s.isTray && s.data.id > 0) {
      lastValid = i;
      break;
    }
  }
  return lastValid >= 0 ? ships.slice(0, lastValid + 1) : [];
});

const speedBadgeClass = computed(() => {
  const speed = props.entry.fleet.fleetSpeed;
  if (speed === '低速') {
    return 'border-status-warning/40 bg-status-warning-soft/50 text-status-warning';
  }
  if (speed === '高速+' || speed === '最速') {
    return 'border-status-info/40 bg-status-info-soft/50 text-status-info';
  }
  return 'border-border-subtle bg-surface text-text-secondary';
});

function isValidShip(ship: Ship): boolean {
  return !ship.isEmpty && !ship.isTray && ship.data.id > 0;
}

function getShipName(ship: Ship): string {
  if (!ship.data.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(ship.data).map((v) => (v ? String(t(v)) : '')).join('')
    : ship.data.name;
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
  const next = memoDraft.value.trim().slice(0, MAX_FLEET_CLIPBOARD_MEMO_LENGTH);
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
</script>

<template>
  <article
    class="flex flex-col rounded-md border p-2 transition-colors"
    :class="props.entry.pinned
      ? 'border-accent/45 bg-accent-soft/15 hover:border-accent/70'
      : 'border-border-subtle bg-elevated/60 hover:border-accent/60 hover:bg-accent-soft/15'"
  >
    <!-- Header: fleet summary + pin/delete actions -->
    <div class="flex items-start justify-between gap-1.5 border-b border-border-subtle/70 pb-1">
      <div class="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-tight tabular-nums">
        <span class="rounded bg-subtle px-1.5 py-0.5 font-semibold text-text-primary">
          {{ t('UI.x隻', { count: activeShipCount }) }}
        </span>
        <span v-if="props.entry.fleet.fullAirPower > 0" class="text-text-muted">
          {{ t('Common.制空') }}
          <strong class="font-semibold text-text-primary">{{ props.entry.fleet.fullAirPower }}</strong>
        </span>
        <span
          v-if="props.entry.fleet.fleetSpeed"
          class="rounded border px-1 py-0.5 text-[9.5px] font-medium leading-none"
          :class="speedBadgeClass"
        >
          {{ t(`Fleet.${props.entry.fleet.fleetSpeed}`) }}
        </span>
        <span v-if="props.entry.fleet.tp > 0" class="text-text-muted">
          TP <strong class="font-semibold text-text-secondary">{{ props.entry.fleet.tp }}</strong>
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-0.5">
        <UiButton
          variant="ghost"
          size="icon"
          class="h-5.5 w-5.5"
          :class="props.entry.pinned ? 'text-accent hover:text-accent' : 'text-text-muted hover:text-text-primary'"
          :title="props.entry.pinned ? t('UI.ピン解除') : t('UI.ピン留め')"
          @click="emit('toggle-pin')"
        >
          <IconPin v-if="props.entry.pinned" class="h-3.5 w-3.5" />
          <IconPinOutline v-else class="h-3.5 w-3.5" />
        </UiButton>
        <UiButton
          variant="ghost"
          size="icon"
          class="h-5.5 w-5.5 text-text-muted hover:bg-status-danger-soft hover:text-status-danger"
          :title="t('Common.削除')"
          @click="emit('remove')"
        >
          <IconTrashCanOutline class="h-3.5 w-3.5" />
        </UiButton>
      </div>
    </div>

    <!-- Inline memo row -->
    <div class="mt-1 flex items-center gap-1">
      <template v-if="editingMemo">
        <div ref="memoInputRef" class="min-w-0 flex-1">
          <UiInput
            v-model="memoDraft"
            :maxlength="MAX_FLEET_CLIPBOARD_MEMO_LENGTH"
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

    <!-- Ships 2-column grid -->
    <div class="mt-1.5 grid grid-cols-2 gap-1">
      <template v-for="(ship, idx) in displaySlots" :key="idx">
        <div
          v-if="isValidShip(ship)"
          class="min-w-0 rounded border border-border-subtle/75 bg-surface/75 p-1"
        >
          <UiTooltip
            :disabled="setting.disabledShipTooltip || editingMemo"
            :delay-duration="setting.popUpCount"
            side="left"
            align="start"
            disable-hoverable-content
            class="max-w-[calc(100vw-16px)] p-2.5"
          >
            <div class="flex flex-col gap-0.5">
              <div class="flex min-w-0 items-center gap-1">
                <div class="relative shrink-0">
                  <img
                    :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
                    :alt="getShipName(ship)"
                    draggable="false"
                    class="h-[22px] w-[88px] rounded-xs object-contain"
                  />
                  <img
                    v-if="ship.area > 0 && ship.area <= masterStore.areaCount"
                    :src="assetUrl(`img/tags/area${ship.area}.webp`)"
                    alt=""
                    draggable="false"
                    class="pointer-events-none absolute -top-0.5 left-2.5 h-5.5 w-4 object-contain"
                  />
                  <img
                    v-if="ship.spEffectItemId"
                    :src="assetUrl(`img/util/${ship.spEffectItemId === 1 ? 'miiro' : 'tasuki'}.png`)"
                    alt=""
                    draggable="false"
                    class="pointer-events-none absolute right-0 bottom-0 h-5 w-2 object-contain"
                  />
                </div>
                <div class="min-w-0 flex-1 leading-tight">
                  <div class="text-[9px] font-bold text-accent tabular-nums">Lv {{ ship.level }}</div>
                  <div class="truncate text-[10px] font-medium text-text-primary">{{ getShipName(ship) }}</div>
                </div>
              </div>

              <div class="flex min-h-[14px] flex-wrap items-center gap-0.5">
                <template v-for="(item, itemIdx) in ship.items" :key="itemIdx">
                  <img
                    v-if="item.data.iconTypeId > 0"
                    :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                    alt=""
                    draggable="false"
                    class="h-3.5 w-3.5 shrink-0 object-contain"
                  />
                </template>
                <template v-if="ship.exItem.data.iconTypeId > 0">
                  <span class="mx-0.5 h-2.5 w-px bg-border-strong/70"></span>
                  <img
                    :src="assetUrl(`img/type/icon${ship.exItem.data.iconTypeId}.png`)"
                    alt=""
                    draggable="false"
                    class="h-3.5 w-3.5 shrink-0 object-contain"
                  />
                </template>
              </div>
            </div>
            <template #content>
              <ShipTooltip :ship="ship" />
            </template>
          </UiTooltip>
        </div>

        <div
          v-else
          class="flex min-h-[40px] items-center justify-center rounded border border-dashed border-border-subtle/80 bg-subtle/20 text-[10px] text-text-muted tabular-nums"
        >
          #{{ idx + 1 }}
        </div>
      </template>
    </div>

    <!-- Footer actions -->
    <div class="mt-1.5 flex flex-wrap items-center justify-between gap-1 border-t border-border-subtle/70 pt-1.5">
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

      <div class="flex flex-wrap items-center justify-end gap-1">
        <UiButton
          v-if="props.canAddNewFleet"
          variant="secondary"
          size="xs"
          class="h-6 gap-1 px-2 text-[10.5px]"
          :title="props.deployNewTitle || undefined"
          @click="emit('deploy-new')"
        >
          <IconPlus class="h-3 w-3" />
          <span>{{ props.deployNewLabel }}</span>
        </UiButton>
        <UiButton
          variant="primary"
          size="xs"
          class="h-6 gap-1 px-2 text-[10.5px]"
          @click="emit('deploy')"
        >
          <IconSwapHorizontal class="h-3 w-3" />
          <span class="max-w-36 truncate">{{ props.deployLabel }}</span>
        </UiButton>
      </div>
    </div>
  </article>
</template>
