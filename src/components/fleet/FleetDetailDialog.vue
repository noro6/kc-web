<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type Fleet from '@/classes/fleet/fleet';
import { UiDialog, UiTabs, UiTabsContent, UiTabsList, UiTabsTrigger } from '@/components/ui';
import FleetStatusPanel from './FleetStatusPanel.vue';

interface Props {
  open: boolean;
  fleet: Fleet | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();
const activeTab = ref('status');
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦隊詳細')"
    class="flex h-[84vh] w-[min(96vw,56rem)] max-w-none flex-col overflow-hidden"
    body-class="flex flex-1 flex-col min-h-0 max-h-none overflow-hidden p-2"
    @update:open="(val) => emit('update:open', val)"
  >
    <UiTabs v-model="activeTab" class="flex min-h-0 flex-1 flex-col">
      <UiTabsList class="mb-2 flex shrink-0 flex-wrap gap-0.5 overflow-x-auto">
        <UiTabsTrigger value="status">{{ t('Fleet.艦隊ステータス') }}</UiTabsTrigger>
        <UiTabsTrigger value="stage2">{{ t('Fleet.対空砲火') }}</UiTabsTrigger>
        <UiTabsTrigger value="contact">{{ t('Fleet.触接') }}</UiTabsTrigger>
        <UiTabsTrigger value="night">{{ t('Fleet.夜間航空攻撃') }}</UiTabsTrigger>
        <UiTabsTrigger value="airstrike">{{ t('Fleet.航空戦火力') }}</UiTabsTrigger>
        <UiTabsTrigger value="support">{{ t('Fleet.航空支援火力') }}</UiTabsTrigger>
        <UiTabsTrigger value="asw">{{ t('Fleet.対潜支援火力') }}</UiTabsTrigger>
      </UiTabsList>

      <div v-if="props.fleet" class="min-h-0 flex-1 overflow-y-auto">
        <UiTabsContent value="status">
          <FleetStatusPanel :fleet="props.fleet" />
        </UiTabsContent>
        <UiTabsContent v-for="tab in ['stage2', 'contact', 'night', 'airstrike', 'support', 'asw']" :key="tab" :value="tab">
          <div class="flex h-40 items-center justify-center rounded-md border border-dashed border-border-strong text-xs text-text-muted">
            {{ t('UI.詳細計算パネルはStep2-5で接続予定です。') }}
          </div>
        </UiTabsContent>
      </div>
    </UiTabs>
  </UiDialog>
</template>
