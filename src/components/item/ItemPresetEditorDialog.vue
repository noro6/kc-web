<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowDown from '~icons/mdi/arrow-down';
import IconArrowUp from '~icons/mdi/arrow-up';
import IconClose from '~icons/mdi/close';
import IconDownloadOutline from '~icons/mdi/download-outline';
import IconMinus from '~icons/mdi/minus';
import IconPlus from '~icons/mdi/plus';
import IconStar from '~icons/mdi/star';
import Airbase from '@/classes/airbase/airbase';
import Const from '@/classes/const';
import Ship from '@/classes/fleet/ship';
import type Item from '@/classes/item/item';
import ItemMaster from '@/classes/item/itemMaster';
import ItemPreset, { type ItemPresetScope, type PresetItem } from '@/classes/item/itemPreset';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDialog, UiInput } from '@/components/ui';
import ItemPickerDialog from './ItemPickerDialog.vue';

interface Props {
  open: boolean;
  draft: ItemPreset | null;
  isNew: boolean;
  masterMap: Map<number, ItemMaster>;
  canImportFromTarget: boolean;
  targetPresetBuilder?: () => ItemPreset | null;
}

const props = withDefaults(defineProps<Props>(), {
  targetPresetBuilder: undefined,
});

const emit = defineEmits<{
  'update:open': [value: boolean];
  save: [preset: ItemPreset, isNew: boolean];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const name = ref('');
const memo = ref('');
const scope = ref<ItemPresetScope>('ship');
const items = ref<PresetItem[]>([]);
const exItem = ref<PresetItem>({ id: 0, remodel: 0 });

const pickerOpen = ref(false);
const pickerSlotIndex = ref(0);
const pickerIsExpand = ref(false);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const pickerParent = computed(() => (scope.value === 'airbase' ? new Airbase() : new Ship()));

const canSave = computed(() => name.value.trim().length > 0);
const canAddSlot = computed(() => scope.value === 'ship' && items.value.length < 5);

watch(
  () => [props.open, props.draft] as const,
  ([open, draft]) => {
    if (!open || !draft) return;
    name.value = draft.name;
    memo.value = draft.memo ?? '';
    scope.value = draft.scope === 'airbase' ? 'airbase' : 'ship';
    const copied = draft.items.map((it) => ({ id: it.id, remodel: it.remodel }));
    while (copied.length < 4) {
      copied.push({ id: 0, remodel: 0 });
    }
    items.value = scope.value === 'airbase' ? copied.slice(0, 4) : copied.slice(0, 5);
    exItem.value = { id: draft.exItem?.id ?? 0, remodel: draft.exItem?.remodel ?? 0 };
    pickerOpen.value = false;
  },
  { immediate: true },
);

function changeScope(nextScope: ItemPresetScope): void {
  if (scope.value === nextScope) return;
  scope.value = nextScope;
  if (nextScope === 'airbase') {
    while (items.value.length < 4) {
      items.value.push({ id: 0, remodel: 0 });
    }
    items.value = items.value.slice(0, 4);
    exItem.value = { id: 0, remodel: 0 };
  }
}

function getMaster(id: number): ItemMaster | null {
  if (id <= 0) return null;
  return props.masterMap.get(id) ?? null;
}

function itemLabel(master: ItemMaster | null): string {
  if (!master) return t('Fleet.未装備');
  return needTrans.value ? String(t(master.name)) : master.name;
}

function openSlotPicker(idx: number, isExpand = false): void {
  pickerSlotIndex.value = isExpand ? Const.EXPAND_SLOT_INDEX : idx;
  pickerIsExpand.value = isExpand;
  pickerOpen.value = true;
}

function handleEquip(picked: Item): void {
  const master = picked.data;
  const remodel = master.canRemodel ? Math.min(10, Math.max(0, picked.remodel || 0)) : 0;
  if (pickerIsExpand.value) {
    exItem.value = { id: master.id, remodel };
    return;
  }
  const idx = pickerSlotIndex.value;
  if (idx < 0 || idx >= items.value.length) return;
  const next = items.value.slice();
  next[idx] = { id: master.id, remodel };
  items.value = next;
}

function clearSlot(idx: number): void {
  const next = items.value.slice();
  next[idx] = { id: 0, remodel: 0 };
  items.value = next;
}

function clearExSlot(): void {
  exItem.value = { id: 0, remodel: 0 };
}

function stepRemodel(idx: number, delta: -1 | 1): void {
  const current = items.value[idx];
  const master = getMaster(current.id);
  if (!master?.canRemodel) return;
  const nextRemodel = Math.min(10, Math.max(0, current.remodel + delta));
  if (nextRemodel === current.remodel) return;
  const next = items.value.slice();
  next[idx] = { ...current, remodel: nextRemodel };
  items.value = next;
}

function stepExRemodel(delta: -1 | 1): void {
  const master = getMaster(exItem.value.id);
  if (!master?.canRemodel) return;
  const nextRemodel = Math.min(10, Math.max(0, exItem.value.remodel + delta));
  if (nextRemodel === exItem.value.remodel) return;
  exItem.value = { ...exItem.value, remodel: nextRemodel };
}

function moveSlot(idx: number, delta: -1 | 1): void {
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= items.value.length) return;
  const next = items.value.slice();
  const tmp = next[idx];
  next[idx] = next[targetIdx];
  next[targetIdx] = tmp;
  items.value = next;
}

function addSlot(): void {
  if (!canAddSlot.value) return;
  items.value = [...items.value, { id: 0, remodel: 0 }];
}

function removeLastSlot(): void {
  if (scope.value !== 'ship' || items.value.length <= 4) return;
  items.value = items.value.slice(0, items.value.length - 1);
}

function importFromCurrentTarget(): void {
  if (!props.targetPresetBuilder) return;
  const built = props.targetPresetBuilder();
  if (!built) return;
  scope.value = built.scope === 'airbase' ? 'airbase' : 'ship';
  const copied = built.items.map((it) => ({ id: it.id, remodel: it.remodel }));
  while (copied.length < 4) copied.push({ id: 0, remodel: 0 });
  items.value = scope.value === 'airbase' ? copied.slice(0, 4) : copied.slice(0, 5);
  exItem.value = scope.value === 'airbase'
    ? { id: 0, remodel: 0 }
    : { id: built.exItem.id, remodel: built.exItem.remodel };
}

function handleSave(): void {
  if (!props.draft || !canSave.value) return;
  const next = new ItemPreset();
  next.id = props.draft.id;
  next.name = name.value.trim();
  next.scope = scope.value;
  next.pinned = props.draft.pinned ? true : undefined;
  const trimmedMemo = memo.value.trim();
  if (trimmedMemo) next.memo = trimmedMemo;
  next.items = items.value.map((it) => ({
    id: it.id,
    remodel: it.id > 0 ? Math.min(10, Math.max(0, it.remodel)) : 0,
  }));
  next.exItem = scope.value === 'ship' && exItem.value.id > 0
    ? { id: exItem.value.id, remodel: Math.min(10, Math.max(0, exItem.value.remodel)) }
    : { id: 0, remodel: 0 };
  emit('save', next, props.isNew);
  emit('update:open', false);
}

function handleNameKeydown(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return;
  if (event.key === 'Enter' && canSave.value) {
    event.preventDefault();
    handleSave();
  }
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="props.isNew ? t('UI.プリセット新規作成') : t('UI.プリセット編集')"
    class="w-[min(95vw,34rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <!-- Name & Memo -->
      <div class="flex flex-col gap-1.5">
        <label class="text-[11px] font-medium text-text-secondary">{{ t('ItemList.名称') }}</label>
        <UiInput
          v-model="name"
          :placeholder="t('ItemList.名称')"
          maxlength="100"
          class="h-8 text-xs"
          @keydown="handleNameKeydown"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <label class="text-[11px] font-medium text-text-secondary">{{ t('UI.メモ') }}</label>
        <UiInput
          v-model="memo"
          :placeholder="t('UI.メモを入力')"
          maxlength="120"
          class="h-8 text-xs"
        />
      </div>

      <!-- Scope selector + import button -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1 rounded-md bg-subtle/70 p-0.5">
          <button
            type="button"
            class="h-7 cursor-pointer rounded px-2.5 text-xs font-medium transition-colors"
            :class="scope === 'ship' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            @click="changeScope('ship')"
          >
            {{ t('UI.艦娘用') }}
          </button>
          <button
            type="button"
            class="h-7 cursor-pointer rounded px-2.5 text-xs font-medium transition-colors"
            :class="scope === 'airbase' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary hover:text-text-primary'"
            @click="changeScope('airbase')"
          >
            {{ t('UI.基地用') }}
          </button>
        </div>

        <UiButton
          v-if="props.canImportFromTarget && props.targetPresetBuilder"
          variant="secondary"
          size="xs"
          class="h-7 gap-1 text-[11px]"
          @click="importFromCurrentTarget"
        >
          <IconDownloadOutline class="h-3.5 w-3.5" />
          <span>{{ t('UI.現在の装備を取込') }}</span>
        </UiButton>
      </div>

      <!-- Slots -->
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between">
          <span class="text-[11px] font-medium text-text-secondary">{{ t('Fleet.装備') }}</span>
          <div v-if="scope === 'ship'" class="flex items-center gap-1">
            <UiButton
              v-if="items.length > 4"
              variant="ghost"
              size="xs"
              class="h-6 px-1.5 text-[10.5px]"
              @click="removeLastSlot"
            >
              <IconMinus class="h-3 w-3" />
              <span>{{ t('UI.枠削除') }}</span>
            </UiButton>
            <UiButton
              v-if="canAddSlot"
              variant="ghost"
              size="xs"
              class="h-6 px-1.5 text-[10.5px]"
              @click="addSlot"
            >
              <IconPlus class="h-3 w-3" />
              <span>{{ t('UI.枠追加') }}</span>
            </UiButton>
          </div>
        </div>

        <div class="flex flex-col gap-1 rounded-md border border-border-subtle bg-elevated/45 p-2">
          <div
            v-for="(slot, idx) in items"
            :key="idx"
            class="flex items-center gap-1"
          >
            <span class="w-4 shrink-0 text-right text-[10.5px] text-text-muted tabular-nums">{{ idx + 1 }}</span>

            <button
              type="button"
              class="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded border border-border-subtle bg-surface px-2 text-left text-xs transition-colors hover:border-accent/60"
              @click="openSlotPicker(idx, false)"
            >
              <img
                v-if="getMaster(slot.id)?.iconTypeId"
                :src="assetUrl(`img/type/icon${getMaster(slot.id)?.iconTypeId}.png`)"
                alt=""
                draggable="false"
                class="h-4.5 w-4.5 shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate" :class="slot.id > 0 ? 'text-text-primary' : 'text-text-muted'">
                {{ itemLabel(getMaster(slot.id)) }}
              </span>
            </button>

            <div
              v-if="getMaster(slot.id)?.canRemodel"
              class="flex h-8 shrink-0 items-center rounded border border-border-subtle bg-surface"
            >
              <button
                type="button"
                class="flex h-full w-5 cursor-pointer items-center justify-center text-text-muted hover:bg-subtle hover:text-text-primary disabled:opacity-35"
                :disabled="slot.remodel <= 0"
                @click="stepRemodel(idx, -1)"
              >
                <IconMinus class="h-3 w-3" />
              </button>
              <span class="inline-flex w-8 items-center justify-center text-[10.5px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ slot.remodel }}
              </span>
              <button
                type="button"
                class="flex h-full w-5 cursor-pointer items-center justify-center text-text-muted hover:bg-subtle hover:text-text-primary disabled:opacity-35"
                :disabled="slot.remodel >= 10"
                @click="stepRemodel(idx, 1)"
              >
                <IconPlus class="h-3 w-3" />
              </button>
            </div>

            <div class="flex shrink-0 items-center">
              <UiButton
                variant="ghost"
                size="icon"
                class="h-6 w-6 text-text-muted hover:text-text-primary"
                :disabled="idx === 0"
                @click="moveSlot(idx, -1)"
              >
                <IconArrowUp class="h-3 w-3" />
              </UiButton>
              <UiButton
                variant="ghost"
                size="icon"
                class="h-6 w-6 text-text-muted hover:text-text-primary"
                :disabled="idx === items.length - 1"
                @click="moveSlot(idx, 1)"
              >
                <IconArrowDown class="h-3 w-3" />
              </UiButton>
              <UiButton
                variant="ghost"
                size="icon"
                class="h-6 w-6 text-text-muted hover:text-status-danger"
                :disabled="slot.id <= 0"
                @click="clearSlot(idx)"
              >
                <IconClose class="h-3.5 w-3.5" />
              </UiButton>
            </div>
          </div>

          <!-- Expand slot for ship scope -->
          <div v-if="scope === 'ship'" class="mt-1 flex items-center gap-1 border-t border-border-subtle pt-1.5">
            <span class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-accent-soft text-[9.5px] font-bold text-accent">
              {{ t('UI.増') }}
            </span>

            <button
              type="button"
              class="flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded border border-border-subtle bg-surface px-2 text-left text-xs transition-colors hover:border-accent/60"
              @click="openSlotPicker(Const.EXPAND_SLOT_INDEX, true)"
            >
              <img
                v-if="getMaster(exItem.id)?.iconTypeId"
                :src="assetUrl(`img/type/icon${getMaster(exItem.id)?.iconTypeId}.png`)"
                alt=""
                draggable="false"
                class="h-4.5 w-4.5 shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate" :class="exItem.id > 0 ? 'text-text-primary' : 'text-text-muted'">
                {{ itemLabel(getMaster(exItem.id)) }}
              </span>
            </button>

            <div
              v-if="getMaster(exItem.id)?.canRemodel"
              class="flex h-8 shrink-0 items-center rounded border border-border-subtle bg-surface"
            >
              <button
                type="button"
                class="flex h-full w-5 cursor-pointer items-center justify-center text-text-muted hover:bg-subtle hover:text-text-primary disabled:opacity-35"
                :disabled="exItem.remodel <= 0"
                @click="stepExRemodel(-1)"
              >
                <IconMinus class="h-3 w-3" />
              </button>
              <span class="inline-flex w-8 items-center justify-center text-[10.5px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ exItem.remodel }}
              </span>
              <button
                type="button"
                class="flex h-full w-5 cursor-pointer items-center justify-center text-text-muted hover:bg-subtle hover:text-text-primary disabled:opacity-35"
                :disabled="exItem.remodel >= 10"
                @click="stepExRemodel(1)"
              >
                <IconPlus class="h-3 w-3" />
              </button>
            </div>

            <UiButton
              variant="ghost"
              size="icon"
              class="h-6 w-6 text-text-muted hover:text-status-danger"
              :disabled="exItem.id <= 0"
              @click="clearExSlot"
            >
              <IconClose class="h-3.5 w-3.5" />
            </UiButton>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <UiButton variant="secondary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.キャンセル') }}
      </UiButton>
      <UiButton variant="primary" size="sm" :disabled="!canSave" @click="handleSave">
        {{ props.isNew ? t('Common.保存') : t('Common.更新') }}
      </UiButton>
    </template>

    <ItemPickerDialog
      v-model:open="pickerOpen"
      :parent="pickerParent"
      :slot-index="pickerSlotIndex"
      :used-items="[]"
      catalog-mode
      @equip="handleEquip"
    />
  </UiDialog>
</template>
