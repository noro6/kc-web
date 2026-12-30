<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBookOpenVariant from '~icons/mdi/book-open-variant';
import IconClose from '~icons/mdi/close';
import Const from '@/classes/const';
import ImportTutorialStepper from '@/components/manager/ImportTutorialStepper.vue';
import ManagerShareUrlSection from '@/components/manager/ManagerShareUrlSection.vue';
import type { ManagerShareContext } from '@/composables/useManagerShare';
import { cn } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { useStockStore } from '@/stores/stock';
import { UiButton, UiCard, UiNumberInput } from '@/components/ui';

interface Props {
  manager: ManagerShareContext;
  initialShowGuide?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  initialShowGuide: false,
});

const emit = defineEmits<{
  openTab: [tab: 'ships' | 'items' | 'share'];
}>();

const { t } = useI18n();
const settingStore = useSettingStore();
const stockStore = useStockStore();

const showHowToDoIt = ref(props.initialShowGuide);
const inputText = ref('');
const includeUnLockedShip = ref(settingStore.setting.isIncludeUnLockShip);
const includeUnLockedItem = ref(settingStore.setting.isIncludeUnLockItem);
const importMinLevel = ref(settingStore.setting.importShipMinLevel || 1);

watch(
  () => props.manager.requestedGuideStep.value,
  (req) => {
    if (req) showHowToDoIt.value = true;
  },
  { immediate: true },
);

watch(
  () => props.initialShowGuide,
  (val) => {
    if (val) showHowToDoIt.value = true;
  },
);

watch(
  () => settingStore.setting,
  (setting) => {
    includeUnLockedShip.value = setting.isIncludeUnLockShip;
    includeUnLockedItem.value = setting.isIncludeUnLockItem;
    importMinLevel.value = setting.importShipMinLevel || 1;
  },
);

watch(
  () => props.manager.shipReflectCount.value,
  (next, prev) => {
    if (next > prev && !showHowToDoIt.value) {
      inputText.value = '';
    }
  },
);

function setIncludeUnLockedShip(value: boolean): void {
  includeUnLockedShip.value = value;
  void settingStore.patchSetting({ isIncludeUnLockShip: value });
}

function setIncludeUnLockedItem(value: boolean): void {
  includeUnLockedItem.value = value;
  void settingStore.patchSetting({ isIncludeUnLockItem: value });
}

function setImportMinLevel(value: number): void {
  const normalized = value > 0 && value <= Const.MAX_LEVEL ? Math.round(value) : 1;
  importMinLevel.value = normalized;
  void settingStore.patchSetting({ importShipMinLevel: normalized });
}

async function handleReadJson(): Promise<void> {
  const result = await props.manager.importFromJson(inputText.value, {
    includeUnLockedShip: includeUnLockedShip.value,
    includeUnLockedItem: includeUnLockedItem.value,
    importMinLevel: importMinLevel.value,
  });
  if (result === 'ship' || result === 'item') {
    inputText.value = '';
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-4 py-2">
    <!-- Guide toggle button -->
    <div>
      <UiButton
        :variant="showHowToDoIt ? 'secondary' : 'primary'"
        size="sm"
        @click="showHowToDoIt = !showHowToDoIt"
      >
        <IconClose v-if="showHowToDoIt" class="h-4 w-4" />
        <IconBookOpenVariant v-else class="h-4 w-4" />
        <span>{{ showHowToDoIt ? t('Database.反映手順を隠す') : t('Database.反映手順を表示') }}</span>
      </UiButton>
    </div>

    <!-- Step-by-step tutorial stepper (includes Share URL as Step 7) -->
    <ImportTutorialStepper
      v-if="showHowToDoIt"
      :manager="props.manager"
      :has-existing-ship-stock="stockStore.shipStock.length > 0"
      :include-un-locked-ship="includeUnLockedShip"
      :include-un-locked-item="includeUnLockedItem"
      :import-min-level="importMinLevel"
      @update:include-un-locked-ship="setIncludeUnLockedShip"
      @update:include-un-locked-item="setIncludeUnLockedItem"
      @update:import-min-level="setImportMinLevel"
      @open-tab="emit('openTab', $event)"
      @close-guide="showHowToDoIt = false"
    />

    <!-- Quick import & Share URL cards (when guide is closed) -->
    <template v-else>
      <UiCard class="space-y-3 p-4">
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div class="space-y-2 rounded-lg border border-border-subtle bg-elevated/60 p-3">
            <p class="text-[11px] font-semibold text-text-secondary">
              {{ t('Database.艦隊データ設定') }}
            </p>
            <div class="flex flex-wrap items-center gap-2.5">
              <div class="inline-flex rounded-md border border-border-strong bg-surface p-0.5">
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    includeUnLockedShip
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="setIncludeUnLockedShip(true)"
                >
                  {{ t('Database.未ロックの艦娘も含める') }}
                </button>
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    !includeUnLockedShip
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="setIncludeUnLockedShip(false)"
                >
                  {{ t('Database.ロック済みの艦娘のみ') }}
                </button>
              </div>
              <label class="inline-flex items-center gap-2 text-xs text-text-secondary">
                <span>{{ t('Database.取込Lv下限') }}</span>
                <UiNumberInput
                  :model-value="importMinLevel"
                  :min="1"
                  :max="Const.MAX_LEVEL"
                  class="h-8 w-24 tabular-nums"
                  @update:model-value="setImportMinLevel"
                />
              </label>
            </div>
          </div>

          <div class="space-y-2 rounded-lg border border-border-subtle bg-elevated/60 p-3">
            <p class="text-[11px] font-semibold text-text-secondary">
              {{ t('Database.装備データ設定') }}
            </p>
            <div class="inline-flex rounded-md border border-border-strong bg-surface p-0.5">
              <button
                type="button"
                :class="cn(
                  'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  includeUnLockedItem
                    ? 'bg-accent text-accent-foreground shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                )"
                @click="setIncludeUnLockedItem(true)"
              >
                {{ t('Database.未ロックの装備も含める') }}
              </button>
              <button
                type="button"
                :class="cn(
                  'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  !includeUnLockedItem
                    ? 'bg-accent text-accent-foreground shadow-xs'
                    : 'text-text-secondary hover:text-text-primary',
                )"
                @click="setIncludeUnLockedItem(false)"
              >
                {{ t('Database.ロック済みの装備のみ') }}
              </button>
            </div>
          </div>
        </div>

        <textarea
          v-model="inputText"
          rows="5"
          spellcheck="false"
          :placeholder="t('Database.反映エリア')"
          class="w-full resize-y rounded-md border border-border-strong bg-elevated px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
        ></textarea>
        <UiButton variant="primary" size="sm" class="w-full" @click="handleReadJson">
          {{ t('Database.反映') }}
        </UiButton>
      </UiCard>

      <UiCard class="p-4">
        <ManagerShareUrlSection :manager="props.manager" />
      </UiCard>
    </template>
  </div>
</template>
