<script setup lang="ts">
import { computed, ref } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconClose from '~icons/mdi/close';
import IconDrag from '~icons/mdi/drag';
import Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import type ItemMaster from '@/classes/item/itemMaster';
import { CARD_PROUD_ITEM_LIMIT, type CardProudItemPick } from '@/classes/siteSetting';
import ItemPickerDialog from '@/components/item/ItemPickerDialog.vue';
import { UiButton, UiDialog } from '@/components/ui';
import { assetUrl } from '@/lib/utils';

export interface CardProudItemRow {
  id: number;
  remodel: number;
  data: ItemMaster;
  ownedCount: number;
  ownedTotal: number;
}

interface Props {
  open: boolean;
  picks: readonly CardProudItemPick[];
  rows: readonly CardProudItemRow[];
  getItemName: (item: ItemMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'update:picks': [picks: CardProudItemPick[]];
}>();

const { t } = useI18n();

const pickerOpen = ref(false);
const pickerSlot = ref(0);
const pickerShip = new Ship();

const draggablePicks = computed<CardProudItemPick[]>({
  get: () => props.picks.map((p) => ({ id: p.id, remodel: p.remodel })),
  set: (next) => {
    emit('update:picks', next.slice(0, CARD_PROUD_ITEM_LIMIT));
  },
});

const emptySlotCount = computed(() => Math.max(0, CARD_PROUD_ITEM_LIMIT - props.rows.length));

function formatProudItemMeta(row: CardProudItemRow): string {
  const parts: string[] = [];
  if (row.remodel > 0) parts.push(`★${row.remodel}`);
  if (row.ownedCount >= 2) {
    const unit = String(t('Database.所持個数単位'));
    parts.push(unit ? `${row.ownedCount}${unit}` : `x${row.ownedCount}`);
  }
  return parts.join(' ');
}

function openPicker(slotIndex: number): void {
  pickerSlot.value = slotIndex;
  pickerOpen.value = true;
}

function handleItemPicked(item: Item): void {
  const { id, isEnemyItem } = item.data;
  const remodel = item.remodel || 0;
  if (!id || isEnemyItem) {
    pickerOpen.value = false;
    return;
  }
  const next = props.picks.filter((v) => v.id !== id).map((v) => ({ id: v.id, remodel: v.remodel }));
  const slot = Math.max(0, Math.min(pickerSlot.value, CARD_PROUD_ITEM_LIMIT - 1));
  if (slot < next.length) next.splice(slot, 1, { id, remodel });
  else next.push({ id, remodel });
  emit('update:picks', next.slice(0, CARD_PROUD_ITEM_LIMIT));
  pickerOpen.value = false;
}

function clearItem(slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= props.picks.length) return;
  const next = props.picks.slice();
  next.splice(slotIndex, 1);
  emit('update:picks', next);
}

function moveItem(slotIndex: number, delta: number): void {
  const nextIndex = slotIndex + delta;
  if (slotIndex < 0 || nextIndex < 0 || nextIndex >= props.picks.length) return;
  const next = props.picks.slice();
  const [picked] = next.splice(slotIndex, 1);
  next.splice(nextIndex, 0, picked);
  emit('update:picks', next);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    hide-header
    :title="t('Database.自慢装備選択')"
    body-class="flex max-h-[88vh] flex-col overflow-hidden p-0"
    class="w-[min(96vw,640px)] max-w-none overflow-hidden"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex max-h-[88vh] flex-col">
      <!-- Header -->
      <div class="flex shrink-0 items-center border-b border-border-subtle px-3 py-2">
        <div class="min-w-0">
          <div class="text-sm font-medium text-text-primary">{{ t('Database.自慢装備選択') }}</div>
          <div class="text-[11px] text-text-secondary">
            {{ t('Database.自慢装備選択案内') }}
            <span class="ml-1 tabular-nums">({{ props.rows.length }}/3)</span>
          </div>
          <div v-if="props.rows.length >= 2" class="text-[11px] text-text-secondary">
            {{ t('Database.自慢装備並び替え案内') }}
          </div>
        </div>
        <UiButton
          variant="ghost"
          size="icon"
          class="ml-auto h-7 w-7 shrink-0"
          aria-label="閉じる"
          @click="emit('update:open', false)"
        >
          <IconClose class="h-4 w-4" />
        </UiButton>
      </div>

      <!-- Body -->
      <div class="flex-1 overflow-y-auto p-3">
        <VueDraggable
          v-model="draggablePicks"
          handle=".proud-item-drag"
          :animation="160"
          ghost-class="opacity-45"
        >
          <div
            v-for="(row, idx) in props.rows"
            :key="`proud_filled_${row.id}`"
            class="mb-2 flex items-center gap-1"
          >
            <button
              type="button"
              class="proud-item-drag inline-flex h-[42px] w-7 shrink-0 cursor-grab items-center justify-center rounded text-text-muted active:cursor-grabbing hover:bg-subtle"
              :aria-label="t('Database.自慢装備並び替え')"
            >
              <IconDrag class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-blue-500/5 px-2.5 py-2.5 text-left transition-all hover:-translate-y-px hover:border-blue-500/80 hover:bg-blue-500/12"
              @click="openPicker(idx)"
            >
              <span class="w-[22px] shrink-0 text-xs font-medium text-text-secondary tabular-nums">#{{ idx + 1 }}</span>
              <img
                :src="assetUrl(`img/type/icon${row.data.iconTypeId}.png`)"
                alt=""
                draggable="false"
                class="h-[22px] w-[22px] shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate text-[13px] text-text-primary">
                {{ props.getItemName(row.data) }}
              </span>
              <span v-if="formatProudItemMeta(row)" class="shrink-0 text-[11px] text-text-secondary tabular-nums">
                {{ formatProudItemMeta(row) }}
              </span>
            </button>
            <div class="flex shrink-0 flex-col">
              <button
                type="button"
                class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                :disabled="idx === 0"
                :aria-label="t('Database.自慢装備を上へ')"
                @click="moveItem(idx, -1)"
              >
                <IconChevronUp class="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                class="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-text-muted hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                :disabled="idx === props.rows.length - 1"
                :aria-label="t('Database.自慢装備を下へ')"
                @click="moveItem(idx, 1)"
              >
                <IconChevronDown class="h-3.5 w-3.5" />
              </button>
            </div>
            <UiButton variant="ghost" size="icon" class="h-7 w-7 shrink-0" @click="clearItem(idx)">
              <IconClose class="h-3.5 w-3.5" />
            </UiButton>
          </div>
        </VueDraggable>

        <div
          v-for="slotOffset in emptySlotCount"
          :key="`proud_empty_${slotOffset}`"
          class="mb-2 flex items-center gap-1"
        >
          <span class="h-[42px] w-7 shrink-0"></span>
          <button
            type="button"
            class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-transparent px-2.5 py-2.5 text-left transition-all hover:-translate-y-px hover:border-blue-500/80 hover:bg-blue-500/10"
            @click="openPicker(props.rows.length + slotOffset - 1)"
          >
            <span class="w-[22px] shrink-0 text-xs font-medium text-text-secondary tabular-nums">
              #{{ props.rows.length + slotOffset }}
            </span>
            <span class="text-[11px] text-text-secondary">{{ t('Database.自慢装備未選択') }}</span>
          </button>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex shrink-0 items-center justify-end border-t border-border-subtle px-3 py-2.5">
        <UiButton size="sm" @click="emit('update:open', false)">
          {{ t('Common.閉じる') }}
        </UiButton>
      </div>
    </div>

    <!-- 枠ごとに検索語と絞り込みを初期化するため、開くたびに作り直す -->
    <ItemPickerDialog
      v-if="pickerOpen"
      v-model:open="pickerOpen"
      :parent="pickerShip"
      :slot-index="0"
      catalog-mode
      default-stock-only
      @equip="handleItemPicked"
    />
  </UiDialog>
</template>
