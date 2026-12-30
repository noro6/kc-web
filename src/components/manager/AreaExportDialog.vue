<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCamera from '~icons/mdi/camera';
import IconCheck from '~icons/mdi/check';
import IconContentCopy from '~icons/mdi/content-copy';
import Convert from '@/classes/convert';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { AreaTagMemo } from '@/classes/siteSetting';
import { captureElement } from '@/lib/captureElement';
import {
  formatAreaTagsAsMarkdown,
  formatAreaTagsAsText,
  type AreaBoardGroup,
} from '@/lib/shipAreaManagerHelper';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';
import {
  UiButton,
  UiDialog,
  UiSwitch,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';
import AreaCaptureSheet from './AreaCaptureSheet.vue';

interface Props {
  open: boolean;
  groups: readonly AreaBoardGroup[];
  memoMap: ReadonlyMap<number, AreaTagMemo>;
  getShipName: (ship: ShipMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();
const settingStore = useSettingStore();
const uiStore = useUiStore();

const includeEmptyAreas = ref(false);
const includeMemos = ref(true);
const formatTab = ref<'text' | 'markdown'>('text');
const capturing = ref(false);
const copied = ref(false);
const captureWrapperRef = ref<HTMLElement | null>(null);
let copyTimer: number | undefined;
let isUnmounted = false;

onBeforeUnmount(() => {
  isUnmounted = true;
  window.clearTimeout(copyTimer);
});

const exportOptions = computed(() => ({
  includeEmptyAreas: includeEmptyAreas.value,
  includeMemos: includeMemos.value,
}));

const exportLabels = computed(() => ({
  areaPrefix: String(t('UI.札')),
  emptyText: String(t('UI.配備中の艦娘なし')),
  shipCountUnit: String(t('UI.隻')),
}));

const formattedText = computed(() =>
  formatAreaTagsAsText(
    props.groups,
    props.memoMap,
    exportOptions.value,
    props.getShipName,
    (key) => String(t(`SType.${key}`)),
    exportLabels.value,
  ),
);

const formattedMarkdown = computed(() =>
  formatAreaTagsAsMarkdown(
    props.groups,
    props.memoMap,
    exportOptions.value,
    props.getShipName,
    (key) => String(t(`SType.${key}`)),
    exportLabels.value,
  ),
);

const activeOutput = computed(() => (
  formatTab.value === 'markdown' ? formattedMarkdown.value : formattedText.value
));

const hasCaptureTargets = computed(() => (
  includeEmptyAreas.value
    ? props.groups.length > 0
    : props.groups.some((g) => g.totalCount > 0)
));

function waitForImages(root: HTMLElement, timeoutMs = 3000): Promise<void> {
  const imgs = Array.from(root.querySelectorAll('img')).filter((img) => !img.complete);
  if (!imgs.length) return Promise.resolve();
  return new Promise((resolve) => {
    let remaining = imgs.length;
    const timer = window.setTimeout(resolve, timeoutMs);
    const done = (): void => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearTimeout(timer);
        resolve();
      }
    };
    for (let i = 0; i < imgs.length; i += 1) {
      imgs[i].addEventListener('load', done, { once: true });
      imgs[i].addEventListener('error', done, { once: true });
    }
  });
}

async function copyOutput(): Promise<void> {
  if (!activeOutput.value) return;
  try {
    await navigator.clipboard.writeText(activeOutput.value);
    if (isUnmounted) return;
    copied.value = true;
    uiStore.notify(String(t('UI.コピーしました')), 'success', 2000);
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      if (!isUnmounted) copied.value = false;
    }, 1800);
  } catch {
    if (!isUnmounted) {
      uiStore.notify(String(t('UI.コピーに失敗しました')), 'error');
    }
  }
}

async function saveCaptureImage(): Promise<void> {
  if (capturing.value || !hasCaptureTargets.value) return;
  capturing.value = true;
  try {
    await nextTick();
    if (isUnmounted) return;
    const target = captureWrapperRef.value?.firstElementChild as HTMLElement | null;
    if (!target) {
      uiStore.notify(String(t('UI.画像保存に失敗しました')), 'error');
      return;
    }
    await waitForImages(target);
    if (isUnmounted) return;
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    if (isUnmounted) return;
    const canvas = await captureElement(target, { scale: 1, scrollX: 0, scrollY: 0 });
    if (isUnmounted) return;
    const isPng = settingStore.setting.imageType === 'png';
    const link = document.createElement('a');
    link.href = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg');
    link.download = `area_tag_${Convert.formatDate(new Date(), 'yyyyMMdd-HHmmss')}.${isPng ? 'png' : 'jpg'}`;
    link.click();
    uiStore.notify(String(t('UI.画像を保存しました')), 'success', 2500);
  } catch (error) {
    console.error(error);
    if (!isUnmounted) {
      uiStore.notify(String(t('UI.画像保存に失敗しました')), 'error');
    }
  } finally {
    if (!isUnmounted) {
      capturing.value = false;
    }
  }
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="String(t('UI.出力・共有'))"
    class="w-[min(94vw,42rem)]"
    @update:open="emit('update:open', $event)"
  >
    <div class="space-y-4 text-xs">
      <!-- Common options -->
      <div class="flex flex-wrap items-center gap-4 rounded-lg border border-border-subtle bg-subtle/40 px-3 py-2">
        <UiSwitch v-model="includeEmptyAreas" :label="String(t('UI.空の札を含める'))" />
        <UiSwitch v-model="includeMemos" :label="String(t('UI.札名・メモを含める'))" />
      </div>

      <!-- Image export section -->
      <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface p-3">
        <div>
          <div class="font-semibold text-text-primary">{{ t('Common.スクリーンショットを保存') }}</div>
          <p class="mt-0.5 text-[11px] text-text-secondary">
            {{ t('UI.札画像保存説明') }}
          </p>
        </div>
        <UiButton variant="primary" size="sm" :disabled="capturing || !hasCaptureTargets" @click="saveCaptureImage">
          <IconCamera class="h-4 w-4" />
          <span>{{ capturing ? t('UI.生成中') : t('UI.画像を保存') }}</span>
        </UiButton>
      </div>

      <!-- Text / Markdown export -->
      <UiTabs v-model="formatTab" class="gap-2">
        <div class="flex items-center justify-between gap-2">
          <UiTabsList>
            <UiTabsTrigger value="text">{{ t('UI.プレーンテキスト') }}</UiTabsTrigger>
            <UiTabsTrigger value="markdown">Markdown</UiTabsTrigger>
          </UiTabsList>
          <UiButton variant="outline" size="xs" :disabled="!activeOutput" @click="copyOutput">
            <IconCheck v-if="copied" class="h-3.5 w-3.5 text-status-success" />
            <IconContentCopy v-else class="h-3.5 w-3.5" />
            <span>{{ copied ? t('UI.コピーしました') : t('UI.コピー') }}</span>
          </UiButton>
        </div>

        <UiTabsContent value="text">
          <textarea
            readonly
            :value="formattedText"
            rows="10"
            class="w-full resize-y rounded-lg border border-border-subtle bg-elevated p-2.5 text-[11px] leading-relaxed text-text-primary focus:outline-none"
          ></textarea>
        </UiTabsContent>

        <UiTabsContent value="markdown">
          <textarea
            readonly
            :value="formattedMarkdown"
            rows="10"
            class="w-full resize-y rounded-lg border border-border-subtle bg-elevated p-2.5 text-[11px] leading-relaxed text-text-primary focus:outline-none"
          ></textarea>
        </UiTabsContent>
      </UiTabs>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>

  <!-- Off-screen capture sheet rendered only during capture -->
  <Teleport to="body">
    <div
      v-if="capturing"
      ref="captureWrapperRef"
      class="pointer-events-none fixed top-0 -left-[20000px] z-[-1]"
    >
      <AreaCaptureSheet
        :groups="props.groups"
        :memo-map="props.memoMap"
        :include-empty-areas="includeEmptyAreas"
        :include-memos="includeMemos"
        :get-ship-name="props.getShipName"
      />
    </div>
  </Teleport>
</template>
