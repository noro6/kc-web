<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconMinus from '~icons/mdi/minus';
import IconTextBoxOutline from '~icons/mdi/text-box-outline';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiCard, UiTooltip } from '@/components/ui';

interface Props {
  showMinimize?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  showMinimize: false,
});

const emit = defineEmits<{
  minimize: [];
}>();

const { t } = useI18n();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

const textareaRef = ref<HTMLTextAreaElement | null>(null);
const draft = ref(saveDataStore.mainDeck?.remarks ?? '');

let isUnmounted = false;
let resizeObserver: ResizeObserver | null = null;
let lastWidth = -1;

function adjustHeight(): void {
  const el = textareaRef.value;
  if (!el) return;
  const prevScrollX = window.scrollX;
  const prevScrollY = window.scrollY;
  el.style.height = 'auto';
  const cs = window.getComputedStyle(el);
  const borderY = (Number.parseFloat(cs.borderTopWidth) || 0) + (Number.parseFloat(cs.borderBottomWidth) || 0);
  el.style.height = `${Math.ceil(el.scrollHeight + borderY)}px`;
  if (window.scrollX !== prevScrollX || window.scrollY !== prevScrollY) {
    window.scrollTo(prevScrollX, prevScrollY);
  }
}

watch(
  () => [saveDataStore.mainDeckId, saveDataStore.mainDeck?.remarks] as const,
  ([, remarks]) => {
    draft.value = remarks ?? '';
  },
);

watch(
  draft,
  () => {
    adjustHeight();
  },
  { flush: 'post' },
);

onMounted(() => {
  adjustHeight();
  void nextTick(adjustHeight);
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      if (!isUnmounted) adjustHeight();
    });
  }
  const el = textareaRef.value;
  if (el && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const width = entry.contentRect.width;
      if (Math.abs(width - lastWidth) > 0.5) {
        lastWidth = width;
        adjustHeight();
      }
    });
    resizeObserver.observe(el);
  }
});

onBeforeUnmount(() => {
  isUnmounted = true;
  resizeObserver?.disconnect();
  resizeObserver = null;
});

async function commitRemarks(): Promise<void> {
  const deck = saveDataStore.mainDeck;
  if (!deck) return;
  if (draft.value === (deck.remarks ?? '')) return;
  await saveDataStore.updateDeckMeta(deck.id, { remarks: draft.value });
}

async function handleKeydown(event: KeyboardEvent): Promise<void> {
  if (event.ctrlKey && event.code === 'KeyS') {
    event.preventDefault();
    event.stopPropagation();
    await commitRemarks();
    const mainDeck = saveDataStore.mainDeck;
    if (!mainDeck) return;
    if (mainDeck.isUnsaved) {
      ui.renameDialogState = { mode: 'save', deckId: mainDeck.id };
      return;
    }
    const saved = await saveDataStore.saveCurrentDeck();
    if (saved) ui.notify(t('Home.保存しました。'), 'success');
  }
}
</script>

<template>
  <UiCard compact>
    <template #header>
      <div class="flex items-center gap-1.5">
        <IconTextBoxOutline class="h-3.5 w-3.5 text-accent" />
        <h3 class="text-xs font-semibold text-text-primary">{{ t('Home.補足情報') }}</h3>
      </div>
    </template>
    <template #actions>
      <UiTooltip v-if="props.showMinimize" :text="t('Common.最小化')" side="bottom">
        <UiButton variant="ghost" size="icon" @click="emit('minimize')">
          <IconMinus class="h-3.5 w-3.5" />
        </UiButton>
      </UiTooltip>
    </template>

    <textarea
      ref="textareaRef"
      v-model="draft"
      rows="2"
      class="block w-full resize-none overflow-hidden rounded-md border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs leading-relaxed text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
      :placeholder="t('UI.編成のメモを入力')"
      @input="adjustHeight"
      @blur="commitRemarks"
      @keydown="handleKeydown"
    ></textarea>
  </UiCard>
</template>
