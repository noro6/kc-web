<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconOpenInNew from '~icons/mdi/open-in-new';
import Quest, { type QuestRequireBattle } from '@/classes/quest';
import {
  buildInitializedQuests,
  evaluateQuestDeadlines,
  groupQuestRequires,
  serializeQuestsForCheck,
  type QuestDeadlineView,
} from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { useStockStore } from '@/stores/stock';
import { useUiStore } from '@/stores/ui';
import { UiButton, UiDialog } from '@/components/ui';

const QUEST_TYPES = [
  { value: 'All', text: '全て' },
  { value: 'Quarterly', text: 'クォータリー' },
  { value: 'Yearly', text: 'イヤーリー' },
  { value: 'Once', text: '単発' },
  { value: 'Weekly', text: 'ウィークリー' },
  { value: 'Monthly', text: 'マンスリー' },
] as const;

interface Props {
  active?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  active: true,
});

const { t, locale } = useI18n();
const stockStore = useStockStore();
const ui = useUiStore();

const tab = ref<'todo' | 'done'>('todo');
const questType = ref<string>('All');
const allQuests = ref<Quest[]>([]);
const deadlines = ref<Record<string, QuestDeadlineView>>({});
const initialized = ref(false);

const completeTargetQuest = ref<Quest | null>(null);
const confirmResetOpen = ref(false);

const confirmCompleteOpen = computed({
  get: () => completeTargetQuest.value !== null,
  set: (val: boolean) => {
    if (!val) completeTargetQuest.value = null;
  },
});

let intervalId: ReturnType<typeof setInterval> | null = null;

function clearTimer(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function startTimer(): void {
  clearTimer();
  if (!initialized.value || !props.active) return;
  intervalId = setInterval(() => {
    updateDeadlines();
  }, 1000);
}

function updateDeadlines(): void {
  const result = evaluateQuestDeadlines(allQuests.value, new Date(), {
    days: (days) => t('Extra.x日', { days }),
    oneDay: () => t('Extra.1日'),
    expired: () => t('Extra.失効'),
  });
  deadlines.value = result.deadlines;
  if (result.needUpdate) {
    void stockStore.updateQuests(allQuests.value);
  }
}

function initializeQuests(resetAll = false): void {
  clearTimer();
  const prevSerialized = serializeQuestsForCheck(stockStore.quests);
  const nextQuests = buildInitializedQuests(stockStore.quests, new Date(), resetAll);
  allQuests.value = nextQuests;

  if (resetAll || serializeQuestsForCheck(nextQuests) !== prevSerialized) {
    void stockStore.updateQuests(nextQuests);
  }

  updateDeadlines();
  startTimer();
}

watch(
  () => props.active,
  (isActive) => {
    if (!initialized.value) return;
    if (isActive) {
      updateDeadlines();
      startTimer();
    } else {
      clearTimer();
    }
  },
);

watch(
  () => stockStore.stockLoadCompleted,
  (loaded) => {
    if (loaded && !initialized.value) {
      initialized.value = true;
      initializeQuests(false);
    }
  },
  { immediate: true },
);

// 他タブ同期（TabSync）等で stockStore.quests が更新された場合に画面へ反映する
watch(
  () => stockStore.quests,
  (externalQuests) => {
    if (!initialized.value) return;
    const localSerialized = serializeQuestsForCheck(allQuests.value);
    const externalSerialized = serializeQuestsForCheck(externalQuests);
    if (externalSerialized === localSerialized) return;
    allQuests.value = buildInitializedQuests(externalQuests, new Date(), false);
    updateDeadlines();
  },
);

onBeforeUnmount(() => {
  clearTimer();
});

const uncompletedQuests = computed(() => allQuests.value.filter((v) => !v.isCompleted));
const completedQuests = computed(() => allQuests.value.filter((v) => v.isCompleted));

function sumPoints(list: Quest[]): number {
  let total = 0;
  for (let i = 0; i < list.length; i += 1) total += list[i].rankingPoint;
  return total;
}

const totalQuarterlyRankingPoint = computed(() => (
  sumPoints(uncompletedQuests.value.filter((v) => v.type === 'Quarterly'))
));
const totalYearlyRankingPoint = computed(() => (
  sumPoints(uncompletedQuests.value.filter((v) => v.type === 'Yearly'))
));
const totalOnceRankingPoint = computed(() => (
  sumPoints(uncompletedQuests.value.filter((v) => v.type === 'Once'))
));
const totalRankingPoint = computed(() => (
  totalQuarterlyRankingPoint.value + totalYearlyRankingPoint.value + totalOnceRankingPoint.value
));

const availableTypes = computed(() => {
  const present = new Set(allQuests.value.map((q) => String(q.type)));
  return QUEST_TYPES.filter((tp) => tp.value === 'All' || present.has(tp.value));
});

const visibleQuests = computed(() => {
  if (questType.value === 'All') return uncompletedQuests.value;
  return uncompletedQuests.value.filter((q) => q.type === questType.value);
});

function typeIcon(quest: Quest): string {
  if (quest.type === 'Yearly') return assetUrl(`img/util/yearly_${quest.resetMonth}.png`);
  if (quest.type === 'Quarterly') return assetUrl('img/util/quarterly.png');
  if (quest.type === 'Once') return assetUrl('img/util/once.png');
  return '';
}

function typeLabel(type: string): string {
  const found = QUEST_TYPES.find((q) => q.value === type);
  return found ? t(`Extra.${found.text}`) : type;
}

function typeBadgeClass(type: string): string {
  if (type === 'Yearly') return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
  if (type === 'Once') return 'bg-violet-500/15 text-violet-700 dark:text-violet-300';
  return 'bg-blue-500/15 text-blue-700 dark:text-blue-300';
}

function typeCount(value: string): number {
  if (value === 'All') return uncompletedQuests.value.length;
  return uncompletedQuests.value.filter((q) => q.type === value).length;
}

function rewards(quest: Quest) {
  return [
    { src: assetUrl('img/util/fuel.png'), value: quest.fuel },
    { src: assetUrl('img/util/ammo.png'), value: quest.ammo },
    { src: assetUrl('img/util/steel.png'), value: quest.steel },
    { src: assetUrl('img/util/bauxite.png'), value: quest.bauxite },
  ].filter((r) => r.value > 0);
}

function formatCompletedDate(ts: number): string {
  if (!ts) return '-';
  const lang = locale.value === 'cn' ? 'zh-CN' : locale.value;
  return new Date(ts).toLocaleString(lang);
}

function toggleRequire(req: QuestRequireBattle): void {
  req.isComplete = !req.isComplete;
  void stockStore.updateQuests(allQuests.value);
}

function confirmComplete(quest: Quest): void {
  completeTargetQuest.value = quest;
}

function completeQuest(): void {
  const target = completeTargetQuest.value;
  if (!target) return;
  const quest = allQuests.value.find((v) => v.id === target.id);
  if (!quest) return;
  quest.isCompleted = true;
  quest.completedDate = Date.now();
  completeTargetQuest.value = null;
  void stockStore.updateQuests(allQuests.value);
  ui.notify(`[ ${t(`Extra.${target.name}`)} ] ${t('Extra.達成しました。')}`, 'success');
}

function resetAllQuest(): void {
  initializeQuests(true);
  confirmResetOpen.value = false;
  ui.notify(t('Extra.リセットしました。'), 'success');
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <!-- Toolbar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-1.5">
        <button
          type="button"
          class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors"
          :class="tab === 'todo'
            ? 'border-transparent bg-subtle text-text-primary'
            : 'border-border-subtle bg-transparent text-text-secondary hover:bg-subtle/50'"
          @click="tab = 'todo'"
        >
          <span>{{ t('Extra.未達成') }}</span>
          <span class="text-[11px] opacity-65 tabular-nums">{{ uncompletedQuests.length }}</span>
        </button>
        <button
          type="button"
          class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors"
          :class="tab === 'done'
            ? 'border-transparent bg-subtle text-text-primary'
            : 'border-border-subtle bg-transparent text-text-secondary hover:bg-subtle/50'"
          @click="tab = 'done'"
        >
          <span>{{ t('Extra.達成済') }}</span>
          <span class="text-[11px] opacity-65 tabular-nums">{{ completedQuests.length }}</span>
        </button>
      </div>

      <UiButton variant="ghost" size="sm" @click="confirmResetOpen = true">
        {{ t('Common.リセット') }}
      </UiButton>
    </div>

    <!-- Summary -->
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 rounded-xl border border-border-subtle bg-surface px-4 py-3">
      <div class="flex items-baseline gap-2.5">
        <span class="text-xs text-text-secondary">{{ t('Extra.戦果砲残弾合計') }}</span>
        <span class="text-3xl leading-none font-semibold text-text-primary tabular-nums">
          {{ totalRankingPoint }}
        </span>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary tabular-nums">
        <span>{{ t('Extra.クォータリー') }} <strong class="text-text-primary">{{ totalQuarterlyRankingPoint }}</strong></span>
        <span>{{ t('Extra.イヤーリー') }} <strong class="text-text-primary">{{ totalYearlyRankingPoint }}</strong></span>
        <span>{{ t('Extra.単発') }} <strong class="text-text-primary">{{ totalOnceRankingPoint }}</strong></span>
      </div>
    </div>

    <!-- Filter chips -->
    <div v-if="tab === 'todo'" class="flex flex-wrap gap-1.5">
      <button
        v-for="tp in availableTypes"
        :key="tp.value"
        type="button"
        class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs transition-colors"
        :class="questType === tp.value
          ? 'border-transparent bg-subtle font-medium text-text-primary'
          : 'border-border-subtle bg-transparent text-text-secondary hover:bg-subtle/50'"
        @click="questType = tp.value"
      >
        <span>{{ t(`Extra.${tp.text}`) }}</span>
        <span class="text-[11px] opacity-65 tabular-nums">{{ typeCount(tp.value) }}</span>
      </button>
    </div>

    <!-- Todo quest list -->
    <div v-if="tab === 'todo'" class="flex flex-col gap-2">
      <article
        v-for="quest in visibleQuests"
        :key="quest.id"
        class="flex items-start gap-3 rounded-xl border bg-surface px-3 py-2.5 transition-colors sm:items-center"
        :class="quest.getProgressValue === 100 ? 'border-status-success/55' : 'border-border-subtle'"
      >
        <div class="relative h-10 w-10 shrink-0">
          <img :src="assetUrl('img/util/sortie_quest.png')" alt="" class="block h-10 w-10 object-contain" />
          <img
            v-if="typeIcon(quest)"
            :src="typeIcon(quest)"
            alt=""
            class="absolute -right-2 -bottom-1 h-7 w-7 scale-75 object-contain"
          />
        </div>

        <div class="min-w-0 flex-1">
          <header class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <div class="flex items-center gap-1.5">
              <span class="rounded px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap" :class="typeBadgeClass(quest.type)">
                {{ typeLabel(quest.type) }}
              </span>
              <span class="text-[11px] text-text-muted tabular-nums">{{ quest.id }}</span>
            </div>

            <div class="min-w-0 flex-1 basis-full text-xs font-medium text-text-primary sm:basis-auto">
              {{ t(`Extra.${quest.name}`) }}
            </div>

            <div class="flex items-center gap-1 text-sm font-semibold text-text-primary tabular-nums sm:ml-auto">
              <img :src="assetUrl('img/util/ranking_point.png')" alt="" class="h-4.5 w-4.5 object-contain" />
              <span>{{ quest.rankingPoint }}</span>
            </div>

            <div
              v-if="quest.type !== 'Once' && deadlines[quest.id]"
              class="whitespace-nowrap text-[11.5px] tabular-nums"
              :class="deadlines[quest.id].kind === 'expired'
                ? 'font-medium text-status-danger'
                : deadlines[quest.id].kind === 'soon'
                  ? 'font-medium text-status-warning'
                  : 'text-text-secondary'"
            >
              <template v-if="deadlines[quest.id].kind === 'expired'">{{ deadlines[quest.id].text }}</template>
              <template v-else>{{ t('Extra.あと') }} {{ deadlines[quest.id].text }}</template>
            </div>

            <span class="text-[11.5px] text-text-secondary tabular-nums">
              {{ quest.getCompletedCount }}/{{ quest.requires.length }}
            </span>
          </header>

          <div class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <!-- Battle requirement toggles -->
            <div class="flex flex-wrap gap-1.5">
              <template v-for="(group, gi) in groupQuestRequires(quest.requires)" :key="`${quest.id}-${gi}`">
                <button
                  v-if="group.items.length === 1"
                  type="button"
                  class="inline-flex min-h-[26px] cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11.5px] transition-colors"
                  :class="group.items[0].isComplete
                    ? 'border-status-success/55 bg-status-success-soft text-status-success font-medium'
                    : 'border-border-subtle bg-transparent text-text-primary hover:bg-subtle/60'"
                  @click="toggleRequire(group.items[0])"
                >
                  <i
                    class="block h-3.5 w-3.5 rounded-xs border"
                    :class="group.items[0].isComplete
                      ? 'border-status-success bg-status-success'
                      : 'border-text-muted/70'"
                  ></i>
                  <span>{{ group.area }}</span>
                  <span>{{ t(`Extra.${group.rank}勝利`) }}</span>
                </button>
                <div
                  v-else
                  class="inline-flex min-h-[26px] items-center gap-1.5 rounded-md border px-2 text-[11.5px]"
                  :class="group.items.every((r) => r.isComplete)
                    ? 'border-status-success/55 bg-status-success-soft text-status-success font-medium'
                    : 'border-border-subtle text-text-primary'"
                >
                  <span>{{ group.area }}</span>
                  <span>{{ t(`Extra.${group.rank}勝利`) }}</span>
                  <button
                    v-for="(req, ri) in group.items"
                    :key="ri"
                    type="button"
                    class="h-4.5 w-4.5 cursor-pointer rounded-xs border transition-colors"
                    :class="req.isComplete
                      ? 'border-status-success bg-status-success'
                      : 'border-text-muted/70 hover:border-text-primary'"
                    @click="toggleRequire(req)"
                  ></button>
                  <span class="text-[11px] opacity-75 tabular-nums">
                    {{ group.items.filter((r) => r.isComplete).length }}/{{ group.items.length }}
                  </span>
                </div>
              </template>
            </div>

            <!-- Rewards -->
            <div v-if="rewards(quest).length" class="flex flex-wrap items-center gap-2 text-[11.5px] text-text-secondary tabular-nums">
              <span v-for="r in rewards(quest)" :key="r.src" class="inline-flex items-center gap-1">
                <img :src="r.src" alt="" class="h-4 w-4 object-contain" />
                <span>{{ r.value }}</span>
              </span>
            </div>

            <!-- Actions -->
            <div class="flex flex-wrap items-center gap-2 sm:ml-auto">
              <a
                :href="`https://wikiwiki.jp/kancolle/%E4%BB%BB%E5%8B%99#id-${quest.id}`"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-0.5 text-[11px] text-text-secondary hover:text-accent hover:underline"
              >
                <span>Japan wiki</span>
                <IconOpenInNew class="h-3 w-3" />
              </a>
              <a
                :href="`https://en.kancollewiki.net/Quests#${quest.id}`"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-0.5 text-[11px] text-text-secondary hover:text-accent hover:underline"
              >
                <span>English wiki</span>
                <IconOpenInNew class="h-3 w-3" />
              </a>
              <UiButton
                :variant="quest.getProgressValue === 100 ? 'primary' : 'secondary'"
                size="xs"
                @click="confirmComplete(quest)"
              >
                {{ t('Extra.達成') }}
              </UiButton>
            </div>
          </div>

          <div class="mt-2 h-1 overflow-hidden rounded-full bg-border-subtle/70">
            <div
              class="h-full rounded-full transition-all"
              :class="quest.getProgressValue === 100 ? 'bg-status-success' : 'bg-accent'"
              :style="{ width: `${quest.getProgressValue}%` }"
            ></div>
          </div>
        </div>
      </article>
    </div>

    <!-- Completed quest list -->
    <div v-else class="flex flex-col gap-2">
      <p v-if="!completedQuests.length" class="py-6 text-center text-xs text-text-muted">
        {{ t('Extra.達成済みの任務はありません') }}
      </p>
      <article
        v-for="quest in completedQuests"
        :key="quest.id"
        class="flex flex-wrap items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3 py-2.5 opacity-80"
      >
        <div class="relative h-10 w-10 shrink-0">
          <img :src="assetUrl('img/util/sortie_quest.png')" alt="" class="block h-10 w-10 object-contain" />
          <img
            v-if="typeIcon(quest)"
            :src="typeIcon(quest)"
            alt=""
            class="absolute -right-2 -bottom-1 h-7 w-7 scale-75 object-contain"
          />
        </div>
        <div class="flex items-center gap-1.5">
          <span class="rounded px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap" :class="typeBadgeClass(quest.type)">
            {{ typeLabel(quest.type) }}
          </span>
          <span class="text-[11px] text-text-muted tabular-nums">{{ quest.id }}</span>
        </div>
        <div class="min-w-0 flex-1 text-xs font-medium text-text-primary">
          {{ t(`Extra.${quest.name}`) }}
        </div>
        <div class="flex items-center gap-1 text-sm font-semibold text-text-primary tabular-nums">
          <img :src="assetUrl('img/util/ranking_point.png')" alt="" class="h-4.5 w-4.5 object-contain" />
          <span>{{ quest.rankingPoint }}</span>
        </div>
        <div class="whitespace-nowrap text-[11.5px] text-text-secondary tabular-nums">
          {{ t('Extra.達成日') }} {{ formatCompletedDate(quest.completedDate) }}
        </div>
      </article>
    </div>

    <!-- Confirm complete dialog -->
    <UiDialog
      v-model:open="confirmCompleteOpen"
      :title="t('Common.確認')"
      class="w-[min(92vw,30rem)]"
    >
      <div v-if="completeTargetQuest" class="flex flex-col gap-2 text-xs">
        <p class="font-medium text-text-primary">{{ t(`Extra.${completeTargetQuest.name}`) }}</p>
        <p class="text-text-secondary">{{ t('Extra.この任務を達成状態にしますか？') }}</p>
        <p class="text-[11px] text-text-muted">※ {{ t('Extra.達成した任務は、達成済タブに表示されるようになります。') }}</p>
      </div>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="confirmCompleteOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="primary" size="sm" @click="completeQuest">
          {{ t('Common.OK') }}
        </UiButton>
      </template>
    </UiDialog>

    <!-- Confirm reset dialog -->
    <UiDialog
      v-model:open="confirmResetOpen"
      :title="t('Common.確認')"
      class="w-[min(92vw,26rem)]"
    >
      <p class="text-xs text-text-secondary">
        {{ t('Extra.全ての任務進捗をリセットします。よろしいですか？') }}
      </p>
      <template #footer>
        <UiButton variant="ghost" size="sm" @click="confirmResetOpen = false">
          {{ t('Common.戻る') }}
        </UiButton>
        <UiButton variant="danger" size="sm" @click="resetAllQuest">
          {{ t('Common.OK') }}
        </UiButton>
      </template>
    </UiDialog>
  </div>
</template>
