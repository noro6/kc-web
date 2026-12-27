<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import IconMenu from '~icons/mdi/menu';
import IconCloseCircle from '~icons/mdi/close-circle';
import IconCogOutline from '~icons/mdi/cog-outline';
import IconContentSaveOutline from '~icons/mdi/content-save-outline';
import IconContentDuplicate from '~icons/mdi/content-duplicate';
import IconUndoVariant from '~icons/mdi/undo-variant';
import IconRedoVariant from '~icons/mdi/redo-variant';
import IconDatabaseCog from '~icons/mdi/database-cog';
import IconGiftOpen from '~icons/mdi/gift-open';
import IconGithub from '~icons/mdi/github';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';
import { UiBadge, UiButton, UiTooltip } from '@/components/ui';

const emit = defineEmits<{
  'toggle-sidebar': [];
}>();

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

const multipurposeText = ref('');

const isAirCalcPage = computed(() => route.path === '/aircalc');
const isManagerPage = computed(() => route.path === '/manager');
const isExtraPage = computed(() => route.path === '/extra');
const multipurposePlaceholder = computed(
  () => `${t('Home.デッキビルダー形式データ')}:{version:4,hqlv:120,f1:{s1:...`,
);

function goTo(path: string): void {
  if (route.path === path) return;
  void router.push(path);
}

async function handleSave(): Promise<void> {
  if (!isAirCalcPage.value) return;
  const mainDeck = saveDataStore.mainDeck;
  if (!mainDeck) return;
  if (mainDeck.isUnsaved) {
    ui.renameDialogState = { mode: 'save', deckId: mainDeck.id };
    return;
  }
  const saved = await saveDataStore.saveCurrentDeck();
  if (saved) {
    ui.notify(t('Home.保存しました。'), 'success');
  }
}

function handleSaveAs(): void {
  if (!isAirCalcPage.value) return;
  const mainDeck = saveDataStore.mainDeck;
  if (!mainDeck || mainDeck.isUnsaved) return;
  ui.renameDialogState = { mode: 'save-as', deckId: mainDeck.id };
}

async function handleUndo(): Promise<void> {
  if (!isAirCalcPage.value || !saveDataStore.canUndo) return;
  await airCalcStore.undo();
}

async function handleRedo(): Promise<void> {
  if (!isAirCalcPage.value || !saveDataStore.canRedo) return;
  await airCalcStore.redo();
}

function handleMultipurposeKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter') {
    event.preventDefault();
  }
}

function clearMultipurposeText(): void {
  multipurposeText.value = '';
}
</script>

<template>
  <header class="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-1 border-b border-border-subtle bg-sidebar/95 px-2 backdrop-blur-sm sm:gap-1.5 sm:px-2.5">
    <div class="flex shrink-0 items-center gap-0.5">
      <UiButton variant="ghost" size="icon" :aria-label="t('UI.サイドバー切替')" @click="emit('toggle-sidebar')">
        <IconMenu class="h-4 w-4" />
      </UiButton>

      <div class="flex min-w-0 shrink items-center gap-1.5 pl-0.5">
        <UiTooltip text="GitHub" side="bottom">
          <a
            href="https://github.com/noro6/kc-web/"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
            aria-label="GitHub"
          >
            <IconGithub class="h-4 w-4" />
          </a>
        </UiTooltip>
        <RouterLink to="/" class="flex min-w-0 shrink items-center rounded-md px-1 py-0.5 transition-opacity hover:opacity-85">
          <span class="truncate text-sm font-semibold tracking-tight text-text-primary">{{ t('Common.制空権シミュレータ') }}</span>
        </RouterLink>
        <UiTooltip :text="t('Home.更新履歴')" side="bottom">
          <button
            type="button"
            class="hidden shrink-0 cursor-pointer items-center rounded-full border border-accent/40 bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent tabular-nums transition-colors hover:border-accent hover:bg-accent hover:text-accent-foreground sm:inline-flex"
            :aria-label="t('Home.更新履歴')"
            @click="ui.openReleaseNoteHistory(masterStore.siteVersion)"
          >
            v{{ masterStore.siteVersion }}
          </button>
        </UiTooltip>
      </div>
    </div>

    <div class="hidden shrink-0 items-center gap-0.5 sm:flex">
      <UiTooltip :text="isAirCalcPage && saveDataStore.mainDeck ? `${t('Common.保存')}: ${saveDataStore.mainDeck.name}` : t('Common.保存')" side="bottom">
        <UiButton
          variant="ghost"
          size="sm"
          class="hidden md:inline-flex"
          :disabled="!isAirCalcPage || !saveDataStore.mainDeck"
          @click="handleSave"
        >
          <IconContentSaveOutline class="h-3.5 w-3.5" />
          <span>{{ t('Common.保存') }}</span>
          <span v-if="isAirCalcPage && saveDataStore.isMainDeckEdited" class="h-1.5 w-1.5 rounded-full bg-warning"></span>
        </UiButton>
      </UiTooltip>
      <UiTooltip :text="t('Common.保存')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          class="md:hidden"
          :aria-label="t('Common.保存')"
          :disabled="!isAirCalcPage || !saveDataStore.mainDeck"
          @click="handleSave"
        >
          <IconContentSaveOutline class="h-4 w-4" />
        </UiButton>
      </UiTooltip>

      <UiTooltip :text="t('Common.別名保存')" side="bottom">
        <UiButton
          variant="ghost"
          size="sm"
          class="hidden lg:inline-flex"
          :disabled="!isAirCalcPage || !saveDataStore.mainDeck || saveDataStore.mainDeck.isUnsaved"
          @click="handleSaveAs"
        >
          <IconContentDuplicate class="h-3.5 w-3.5" />
          <span>{{ t('Common.別名保存') }}</span>
        </UiButton>
      </UiTooltip>
      <UiTooltip :text="t('Common.別名保存')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          class="lg:hidden"
          :aria-label="t('Common.別名保存')"
          :disabled="!isAirCalcPage || !saveDataStore.mainDeck || saveDataStore.mainDeck.isUnsaved"
          @click="handleSaveAs"
        >
          <IconContentDuplicate class="h-4 w-4" />
        </UiButton>
      </UiTooltip>

      <UiTooltip :text="t('Common.元に戻す')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          :aria-label="t('Common.元に戻す')"
          :disabled="!isAirCalcPage || !saveDataStore.canUndo"
          @click="handleUndo"
        >
          <IconUndoVariant class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
      <UiTooltip :text="t('Common.やり直す')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          :aria-label="t('Common.やり直す')"
          :disabled="!isAirCalcPage || !saveDataStore.canRedo"
          @click="handleRedo"
        >
          <IconRedoVariant class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
    </div>

    <div class="relative mx-0.5 flex min-w-0 flex-1 items-center">
      <textarea
        id="multipurpose-textarea"
        v-model="multipurposeText"
        rows="1"
        spellcheck="false"
        class="block h-7 w-full resize-none overflow-hidden rounded-md border border-border-strong bg-elevated py-1 pr-7 pl-2.5 text-xs leading-5 text-text-primary placeholder:truncate placeholder:text-text-muted transition-colors focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
        :placeholder="multipurposePlaceholder"
        :aria-label="t('Home.デッキビルダー形式データ')"
        @keydown="handleMultipurposeKeydown"
      ></textarea>
      <button
        v-if="multipurposeText"
        type="button"
        class="absolute top-1/2 right-1 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
        :aria-label="t('Common.リセット')"
        @click="clearMultipurposeText"
      >
        <IconCloseCircle class="h-3.5 w-3.5" />
      </button>
    </div>

    <UiBadge v-if="!masterStore.completed && masterStore.loading" variant="info" size="xs" class="hidden shrink-0 lg:inline-flex">
      {{ t('Common.マスターデータ読込中') }}
    </UiBadge>

    <div class="flex shrink-0 items-center gap-0.5">
      <UiTooltip :text="t('Home.艦娘 / 装備管理')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          class="hidden sm:inline-flex"
          :aria-label="t('Home.艦娘 / 装備管理')"
          :disabled="isManagerPage"
          @click="goTo('/manager')"
        >
          <IconDatabaseCog class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
      <UiTooltip :text="t('Home.おまけ')" side="bottom">
        <UiButton
          variant="ghost"
          size="icon"
          class="hidden sm:inline-flex"
          :aria-label="t('Home.おまけ')"
          :disabled="isExtraPage"
          @click="goTo('/extra')"
        >
          <IconGiftOpen class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
      <UiTooltip :text="t('Common.サイト設定')" side="bottom">
        <UiButton variant="ghost" size="icon" :aria-label="t('Common.サイト設定')" @click="ui.settingsDrawerOpen = true">
          <IconCogOutline class="h-4 w-4" />
        </UiButton>
      </UiTooltip>
    </div>
  </header>
</template>
