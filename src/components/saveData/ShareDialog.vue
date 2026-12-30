<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAccountGroup from '~icons/mdi/account-group';
import IconAnchor from '~icons/mdi/anchor';
import IconCardsOutline from '~icons/mdi/cards-outline';
import IconCheck from '~icons/mdi/check';
import IconCompassOutline from '~icons/mdi/compass-outline';
import IconContentCopy from '~icons/mdi/content-copy';
import IconLinkVariant from '~icons/mdi/link-variant';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconTwitter from '~icons/mdi/twitter';
import IconUpload from '~icons/mdi/upload';
import IconWeb from '~icons/mdi/web';
import type CalcManager from '@/classes/calcManager';
import DeckShare from '@/classes/saveData/deckShare';
import SaveData from '@/classes/saveData/saveData';
import UploadSaveDataDialog from '@/components/saveData/UploadSaveDataDialog.vue';
import { UiButton, UiDialog, UiInput, UiSwitch } from '@/components/ui';
import {
  buildExternalToolUrls,
  buildShareUrlManagerString,
} from '@/lib/shareHelper';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

const includeRemarks = ref(true);
const loadingURL = ref(false);
const loadingTwitter = ref(false);
const createdURL = ref('');
const lastShareKey = ref('');
const lastShareURL = ref('');
const copiedURL = ref(false);
const copiedDeck = ref(false);
const uploadOpen = ref(false);

const mainDeck = computed(() => saveDataStore.mainDeck);

const activeManager = computed<CalcManager | undefined>(() => {
  void airCalcStore.calcRevision;
  const deck = mainDeck.value;
  if (!deck) return undefined;
  if (airCalcStore.loadedDeckId === deck.id) {
    return airCalcStore.calcManager;
  }
  if (deck.manager && masterStore.completed) {
    try {
      return SaveData.loadSaveDataManagerString(
        deck.manager,
        masterStore.items,
        masterStore.ships,
        masterStore.enemies,
      );
    } catch (error) {
      console.error(error);
    }
  }
  return undefined;
});

const externalUrls = computed(() => {
  if (!ui.shareDialogOpen || !activeManager.value) {
    return { deckBuilder: '', jervisUrl: '', compassUrl: '' };
  }
  return buildExternalToolUrls(activeManager.value, masterStore.cellInfos);
});

watch(
  () => ui.shareDialogOpen,
  (isOpen) => {
    if (isOpen) {
      createdURL.value = '';
      includeRemarks.value = true;
      copiedURL.value = false;
      copiedDeck.value = false;
    } else {
      uploadOpen.value = false;
    }
  },
);

watch(includeRemarks, () => {
  // 表示中の URL は切替前の設定で発行したものなので作り直す
  createdURL.value = '';
  copiedURL.value = false;
});

async function createShareURL(): Promise<string> {
  const deck = mainDeck.value;
  const manager = activeManager.value;
  if (!deck || !manager) return '';

  const remarks = includeRemarks.value ? (deck.remarks ?? '') : '';
  if (remarks.length > DeckShare.MAX_REMARKS_LENGTH) {
    ui.notify(t('Home.補足情報が長すぎるため共有できません。'), 'error');
    return '';
  }

  const content = {
    name: deck.name,
    remarks,
    manager: buildShareUrlManagerString(manager),
  };
  const key = JSON.stringify(content);
  if (key === lastShareKey.value && lastShareURL.value) {
    return lastShareURL.value;
  }

  const result = await DeckShare.create(content);
  if (result.ok) {
    lastShareKey.value = key;
    lastShareURL.value = result.data;
    return result.data;
  }

  if (result.status === 413) {
    ui.notify(t('Home.補足情報が長すぎるため共有できません。'), 'error');
  } else if (result.status === 429) {
    ui.notify(t('Home.しばらく待ってから再度お試しください。'), 'warning');
  } else {
    ui.notify(t('Home.共有URLの生成に失敗しました。'), 'error');
  }
  return '';
}

async function handleCreateURL(): Promise<void> {
  if (loadingURL.value) return;
  loadingURL.value = true;
  try {
    const url = await createShareURL();
    if (url) {
      createdURL.value = url;
      copiedURL.value = false;
    }
  } finally {
    loadingURL.value = false;
  }
}

async function handleShareTwitter(): Promise<void> {
  if (loadingTwitter.value) return;
  loadingTwitter.value = true;
  try {
    const url = await createShareURL();
    if (url) {
      window.open(
        `https://twitter.com/share?url=${encodeURIComponent(url)}`,
        '_blank',
        'noopener,noreferrer',
      );
    }
  } finally {
    loadingTwitter.value = false;
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

async function handleCopyURL(): Promise<void> {
  if (await copyToClipboard(createdURL.value)) {
    copiedURL.value = true;
    ui.notify(t('Common.コピーされました。'), 'success');
  }
}

async function handleCopyDeckBuilder(): Promise<void> {
  if (await copyToClipboard(externalUrls.value.deckBuilder)) {
    copiedDeck.value = true;
    ui.notify(t('Common.コピーされました。'), 'success');
  }
}
</script>

<template>
  <UiDialog
    v-model:open="ui.shareDialogOpen"
    :title="t('Common.編成共有')"
    class="w-[min(94vw,32rem)]"
  >
    <div class="flex flex-col gap-3">
      <!-- 共有URL -->
      <section class="flex flex-col gap-2.5 rounded-lg border border-accent/40 bg-accent-soft/25 p-3">
        <div>
          <h3 class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            <IconLinkVariant class="h-4 w-4 text-accent" />
            <span>{{ t('SaveData.共有URL') }}</span>
          </h3>
          <p class="mt-0.5 text-[11px] text-text-secondary">
            {{ t('SaveData.このサイトで編成を開けるURLを発行します。') }}
          </p>
        </div>

        <UiSwitch v-model="includeRemarks" :label="t('SaveData.補足情報を含める')" />

        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <UiButton
            variant="primary"
            size="sm"
            class="justify-center"
            :disabled="loadingURL || !activeManager"
            @click="handleCreateURL"
          >
            <IconWeb class="h-3.5 w-3.5" />
            <span>{{ t('SaveData.共有URLを生成') }}</span>
          </UiButton>
          <UiButton
            variant="secondary"
            size="sm"
            class="justify-center"
            :disabled="loadingTwitter || !activeManager"
            @click="handleShareTwitter"
          >
            <IconTwitter class="h-3.5 w-3.5 text-sky-500" />
            <span>{{ t('SaveData.Twitterで共有') }}</span>
          </UiButton>
        </div>

        <div v-if="createdURL" class="flex items-center gap-1.5">
          <UiInput
            :model-value="createdURL"
            readonly
            class="font-mono text-[11px]"
            :aria-label="t('SaveData.共有URL')"
          />
          <UiButton
            variant="outline"
            size="icon"
            class="shrink-0"
            :aria-label="t('UI.コピー')"
            @click="handleCopyURL"
          >
            <IconCheck v-if="copiedURL" class="h-3.5 w-3.5 text-status-success" />
            <IconContentCopy v-else class="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </section>

      <!-- 他のサイトで開く -->
      <section class="flex flex-col gap-2 rounded-lg border border-border-subtle bg-elevated/40 p-3">
        <h3 class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
          <IconOpenInNew class="h-4 w-4 text-text-secondary" />
          <span>{{ t('SaveData.他のサイトで開く') }}</span>
        </h3>
        <div class="grid grid-cols-3 gap-2">
          <a
            v-if="externalUrls.jervisUrl"
            :href="externalUrls.jervisUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface px-1.5 text-center text-[11px] font-medium text-text-primary transition-colors hover:border-border-strong hover:bg-subtle"
          >
            <IconAnchor class="h-4 w-4 text-indigo-400" />
            <span class="leading-tight">{{ t('SaveData.作戦室で開く') }}</span>
          </a>
          <span
            v-else
            class="flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface/50 px-1.5 text-center text-[11px] text-text-muted opacity-50"
          >
            <IconAnchor class="h-4 w-4" />
            <span class="leading-tight">{{ t('SaveData.作戦室で開く') }}</span>
          </span>

          <a
            v-if="externalUrls.compassUrl"
            :href="externalUrls.compassUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface px-1.5 text-center text-[11px] font-medium text-text-primary transition-colors hover:border-border-strong hover:bg-subtle"
          >
            <IconCompassOutline class="h-4 w-4 text-amber-400" />
            <span class="leading-tight">{{ t('SaveData.羅針盤シミュで開く') }}</span>
          </a>
          <span
            v-else
            class="flex h-16 flex-col items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface/50 px-1.5 text-center text-[11px] text-text-muted opacity-50"
          >
            <IconCompassOutline class="h-4 w-4" />
            <span class="leading-tight">{{ t('SaveData.羅針盤シミュで開く') }}</span>
          </span>

          <button
            type="button"
            disabled
            class="flex h-16 cursor-not-allowed flex-col items-center justify-center gap-1 rounded-md border border-border-subtle bg-surface/50 px-1.5 text-center text-[11px] text-text-muted opacity-50"
          >
            <IconCardsOutline class="h-4 w-4" />
            <span class="leading-tight">{{ t('SaveData.デッキビルダーで開く') }}</span>
          </button>
        </div>
      </section>

      <!-- みんなの編成 -->
      <section
        v-if="mainDeck && !mainDeck.isUnsaved && activeManager"
        class="flex flex-col gap-2 rounded-lg border border-border-subtle bg-elevated/40 p-3"
      >
        <div>
          <h3 class="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
            <IconAccountGroup class="h-4 w-4 text-purple-400" />
            <span>{{ t('Home.みんなの編成') }}</span>
          </h3>
          <p class="mt-0.5 text-[11px] text-text-secondary">
            {{ t('SaveData.『トップページ > みんなの編成』ページにて公開される編成をアップロードできます。') }}
          </p>
        </div>
        <UiButton
          variant="secondary"
          size="sm"
          class="w-full justify-center"
          @click="uploadOpen = true"
        >
          <IconUpload class="h-3.5 w-3.5 text-purple-400" />
          <span>{{ t('Common.編成アップロード') }}</span>
        </UiButton>
      </section>

      <!-- デッキビルダー形式データ -->
      <div class="flex flex-col gap-1 pt-1">
        <label for="share-deck-builder-text" class="text-[11px] font-medium text-text-secondary">
          {{ t('Home.デッキビルダー形式データ') }}
        </label>
        <div class="flex items-center gap-1.5">
          <textarea
            id="share-deck-builder-text"
            :value="externalUrls.deckBuilder"
            readonly
            rows="1"
            spellcheck="false"
            class="h-7 min-w-0 flex-1 resize-none overflow-hidden rounded-md border border-border-subtle bg-elevated px-2.5 py-1 font-mono text-[11px] leading-5 text-text-primary"
          ></textarea>
          <UiButton
            variant="outline"
            size="icon"
            class="shrink-0"
            :disabled="!externalUrls.deckBuilder"
            :aria-label="t('UI.コピー')"
            @click="handleCopyDeckBuilder"
          >
            <IconCheck v-if="copiedDeck" class="h-3.5 w-3.5 text-status-success" />
            <IconContentCopy v-else class="h-3.5 w-3.5" />
          </UiButton>
        </div>
      </div>
    </div>
  </UiDialog>

  <UploadSaveDataDialog
    v-if="mainDeck && activeManager"
    v-model:open="uploadOpen"
    :deck="mainDeck"
    :calc-manager="activeManager"
  />
</template>
