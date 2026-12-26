<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAirCalcStore } from '@/stores/airCalc';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog, UiSwitch } from '@/components/ui';

const open = defineModel<boolean>('open', { default: false });

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const stockStore = useStockStore();
const ui = useUiStore();

const ignoreItem = ref(false);
const altMode = ref(0);

const disabledSync = computed(() =>
  !stockStore.itemStock.length || !stockStore.shipStock.length,
);

async function execute(): Promise<void> {
  if (disabledSync.value) return;
  const ok = await airCalcStore.syncWithStock({
    altMode: altMode.value,
    ignoreItem: ignoreItem.value,
  });
  if (ok) {
    ui.notify(t('UI.艦隊反映データを適用しました。'), 'success');
    open.value = false;
  }
}
</script>

<template>
  <UiDialog
    v-model:open="open"
    :title="t('UI.艦隊反映データで置換')"
    max-width="520px"
  >
    <div class="flex flex-col gap-4 text-xs text-text-primary">
      <p class="leading-relaxed text-text-secondary">
        {{ t('Fleet.配備されているすべての艦娘と装備を、') }}
        <RouterLink to="/manager" class="text-accent underline hover:opacity-80" @click="open = false">
          {{ t('Home.艦娘 / 装備管理') }}
        </RouterLink>
        {{ t('Fleet.で登録されている在籍、所持情報をもとに、なるべくいい感じになるように置き換えます。') }}
      </p>

      <UiSwitch v-model="ignoreItem" :label="t('UI.装備を据え置く')" />

      <div class="flex flex-col gap-2">
        <div class="text-text-secondary">{{ t('Fleet.存在しない艦娘、装備の置換方法を選択してください。') }}</div>
        <div class="flex flex-col gap-1.5">
          <label class="flex cursor-pointer items-center gap-2 rounded border border-border-subtle bg-elevated px-2.5 py-1.5">
            <input v-model="altMode" type="radio" :value="0" class="accent-accent" />
            <span>{{ t('Fleet.そのままにする') }}</span>
          </label>
          <label class="flex cursor-pointer items-center gap-2 rounded border border-border-subtle bg-elevated px-2.5 py-1.5">
            <input v-model="altMode" type="radio" :value="1" class="accent-accent" />
            <span>{{ t('Fleet.はずす') }}</span>
          </label>
        </div>
      </div>

      <div
        v-if="disabledSync"
        class="rounded-md border border-status-danger/40 bg-status-danger-soft px-3 py-2 text-[11px] text-status-danger"
      >
        {{ t('Fleet.この機能を使う場合は、まず艦隊反映を行ってください。') }}
      </div>
    </div>

    <template #footer>
      <UiButton variant="secondary" size="sm" @click="open = false">
        {{ t('Common.戻る') }}
      </UiButton>
      <UiButton variant="primary" size="sm" :disabled="disabledSync" @click="execute">
        {{ t('Common.実行') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
