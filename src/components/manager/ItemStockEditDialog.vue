<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import sum from 'lodash/sum';
import IconClose from '~icons/mdi/close';
import IconMinus from '~icons/mdi/minus';
import IconPlus from '~icons/mdi/plus';
import type ItemMaster from '@/classes/item/itemMaster';
import ItemStock from '@/classes/item/itemStock';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiDialog, UiNumberInput } from '@/components/ui';

interface Props {
  open: boolean;
  item: ItemMaster | null;
  readOnly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  readOnly: false,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  saved: [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const editedStock = ref<number[]>(Array(11).fill(0));
const busy = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const itemName = computed(() => {
  if (!props.item) return '';
  return needTrans.value ? t(props.item.name) : props.item.name;
});
const sumStock = computed(() => sum(editedStock.value));

watch(
  () => [props.open, props.item?.id] as const,
  ([open, itemId]) => {
    if (!open || !itemId) return;
    const source = props.readOnly ? stockStore.tempItemStock : stockStore.itemStock;
    const existing = source.find((v) => v.id === itemId);
    editedStock.value = existing ? existing.num.slice(0, 11) : Array(11).fill(0);
    while (editedStock.value.length < 11) {
      editedStock.value.push(0);
    }
    busy.value = false;
  },
  { immediate: true },
);

watch(
  () => (props.readOnly ? stockStore.tempItemStock : stockStore.itemStock),
  () => {
    if (props.open && !busy.value) {
      emit('update:open', false);
    }
  },
);

function setStockAt(index: number, value: number): void {
  const next = editedStock.value.slice();
  next[index] = Math.min(999, Math.max(0, Math.round(value)));
  editedStock.value = next;
}

function clearStock(): void {
  editedStock.value = Array(11).fill(0);
}

function onFormEnter(event: KeyboardEvent): void {
  if (event.isComposing || props.readOnly) return;
  if (event.target instanceof HTMLInputElement) {
    event.preventDefault();
    void commitStock();
  }
}

async function commitStock(): Promise<void> {
  if (!props.item || props.readOnly || busy.value) return;
  busy.value = true;
  try {
    const itemId = props.item.id;
    const nextNum = editedStock.value.slice(0, 11);
    const existingIdx = stockStore.itemStock.findIndex((v) => v.id === itemId);
    const nextList = stockStore.itemStock.slice();

    if (existingIdx >= 0) {
      const updated = new ItemStock(itemId);
      updated.num = nextNum;
      updated.isManualInput = true;
      nextList[existingIdx] = updated;
    } else {
      const created = new ItemStock(itemId);
      created.num = nextNum;
      created.isManualInput = true;
      nextList.push(created);
    }

    await stockStore.updateItemStock(nextList);
    emit('saved');
    emit('update:open', false);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <UiDialog
    :open="props.open && Boolean(props.item)"
    :title="t('Database.所持数')"
    class="w-[min(94vw,38rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <form
      v-if="props.item"
      class="space-y-4"
      @submit.prevent="commitStock"
      @keydown.enter="onFormEnter"
    >
      <!-- Equipment summary header -->
      <div class="flex items-center gap-2.5">
        <img
          :src="assetUrl(`./img/type/icon${props.item.iconTypeId}.png`)"
          :alt="`icon-${props.item.iconTypeId}`"
          class="h-9 w-9 shrink-0 object-contain"
        />
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-medium text-accent tabular-nums">id {{ props.item.id }}</div>
          <div class="truncate text-sm font-semibold text-text-primary">{{ itemName }}</div>
        </div>
        <div class="shrink-0 rounded-full border border-border-subtle bg-subtle px-2.5 py-1 text-[11px] font-medium text-text-secondary tabular-nums">
          {{ t('Fleet.合計') }}:
          <span class="ml-0.5 font-semibold text-text-primary">{{ sumStock }}</span>
        </div>
      </div>

      <!-- Stepper grid: ★+0 .. ★+10 + Total card -->
      <div class="grid grid-cols-2 gap-2 border-t border-border-subtle pt-3 sm:grid-cols-3 md:grid-cols-4">
        <div
          v-for="(value, idx) in editedStock"
          :key="`stock-${idx}`"
          class="flex flex-col gap-1.5 rounded-lg border p-2 transition-colors"
          :class="value > 0
            ? 'border-accent/55 bg-accent-soft/30'
            : 'border-border-subtle bg-elevated/60'"
        >
          <div class="flex h-4 items-center justify-between gap-1">
            <span
              class="text-[11px] tabular-nums"
              :class="idx > 0 ? 'font-semibold text-[var(--remodel-color)]' : 'text-text-muted'"
            >
              ★+{{ idx }}
            </span>
            <button
              v-if="value > 0 && !props.readOnly"
              type="button"
              class="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
              :aria-label="t('Common.リセット')"
              @click="setStockAt(idx, 0)"
            >
              <IconClose class="h-3 w-3" />
            </button>
          </div>

          <div class="flex items-center gap-1">
            <button
              type="button"
              :disabled="value <= 0 || props.readOnly"
              class="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="-1"
              @click="setStockAt(idx, value - 1)"
            >
              <IconMinus class="h-3.5 w-3.5" />
            </button>
            <UiNumberInput
              :model-value="value"
              :min="0"
              :max="999"
              :disabled="props.readOnly"
              class="h-7 min-w-0 flex-1 px-1 text-center text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              @update:model-value="(val) => setStockAt(idx, val)"
            />
            <button
              type="button"
              :disabled="value >= 999 || props.readOnly"
              class="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="+1"
              @click="setStockAt(idx, value + 1)"
            >
              <IconPlus class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- Summary total card (12th cell) -->
        <div class="flex flex-col items-center justify-center gap-1 rounded-lg border border-border-subtle bg-subtle/60 p-2">
          <span class="text-[11px] text-text-muted">{{ t('Fleet.合計') }}</span>
          <span class="text-lg font-semibold text-text-primary tabular-nums">{{ sumStock }}</span>
        </div>
      </div>
    </form>

    <template #footer>
      <UiButton
        type="button"
        variant="danger"
        size="sm"
        class="mr-auto"
        :disabled="!sumStock || props.readOnly || busy"
        @click="clearStock"
      >
        {{ t('Database.全破棄') }}
      </UiButton>
      <UiButton
        type="button"
        variant="outline"
        size="sm"
        @click="emit('update:open', false)"
      >
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton
        type="button"
        variant="primary"
        size="sm"
        :disabled="props.readOnly || busy"
        @click="commitStock"
      >
        {{ t('Common.更新') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
