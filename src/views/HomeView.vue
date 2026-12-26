<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconGithub from '~icons/mdi/github';
import HomeDataAndIntegrationCard from '@/components/home/HomeDataAndIntegrationCard.vue';
import HomeExtraToolsDock from '@/components/home/HomeExtraToolsDock.vue';
import HomeMainBento from '@/components/home/HomeMainBento.vue';
import HomeSecondaryLinks from '@/components/home/HomeSecondaryLinks.vue';
import HomeUpdatesSupportCard from '@/components/home/HomeUpdatesSupportCard.vue';
import { useMasterStore } from '@/stores/master';
import { useSaveDataStore } from '@/stores/saveData';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const router = useRouter();
const masterStore = useMasterStore();
const saveDataStore = useSaveDataStore();
const ui = useUiStore();

const navigating = ref(false);

function waitForSaveDataLoad(timeoutMs = 3000): Promise<void> {
  if (saveDataStore.saveDataLoadCompleted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      stop();
      resolve();
    }, timeoutMs);
    const stop = watch(
      () => saveDataStore.saveDataLoadCompleted,
      (completed) => {
        if (completed) {
          clearTimeout(timer);
          stop();
          resolve();
        }
      },
    );
  });
}

async function handleOpenSimulator(): Promise<void> {
  if (navigating.value) return;
  navigating.value = true;
  try {
    await waitForSaveDataLoad();
    if (saveDataStore.activeDecks.length === 0) {
      await saveDataStore.createUnsavedDeck(undefined, undefined, t('SaveData.新規データ'));
    } else if (!saveDataStore.mainDeckId) {
      saveDataStore.activateDeck(saveDataStore.activeDecks[0].id);
    }
    await router.push('/aircalc');
  } finally {
    navigating.value = false;
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8">
    <!-- Minimal page header -->
    <header class="flex items-center justify-between gap-4">
      <h1 class="min-w-0 text-xl font-semibold tracking-tight text-text-primary sm:text-2xl">
        {{ t('Common.制空権シミュレータ') }}
      </h1>

      <button
        type="button"
        class="shrink-0 cursor-pointer rounded-full border border-border-strong bg-surface px-2.5 py-0.5 text-xs font-medium text-text-secondary tabular-nums transition-colors hover:border-accent hover:bg-accent-soft hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
        :title="t('Home.更新履歴')"
        @click="ui.openReleaseNoteHistory(masterStore.siteVersion)"
      >
        v{{ masterStore.siteVersion }}
      </button>
    </header>

    <!-- Primary bento launcher: Simulator > Ship/Equip Manager -->
    <HomeMainBento @open-simulator="handleOpenSimulator" />

    <!-- Compact extra tools dock -->
    <HomeExtraToolsDock />

    <!-- Secondary row: Settings > Everyone's Fleets -->
    <HomeSecondaryLinks />

    <!-- Bottom info row: updates/support + migration/integration tabs -->
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <HomeUpdatesSupportCard class="lg:col-span-5" />
      <HomeDataAndIntegrationCard class="lg:col-span-7" />
    </div>

    <!-- Legal & contact footer -->
    <footer class="flex flex-col gap-2 border-t border-border-subtle pt-4 text-[11px] leading-relaxed text-text-muted">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-text-secondary">
        <span class="inline-flex items-center gap-1">
          <span>{{ t('Home.要望・バグ報告:') }}</span>
          <a
            href="https://odaibako.net/u/noro_006"
            target="_blank"
            rel="noopener noreferrer"
            class="text-accent underline underline-offset-2 hover:text-accent-hover"
          >
            {{ t('Home.お題箱') }}
          </a>
        </span>
        <span class="inline-flex items-center gap-1">
          <span>{{ t('Home.連絡先:') }}</span>
          <a
            href="https://twitter.com/noro_006"
            target="_blank"
            rel="noopener noreferrer"
            class="text-accent underline underline-offset-2 hover:text-accent-hover"
          >
            Twitter
          </a>
        </span>
        <a
          href="https://github.com/noro6/kc-web/"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-1 text-text-secondary transition-colors hover:text-text-primary"
        >
          <IconGithub class="h-3.5 w-3.5" />
          <span>GitHub</span>
        </a>
      </div>
      <div>
        <p>{{ t('Home.著作権法第32条に基づき画像を引用し、著作権は権利者様へ帰属します。権利者様側からの画像等の削除の依頼や警告には速やかに対処いたします。') }}</p>
        <p>{{ t('Home.また、本サイトの情報、計算結果によって受けた利益・損害その他あらゆる事象については一切の責任を負いません。') }}</p>
      </div>
    </footer>
  </div>
</template>
