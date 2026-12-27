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
import IconStar from '~icons/mdi/star';
import IconSwapHorizontal from '~icons/mdi/swap-horizontal';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import {
  CLIPBOARD_AIRBASE_DRAG_MIME,
  useAirbaseClipboardDrag,
} from '@/composables/useAirbaseClipboardDrag';
import {
  MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH,
  type AirbaseClipboardEntry,
} from '@/lib/airbaseClipboardStorage';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import ItemTooltip from '@/components/item/ItemTooltip.vue';
import { UiButton, UiInput, UiTooltip } from '@/components/ui';

interface Props {
  entry: AirbaseClipboardEntry;
  isDefenseMode?: boolean;
  canDrag?: boolean;
  deployLabel: string;
  showMoveButtons?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isDefenseMode: false,
  canDrag: false,
  showMoveButtons: false,
  canMoveUp: false,
  canMoveDown: false,
});

const emit = defineEmits<{
  deploy: [];
  'toggle-pin': [];
  remove: [];
  'update-memo': [memo: string];
  'move-up': [];
  'move-down': [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const airbaseDrag = useAirbaseClipboardDrag();

const editingMemo = ref(false);
const memoDraft = ref('');
const memoInputRef = ref<HTMLElement | null>(null);

const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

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
  const next = memoDraft.value.trim().slice(0, MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH);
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
  if (!props.entry.airbase.items.some((it) => it.data.id > 0)) {
    e.preventDefault();
    return;
  }
  // dataTransfer は reactive 状態更新より先に設定する
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(CLIPBOARD_AIRBASE_DRAG_MIME, props.entry.id);
    e.dataTransfer.setData('text/plain', `clipboard-airbase-${props.entry.id}`);
  }
  const started = airbaseDrag.startClipboardAirbaseDrag(props.entry.id, props.entry.airbase);
  if (!started) {
    e.preventDefault();
  }
}

function onDragEnd(): void {
  airbaseDrag.finishAirbaseDrag();
}
</script>

<template>
  <!-- Root article stays outside UiTooltip so Reka Slot cloneVNode never re-patches a dragging element -->
  <article
    class="flex flex-col rounded-md border p-2 transition-colors"
    :class="[
      props.entry.pinned
        ? 'border-accent/45 bg-accent-soft/15 hover:border-accent/70'
        : 'border-border-subtle bg-elevated/60 hover:border-accent/60 hover:bg-accent-soft/20',
      props.canDrag && !editingMemo ? 'cursor-grab select-none active:cursor-grabbing' : '',
    ]"
    :draggable="props.canDrag && !editingMemo"
    @dragstart="onDragStart"
    @dragend="onDragEnd"
  >
    <!-- Header: air power / radius summary + pin/delete actions -->
    <div class="flex items-start justify-between gap-1.5 border-b border-border-subtle/70 pb-1">
      <div class="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] leading-tight tabular-nums">
        <template v-if="props.isDefenseMode">
          <span class="rounded bg-status-info-soft px-1.5 py-0.5 font-semibold text-status-info">
            {{ t('Airbase.防空') }} {{ props.entry.airbase.defenseAirPower }}
            <span v-if="props.entry.airbase.reconCorrDefense > 1" class="ml-0.5 font-normal">
              ×{{ props.entry.airbase.reconCorrDefense }}
            </span>
          </span>
          <span class="text-text-muted">
            {{ t('Common.制空') }}
            <strong class="font-semibold text-text-secondary">{{ props.entry.airbase.fullAirPower }}</strong>
          </span>
          <span class="text-text-muted">
            {{ t('Common.半径') }}
            <strong class="font-semibold text-text-secondary">{{ props.entry.airbase.radius }}</strong>
          </span>
        </template>
        <template v-else>
          <span class="rounded bg-subtle px-1.5 py-0.5 font-semibold text-text-primary">
            {{ t('Common.制空') }} {{ props.entry.airbase.fullAirPower }}
            <span v-if="props.entry.airbase.reconCorr > 1" class="ml-0.5 text-accent">
              ×{{ props.entry.airbase.reconCorr }}
            </span>
          </span>
          <span class="text-text-muted">
            {{ t('Common.半径') }}
            <strong class="font-semibold text-text-primary">{{ props.entry.airbase.radius }}</strong>
          </span>
          <span v-if="props.entry.airbase.defenseAirPower > 0" class="text-text-muted">
            {{ t('Airbase.防空') }}
            <strong class="font-semibold text-text-secondary">{{ props.entry.airbase.defenseAirPower }}</strong>
          </span>
        </template>
      </div>

      <div class="flex shrink-0 items-center gap-0.5" @click.stop @dragstart.stop.prevent>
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
    <div class="mt-1 flex items-center gap-1" @click.stop @dragstart.stop.prevent>
      <template v-if="editingMemo">
        <div ref="memoInputRef" class="min-w-0 flex-1">
          <UiInput
            v-model="memoDraft"
            :maxlength="MAX_AIRBASE_CLIPBOARD_MEMO_LENGTH"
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

    <!-- 4-slot equipment list -->
    <div class="mt-1 flex flex-col gap-0.5">
      <template v-for="(item, idx) in props.entry.airbase.items" :key="idx">
        <UiTooltip
          v-if="item.data.id > 0"
          :disabled="setting.disabledItemTooltip || airbaseDrag.isAnyAirbaseDragging.value || editingMemo"
          :delay-duration="setting.popUpCount"
          side="left"
          align="start"
          disable-hoverable-content
          class="max-w-[calc(100vw-16px)] p-2.5"
        >
          <div class="flex h-4.5 items-center gap-1 text-[10.5px] leading-tight">
            <span
              class="w-4 shrink-0 text-right text-[10px] tabular-nums"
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
            <span class="min-w-0 flex-1 truncate text-text-primary">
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
          <template #content>
            <ItemTooltip :item="item" is-airbase />
          </template>
        </UiTooltip>

        <div v-else class="flex h-4.5 items-center gap-1 text-[10.5px] leading-tight text-text-muted/65">
          <span class="w-4 shrink-0 text-right text-[10px] tabular-nums">0</span>
          <span class="h-3.5 w-3.5 shrink-0"></span>
          <span class="min-w-0 flex-1 truncate">{{ t('Fleet.未装備') }}</span>
        </div>
      </template>
    </div>

    <!-- Footer actions -->
    <div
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
        variant="primary"
        size="xs"
        class="h-6 gap-1 px-2 text-[10.5px]"
        @click="emit('deploy')"
      >
        <IconSwapHorizontal class="h-3 w-3" />
        <span class="max-w-40 truncate">{{ props.deployLabel }}</span>
      </UiButton>
    </div>
  </article>
</template>
