<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconStar from '~icons/mdi/star';
import Airbase from '@/classes/airbase/airbase';
import AirbaseInfo from '@/classes/airbase/airbaseInfo';
import Const from '@/classes/const';
import type { ItemBuilder } from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiDialog, UiInput, UiSlider, UiTooltip } from '@/components/ui';

interface Props {
  open: boolean;
  airbaseInfo: AirbaseInfo;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  update: [next: AirbaseInfo];
}>();

const { t, locale } = useI18n();

const targets = ref<boolean[]>([true, true, true]);
const slotValue = ref(18);
const slotChanged = ref(false);

const isJapanese = computed(() => locale.value === 'ja');
const isTargetAll = computed(() => targets.value.every(Boolean));

const slotInput = computed({
  get: () => String(slotValue.value),
  set: (raw: string) => {
    const num = Number(raw);
    if (Number.isFinite(num)) {
      slotValue.value = Math.max(0, Math.min(18, Math.floor(num)));
      slotChanged.value = true;
    }
  },
});

const slotPresets = [
  { value: 1, tone: 'text-status-danger border-status-danger/50 hover:bg-status-danger-soft', hint: '制空権喪失において、stage1被撃墜数が0となる最大機数' },
  { value: 2, tone: 'text-orange-500 border-orange-500/50 hover:bg-orange-500/10', hint: '航空劣勢において、stage1被撃墜数が0となる最大機数' },
  { value: 3, tone: 'text-status-warning border-status-warning/50 hover:bg-status-warning-soft', hint: '航空拮抗において、stage1被撃墜数が0となる最大機数' },
  { value: 5, tone: 'text-lime-600 dark:text-lime-400 border-lime-500/50 hover:bg-lime-500/10', hint: '航空優勢において、stage1被撃墜数が0となる最大機数' },
  { value: 17, tone: 'text-status-success border-status-success/50 hover:bg-status-success-soft', hint: '制空権確保において、stage1被撃墜数が0となる最大機数' },
  { value: 18, tone: 'text-text-primary border-border-strong hover:bg-subtle', hint: '' },
];

watch(
  () => props.open,
  (open) => {
    if (open) {
      slotChanged.value = false;
    }
  },
);

function toggleAll(): void {
  const next = !isTargetAll.value;
  targets.value = [next, next, next];
}

function toggleOne(idx: number): void {
  const next = targets.value.slice();
  next[idx] = !next[idx];
  targets.value = next;
}

function applyBulk(builder: ItemBuilder, onlyFighter = false): void {
  const nextAirbases = props.airbaseInfo.airbases.map((ab, idx) => {
    if (!targets.value[idx]) return ab;
    // bulkUpdateAllItem は this.items を破壊的に更新するため必ずコピーを渡す
    const cloned = new Airbase({ airbase: ab, items: ab.items.slice() });
    return cloned.bulkUpdateAllItem(builder, onlyFighter);
  });
  emit('update', new AirbaseInfo({ info: props.airbaseInfo, airbases: nextAirbases }));
}

function setLevel(idx: number): void {
  applyBulk({ level: Const.PROF_LEVEL_BORDER[idx] });
}

function setMaxLevelOnlyFighter(): void {
  applyBulk({ level: 120 }, true);
}

function setRemodel(remodel: number): void {
  applyBulk({ remodel });
}

function setSlot(val: number): void {
  slotValue.value = val;
  slotChanged.value = false;
  applyBulk({ slot: val });
}

function handleClose(): void {
  if (slotChanged.value) {
    applyBulk({ slot: slotValue.value });
    slotChanged.value = false;
  }
  emit('update:open', false);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.一括設定')"
    class="w-[min(95vw,40rem)]"
    @update:open="(val) => { if (!val) handleClose(); }"
  >
    <div class="flex flex-col gap-4">
      <!-- Targets -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.適用対象') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <p class="text-[11px] text-text-muted">{{ t('Common.選択されている航空隊に対し、下記の設定を適用します。') }}</p>
        <div class="flex flex-wrap gap-3 text-xs">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="isTargetAll" class="accent-accent" @change="toggleAll" />
            <span>{{ t('Airbase.全航空隊') }}</span>
          </label>
          <label
            v-for="idx in 3"
            :key="idx"
            class="inline-flex cursor-pointer items-center gap-1.5"
          >
            <input type="checkbox" :checked="targets[idx - 1]" class="accent-accent" @change="toggleOne(idx - 1)" />
            <span>{{ t('Airbase.第x基地航空隊', { number: idx }) }}</span>
          </label>
        </div>
      </section>

      <!-- Proficiency -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.熟練度') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="lv in 9"
            :key="lv - 1"
            type="button"
            class="flex h-10 w-9 cursor-pointer flex-col items-center justify-center rounded-md border border-border-subtle bg-elevated transition-colors hover:border-accent hover:bg-accent-soft"
            @click="setLevel(lv - 1)"
          >
            <img :src="assetUrl(`img/util/prof${lv - 1}.png`)" alt="" class="h-5 w-4 object-contain" />
            <span class="text-[9px] font-bold leading-none text-text-primary tabular-nums">
              {{ Const.PROF_LEVEL_BORDER[lv - 1] }}
            </span>
          </button>
          <UiButton variant="secondary" size="sm" class="ml-auto text-xs" @click="setMaxLevelOnlyFighter">
            {{ t('Common.戦闘機のみ最大') }}
          </UiButton>
        </div>
      </section>

      <!-- Remodel -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.改修値') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-6 gap-1 sm:grid-cols-11">
          <button
            v-for="r in 11"
            :key="r - 1"
            type="button"
            class="inline-flex h-8 cursor-pointer items-center justify-center gap-0.5 rounded-md border border-border-subtle bg-elevated text-xs font-medium text-remodel transition-colors hover:border-accent hover:bg-accent-soft tabular-nums"
            @click="setRemodel(r - 1)"
          >
            <IconStar class="h-3 w-3" />
            <span>{{ r - 1 }}</span>
          </button>
        </div>
      </section>

      <!-- Slot count -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.艦載機搭載数') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex items-center gap-3">
          <UiSlider
            :model-value="[slotValue]"
            :min="0"
            :max="18"
            class="flex-1"
            @update:model-value="(val) => { slotValue = val[0] ?? 0; slotChanged = true; }"
          />
          <UiInput
            v-model="slotInput"
            type="number"
            :min="0"
            :max="18"
            class="h-8 w-20 text-right text-xs tabular-nums"
            @keydown.enter="setSlot(slotValue)"
          />
        </div>
        <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <UiTooltip
            v-for="preset in slotPresets"
            :key="preset.value"
            :disabled="!isJapanese || !preset.hint"
            :text="preset.hint"
            side="bottom"
          >
            <button
              type="button"
              class="h-8 w-full cursor-pointer rounded-md border bg-elevated text-xs font-medium transition-colors tabular-nums"
              :class="preset.tone"
              @click="setSlot(preset.value)"
            >
              {{ t('ItemList.x機', { number: preset.value }) }}
            </button>
          </UiTooltip>
        </div>
      </section>
    </div>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="handleClose">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
