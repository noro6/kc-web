<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBullhornOutline from '~icons/mdi/bullhorn-outline';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconGithub from '~icons/mdi/github';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconPartyPopper from '~icons/mdi/party-popper';
import ReleaseNoteManager, { type ReleaseNote } from '@/classes/releaseNote';
import { UiButton } from '@/components/ui';
import { useMasterStore } from '@/stores/master';
import { useSettingStore } from '@/stores/setting';
import { useUiStore } from '@/stores/ui';

const HOME_RELEASE_DIGEST_COUNT = 3;

const { t } = useI18n();
const masterStore = useMasterStore();
const settingStore = useSettingStore();
const ui = useUiStore();

const releases = ref<ReleaseNote[]>([]);
const loading = ref(true);

const isJapanese = computed(() => settingStore.setting.locale === 'ja');

onMounted(async () => {
  try {
    const fetched = await ReleaseNoteManager.fetchReleases(masterStore.siteVersion);
    releases.value = fetched.slice(0, HOME_RELEASE_DIGEST_COUNT);
  } catch {
    releases.value = [];
  } finally {
    loading.value = false;
  }
});

function formatDate(time: number): string {
  const date = new Date(time);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}/${m}/${d}`;
}

function openHistory(): void {
  void ui.openReleaseNoteHistory(masterStore.siteVersion);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- Release digest card -->
    <section class="flex flex-col rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
      <header class="mb-3 flex items-center justify-between gap-2">
        <div class="flex min-w-0 items-center gap-2">
          <IconBullhornOutline class="h-4 w-4 shrink-0 text-text-secondary" />
          <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary">
            {{ t('Home.更新履歴') }}
          </h2>
        </div>

        <div class="flex shrink-0 items-center gap-1">
          <UiButton variant="ghost" size="xs" @click="openHistory">
            <span>{{ t('UI.すべて見る') }}</span>
            <IconChevronRight class="h-3.5 w-3.5" />
          </UiButton>
          <a
            href="https://github.com/noro6/kc-web/releases"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
            aria-label="GitHub Releases"
          >
            <IconGithub class="h-3.5 w-3.5" />
          </a>
        </div>
      </header>

      <p v-if="!isJapanese" class="mb-2 text-[11px] text-text-muted">
        {{ t('Home.更新内容は日本語のみの提供です。') }}
      </p>

      <p v-if="loading" class="py-5 text-center text-xs text-text-muted">
        {{ t('UI.更新履歴読込中') }}
      </p>

      <div v-else-if="releases.length > 0" class="relative flex flex-col divide-y divide-border-subtle/70">
        <button
          v-for="release in releases"
          :key="release.tag"
          type="button"
          class="group -mx-2 flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-subtle/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring-focus"
          @click="openHistory"
        >
          <span class="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"></span>
          <span class="min-w-0 flex-1 truncate text-xs font-medium text-text-primary">
            {{ release.name }}
          </span>
          <span class="shrink-0 text-[11px] text-text-muted tabular-nums">
            {{ formatDate(release.publishedAt) }}
          </span>
          <IconChevronRight class="h-3.5 w-3.5 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-text-primary" />
        </button>
      </div>

      <p v-else class="py-4 text-xs text-text-muted">
        {{ t('Home.更新履歴を取得できませんでした。') }}
      </p>
    </section>

    <!-- Support card -->
    <section class="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
      <header class="flex items-center gap-2">
        <IconPartyPopper class="h-4 w-4 shrink-0 text-text-secondary" />
        <h2 class="text-sm font-semibold tracking-tight text-text-primary">
          {{ t('Home.ご支援') }}
        </h2>
      </header>

      <p class="text-xs leading-relaxed text-text-secondary">
        {{ t('Home.本サイトは無料ですが、それでもご支援いただけるという方向けに支援の手段を用意しました。') }}
        {{ t('Home.いつも本当にありがとうございます。') }}
      </p>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-elevated/60 p-2.5">
          <a
            href="https://ofuse.me/noro"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-8 items-center justify-center gap-1 rounded-md bg-teal-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-teal-700"
          >
            <span>OFUSEで応援する</span>
            <IconOpenInNew class="h-3.5 w-3.5" />
          </a>
          <p class="text-[11px] leading-snug text-text-muted">
            {{ t('Home.匿名でも利用可能な投げ銭サービスです。') }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-elevated/60 p-2.5">
          <a
            href="https://www.amazon.jp/hz/wishlist/ls/1OX9QVZF828GD?ref_=wl_share"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex h-8 items-center justify-center gap-1 rounded-md bg-amber-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            <span class="truncate">{{ t('Home.Amazon ほしい物リスト') }}</span>
            <IconOpenInNew class="h-3.5 w-3.5 shrink-0" />
          </a>
          <p class="text-[11px] leading-snug text-text-muted">
            {{ t('Home.物資やギフト券といった形であればこちら。') }}
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
