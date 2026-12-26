<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowRightThin from '~icons/mdi/arrow-right-thin';
import IconCheck from '~icons/mdi/check';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconContentCopy from '~icons/mdi/content-copy';
import IconDatabaseArrowUp from '~icons/mdi/database-arrow-up';
import IconLinkVariant from '~icons/mdi/link-variant';
import IconOpenInNew from '~icons/mdi/open-in-new';
import IconRestore from '~icons/mdi/restore';
import {
  UiBadge,
  UiButton,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
} from '@/components/ui';
import { DECK_BUILDER_NOTE_GROUPS, DECK_BUILDER_SAMPLE } from '@/data/deckBuilderSample';
import { downloadBackupArchive } from '@/lib/backupActions';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const ui = useUiStore();

const backupCreating = ref(false);
const sampleExpanded = ref(false);
const deckSampleCopied = ref(false);

let deckSampleCopyTimer: ReturnType<typeof setTimeout> | null = null;

onBeforeUnmount(() => {
  if (deckSampleCopyTimer !== null) {
    clearTimeout(deckSampleCopyTimer);
    deckSampleCopyTimer = null;
  }
});

async function handleCreateBackup(): Promise<void> {
  if (backupCreating.value) return;
  backupCreating.value = true;
  try {
    await downloadBackupArchive();
    ui.notify(t('UI.バックアップを作成しました'), 'success');
  } catch (error) {
    console.error(error);
    ui.notify(t('UI.バックアップの作成に失敗しました'), 'error');
  } finally {
    backupCreating.value = false;
  }
}

function showCopiedState(): void {
  deckSampleCopied.value = true;
  if (deckSampleCopyTimer !== null) {
    clearTimeout(deckSampleCopyTimer);
  }
  deckSampleCopyTimer = setTimeout(() => {
    deckSampleCopied.value = false;
    deckSampleCopyTimer = null;
  }, 1600);
}

function copyByTextarea(text: string): void {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', 'true');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  document.body.removeChild(area);
  showCopiedState();
}

async function copyDeckBuilderSample(): Promise<void> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(DECK_BUILDER_SAMPLE);
      showCopiedState();
      return;
    }
    copyByTextarea(DECK_BUILDER_SAMPLE);
  } catch {
    copyByTextarea(DECK_BUILDER_SAMPLE);
  }
}
</script>

<template>
  <section class="flex flex-col rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
    <UiTabs default-value="migration" class="gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <UiTabsList>
          <UiTabsTrigger value="migration">
            <IconDatabaseArrowUp class="h-3.5 w-3.5" />
            <span>{{ t('Home.データ引き継ぎ') }}</span>
          </UiTabsTrigger>
          <UiTabsTrigger value="integration">
            <IconLinkVariant class="h-3.5 w-3.5" />
            <span>{{ t('Home.サイト連携') }}</span>
          </UiTabsTrigger>
        </UiTabsList>
      </div>

      <!-- Tab 1: Data migration (v2 & v1) -->
      <UiTabsContent value="migration" class="flex flex-col gap-4">
        <!-- v2 -> v2 -->
        <div class="flex flex-col gap-2.5 text-xs leading-relaxed text-text-secondary">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="inline-flex items-center gap-1 text-xs font-semibold text-text-primary">
              <span>{{ t('Home.データ引き継ぎ') }}</span>
              <span class="inline-flex items-center text-text-muted">
                (v2
                <IconArrowRightThin class="h-3.5 w-3.5" />
                v2)
              </span>
            </h3>
            <div class="flex flex-wrap items-center gap-1.5">
              <UiButton
                variant="primary"
                size="sm"
                :disabled="backupCreating"
                @click="handleCreateBackup"
              >
                {{ t('Home.バックアップファイルを作成する') }}
              </UiButton>
              <RouterLink
                to="/settings"
                class="inline-flex h-7 items-center gap-1 rounded-md border border-border-subtle bg-elevated px-2.5 text-xs font-medium text-text-primary transition-colors hover:border-border-strong hover:bg-subtle"
              >
                <IconRestore class="h-3.5 w-3.5 text-text-secondary" />
                <span>{{ t('UI.バックアップから復元') }}</span>
              </RouterLink>
            </div>
          </div>

          <p>{{ t('Home.本サイトで作成した編成データなどを他の端末やブラウザに引き継げます') }}</p>

          <ol class="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-elevated/50 p-3 text-[11.5px]">
            <li class="flex items-start gap-2">
              <span class="font-semibold text-text-primary tabular-nums">1.</span>
              <span>{{ t('Home.バックアップファイルを作成する') }}</span>
            </li>
            <li class="flex items-start gap-2">
              <span class="font-semibold text-text-primary tabular-nums">2.</span>
              <span>{{ t('Home.作成されたバックアップファイルを、引き継ぎ先のPCや端末に移動させる') }}</span>
            </li>
            <li class="flex items-start gap-2">
              <span class="font-semibold text-text-primary tabular-nums">3.</span>
              <span>{{ t('Home.引き継ぎ先で制空権シミュレータv2を開き、サイト設定を開く') }}</span>
            </li>
            <li class="flex flex-wrap items-center gap-1">
              <span class="mr-1 font-semibold text-text-primary tabular-nums">4.</span>
              <span>「{{ t('Setting.編成データのバックアップ') }}」</span>
              <IconArrowRightThin class="h-3.5 w-3.5 text-text-muted" />
              <span>「{{ t('Setting.復元するバックアップファイルを選択') }}」</span>
            </li>
            <li class="flex items-start gap-2">
              <span class="font-semibold text-text-primary tabular-nums">5.</span>
              <span>{{ t('Home.手順2で移動させてきたバックアップファイルを選択すれば引き継ぎは完了です') }}</span>
            </li>
          </ol>
        </div>

        <!-- v1 -> v2 (mock) -->
        <div class="flex flex-col gap-2 border-t border-border-subtle pt-3.5 text-xs leading-relaxed text-text-secondary">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="inline-flex items-center gap-1 text-xs font-semibold text-text-primary">
              <span>{{ t('Home.データ引き継ぎ') }}</span>
              <span class="inline-flex items-center text-text-muted">
                (v1
                <IconArrowRightThin class="h-3.5 w-3.5" />
                v2)
              </span>
            </h3>
            <UiBadge variant="neutral" size="xs">{{ t('UI.移行準備中') }}</UiBadge>
          </div>

          <p class="text-[11.5px]">
            <a
              href="https://noro6.github.io/kcTools"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-0.5 text-accent underline underline-offset-2 hover:text-accent-hover"
            >
              <span>{{ t('Home.旧制空権シミュレータ') }}</span>
              <IconOpenInNew class="h-3 w-3" />
            </a>
            <span> (v1) {{ t('Home.で作成していた編成データや、登録されていた装備、艦娘情報を引き継ぎます。') }}</span>
          </p>

          <div class="flex flex-wrap items-center gap-2">
            <UiButton variant="secondary" size="sm" disabled>
              {{ t('Home.データ引継ぎ(編成)') }}
            </UiButton>
            <UiButton variant="secondary" size="sm" disabled>
              {{ t('Home.データ引継ぎ(装備/艦娘)') }}
            </UiButton>
          </div>
        </div>
      </UiTabsContent>

      <!-- Tab 2: Site integration -->
      <UiTabsContent value="integration" class="flex flex-col gap-3 text-xs leading-relaxed text-text-secondary">
        <div class="flex flex-col gap-1">
          <p class="text-text-primary">{{ t('Home.デッキビルダー形式をURLに ?predeck=で埋め込めば編成を読み込めます。') }}</p>
          <code class="font-mono break-all rounded-md bg-subtle/70 px-2.5 py-1.5 text-[11px] text-text-muted">
            (e.g.) https://noro6.github.io/kc-web?predeck={"version":4,"hqlv":120,"f1":{"s1":...
          </code>
        </div>

        <div class="flex flex-col gap-1">
          <p class="text-text-primary">{{ t('Home.URLが長すぎて上記の方法でエラーが出る場合は、URL fragmentsを利用した受け渡しも可能です。') }}</p>
          <code class="font-mono break-all rounded-md bg-subtle/70 px-2.5 py-1.5 text-[11px] text-text-muted">
            (e.g.) https://noro6.github.io/kc-web#import:{"predeck":{"version":4,"hqlv":120,"f1":{"s1":...}
          </code>
        </div>

        <div class="flex flex-col gap-1">
          <p class="text-text-primary">{{ t('Home.また、URL fragmentsを利用した形式では艦隊分析コード(艦娘、装備)形式の読み込みも同時に行うことができます。') }}</p>
          <code class="font-mono break-all rounded-md bg-subtle/70 px-2.5 py-1.5 text-[11px] text-text-muted">
            (e.g.) https://noro6.github.io/kc-web#import:{"predeck":{...},"ships":[{"api_ship_id":1,"api_lv":1,"api_kyouka":[0,0,0,0,0,0,0],"api_exp":[0,100,0],"api_slot_ex":0,"api_sally_area":0}],"items":[{"api_slotitem_id":1,"api_level":10}]}
          </code>
        </div>

        <div class="flex flex-col gap-2.5 border-t border-border-subtle pt-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <UiButton variant="secondary" size="xs" @click="sampleExpanded = !sampleExpanded">
              <IconChevronDown
                :class="[
                  'h-3.5 w-3.5 transition-transform duration-150',
                  sampleExpanded ? 'rotate-180' : '',
                ]"
              />
              <span>{{ sampleExpanded ? t('UI.サンプルを隠す') : t('UI.サンプルを表示') }}</span>
            </UiButton>

            <UiButton variant="secondary" size="xs" @click="copyDeckBuilderSample">
              <IconCheck v-if="deckSampleCopied" class="h-3.5 w-3.5 text-status-success" />
              <IconContentCopy v-else class="h-3.5 w-3.5" />
              <span>{{ deckSampleCopied ? t('Common.コピーされました。') : t('Common.コードをコピー') }}</span>
            </UiButton>
          </div>

          <template v-if="sampleExpanded">
            <p class="text-[11.5px] text-text-muted">
              {{ t('Home.このサイトが読み込めるデッキビルダー形式の例です。') }}
            </p>
            <pre class="font-mono max-h-80 overflow-auto rounded-lg border border-border-subtle bg-subtle/70 p-3 text-[11px] leading-relaxed text-text-primary">{{ DECK_BUILDER_SAMPLE }}</pre>

            <div class="flex flex-col gap-2.5 pt-1">
              <section
                v-for="group in DECK_BUILDER_NOTE_GROUPS"
                :key="group.title"
                class="overflow-hidden rounded-lg border border-border-subtle bg-elevated/40"
              >
                <h4 class="border-b border-border-subtle bg-subtle/70 px-3 py-1.5 text-[11px] font-semibold text-text-primary">
                  {{ t(group.title) }}
                </h4>
                <ul class="divide-y divide-border-subtle/60">
                  <li
                    v-for="note in group.notes"
                    :key="`${group.title}-${note.label}`"
                    class="grid grid-cols-[4.5rem_1fr] items-baseline gap-3 px-3 py-1.5 text-[11.5px] leading-relaxed"
                  >
                    <code class="inline-block w-fit rounded border border-border-subtle bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium text-text-primary">
                      {{ note.label }}
                    </code>
                    <span class="text-text-secondary">{{ t(note.text) }}</span>
                  </li>
                </ul>
              </section>
            </div>
          </template>
        </div>
      </UiTabsContent>
    </UiTabs>
  </section>
</template>
