<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { confetti } from 'party-js';
import {
  StepperIndicator,
  StepperItem,
  StepperRoot,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from 'reka-ui';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconArrowRight from '~icons/mdi/arrow-right';
import IconCheck from '~icons/mdi/check';
import IconCheckCircle from '~icons/mdi/check-circle';
import IconChevronLeft from '~icons/mdi/chevron-left';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconMagnifyPlusOutline from '~icons/mdi/magnify-plus-outline';
import IconPartyPopper from '~icons/mdi/party-popper';
import IconShieldCheckOutline from '~icons/mdi/shield-check-outline';
import Const from '@/classes/const';
import ManagerShareUrlSection from '@/components/manager/ManagerShareUrlSection.vue';
import type { ManagerShareContext } from '@/composables/useManagerShare';
import { assetUrl, cn } from '@/lib/utils';
import {
  UiButton,
  UiCard,
  UiImageLightbox,
  UiNumberInput,
  type LightboxImage,
} from '@/components/ui';

interface Props {
  manager: ManagerShareContext;
  hasExistingShipStock: boolean;
  includeUnLockedShip: boolean;
  includeUnLockedItem: boolean;
  importMinLevel: number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:includeUnLockedShip': [value: boolean];
  'update:includeUnLockedItem': [value: boolean];
  'update:importMinLevel': [value: number];
  openTab: [tab: 'ships' | 'items' | 'share'];
  closeGuide: [];
}>();

const { t, locale } = useI18n();

const TOTAL_STEPS = 7;
const currentStep = ref(1);
const shipInputText = ref('');
const itemInputText = ref('');
const justReflectedShip = ref(false);
const justReflectedItem = ref(false);
const stepperCardRef = ref<HTMLElement | null>(null);

const lightboxOpen = ref(false);
const lightboxImages = ref<LightboxImage[]>([]);
const lightboxIndex = ref(0);

let autoAdvanceTimer: ReturnType<typeof setTimeout> | null = null;

const steps = computed(() => [
  { step: 1, title: t('Database.手順タイトル1') },
  { step: 2, title: t('Database.手順タイトル2') },
  { step: 3, title: t('Database.手順タイトル3') },
  { step: 4, title: t('Database.手順タイトル4') },
  { step: 5, title: t('Database.手順タイトル5') },
  { step: 6, title: t('Database.手順タイトル6') },
  { step: 7, title: t('Database.手順タイトル7') },
]);

const currentStepMeta = computed(
  () => steps.value.find((item) => item.step === currentStep.value) ?? steps.value[0],
);

const progressPercent = computed(() => (currentStep.value / TOTAL_STEPS) * 100);

const step1Images = computed<LightboxImage[]>(() => [
  {
    src: assetUrl('./img/tutorial/step1.webp'),
    alt: `1. ${t('Database.手順タイトル1')}`,
    caption: t('Database.手順1'),
  },
  {
    src: assetUrl('./img/tutorial/step1-2.webp'),
    alt: `1-2. ${t('Database.手順タイトル1')}`,
    caption: `※ ${t('Database.下記はGoogle Chromeの場合です。')}`,
  },
]);

const step2Images = computed<LightboxImage[]>(() => [
  {
    src: assetUrl('./img/tutorial/step2.webp'),
    alt: `2. ${t('Database.手順タイトル2')}`,
    caption: t('Database.手順2'),
  },
]);

const step3Images = computed<LightboxImage[]>(() => [
  {
    src: assetUrl('./img/tutorial/step3.webp'),
    alt: `3. ${t('Database.手順タイトル3')}`,
    caption: t('Database.手順3'),
  },
  {
    src: assetUrl('./img/tutorial/step3-1.webp'),
    alt: `3-1. ${t('Database.手順タイトル3')}`,
    caption: `※ ${t('Database.ブラウザによって一部表記が変わります。')}`,
  },
]);

const step5Images = computed<LightboxImage[]>(() => [
  {
    src: assetUrl('./img/tutorial/step5.webp'),
    alt: `5. ${t('Database.手順タイトル5')}`,
    caption: t('Database.手順5'),
  },
]);

const hasShipData = computed(
  () => props.manager.shipReflectedInSession.value || props.hasExistingShipStock,
);
const hasShipShareWarning = computed(() =>
  props.manager.shareWarnings.value.some(
    (code) => code === 'ship_empty' || code === 'ship_stale' || code === 'no_expand',
  ),
);
const hasItemShareWarning = computed(() =>
  props.manager.shareWarnings.value.some(
    (code) => code === 'item_empty' || code === 'item_stale',
  ),
);

function isStepDone(step: number): boolean {
  if (step === 4) return props.manager.shipReflectedInSession.value;
  if (step === 6) return props.manager.itemReflectedInSession.value;
  if (step === 7) return Boolean(props.manager.createdURL.value);
  return step < currentStep.value;
}

function clearAutoAdvanceTimer(): void {
  if (autoAdvanceTimer !== null) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
}

function fireCelebration(target: HTMLElement | null, level: 'step' | 'complete'): void {
  if (typeof window === 'undefined' || !target) return;
  try {
    confetti(
      target,
      level === 'step'
        ? { count: 24, spread: 50, startVelocity: 700 }
        : { count: 36, spread: 65, startVelocity: 850 },
    );
  } catch {
    // 演出失敗時も反映フローを妨げない
  }
}

function openLightbox(images: LightboxImage[], index: number): void {
  lightboxImages.value = images;
  lightboxIndex.value = index;
  lightboxOpen.value = true;
}

function goToStep(step: number): void {
  currentStep.value = Math.min(Math.max(step, 1), TOTAL_STEPS);
}

function goPrev(): void {
  if (currentStep.value > 1) {
    currentStep.value -= 1;
  }
}

function goNext(): void {
  if (currentStep.value < TOTAL_STEPS) {
    currentStep.value += 1;
  }
}

async function handleImportShip(): Promise<void> {
  await props.manager.importFromJson(shipInputText.value, {
    includeUnLockedShip: props.includeUnLockedShip,
    includeUnLockedItem: props.includeUnLockedItem,
    importMinLevel: props.importMinLevel,
  });
}

async function handleImportItem(): Promise<void> {
  await props.manager.importFromJson(itemInputText.value, {
    includeUnLockedShip: props.includeUnLockedShip,
    includeUnLockedItem: props.includeUnLockedItem,
    importMinLevel: props.importMinLevel,
  });
}

watch(
  () => props.manager.shipReflectCount.value,
  (next, prev) => {
    if (next <= prev) return;
    if (currentStep.value === 4) {
      shipInputText.value = '';
      justReflectedShip.value = true;
      fireCelebration(stepperCardRef.value, 'step');
      clearAutoAdvanceTimer();
      autoAdvanceTimer = setTimeout(() => {
        autoAdvanceTimer = null;
        if (currentStep.value === 4) {
          currentStep.value = 5;
        }
      }, 1400);
    }
  },
);

watch(
  () => props.manager.itemReflectCount.value,
  (next, prev) => {
    if (next <= prev) return;
    if (currentStep.value === 6) {
      itemInputText.value = '';
      justReflectedItem.value = true;
      fireCelebration(stepperCardRef.value, 'complete');
      clearAutoAdvanceTimer();
      autoAdvanceTimer = setTimeout(() => {
        autoAdvanceTimer = null;
        if (currentStep.value === 6) {
          currentStep.value = 7;
        }
      }, 1400);
    } else if (currentStep.value === 4) {
      shipInputText.value = '';
      fireCelebration(stepperCardRef.value, 'step');
    }
  },
);

watch(
  () => props.manager.requestedGuideStep.value,
  (req) => {
    if (!req) return;
    goToStep(req.step);
    props.manager.clearRequestedGuideStep();
  },
  { immediate: true },
);

watch(currentStep, () => {
  clearAutoAdvanceTimer();
  justReflectedShip.value = false;
  justReflectedItem.value = false;
});

onBeforeUnmount(() => {
  clearAutoAdvanceTimer();
});
</script>

<template>
  <div ref="stepperCardRef">
    <UiCard class="overflow-hidden">
      <StepperRoot
        v-model="currentStep"
        :linear="false"
        class="flex flex-col"
      >
        <!-- Stepper header (Desktop) -->
        <div class="hidden border-b border-border-subtle bg-elevated/70 px-4 py-3.5 md:block">
          <div class="flex items-start">
            <StepperItem
              v-for="(item, idx) in steps"
              :key="item.step"
              :step="item.step"
              :completed="isStepDone(item.step)"
              class="group relative flex flex-1 flex-col items-center gap-1.5"
            >
              <StepperSeparator
                v-if="idx < steps.length - 1"
                :class="cn(
                  'pointer-events-none absolute top-3.5 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-0.5 rounded-full transition-colors',
                  isStepDone(item.step) ? 'bg-status-success' : 'bg-border-strong/70',
                )"
              />
              <StepperTrigger
                class="relative z-10 flex cursor-pointer flex-col items-center gap-1.5 rounded-md px-1 py-0.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
              >
                <StepperIndicator
                  :class="cn(
                    'flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors',
                    isStepDone(item.step)
                      ? 'border-status-success bg-status-success text-white'
                      : item.step === currentStep
                        ? 'border-accent bg-accent text-accent-foreground shadow-sm'
                        : 'border-border-strong bg-surface text-text-muted group-hover:border-accent/60 group-hover:text-text-primary',
                  )"
                >
                  <IconCheck v-if="isStepDone(item.step)" class="h-4 w-4" />
                  <span v-else>{{ item.step }}</span>
                </StepperIndicator>
                <StepperTitle
                  :class="cn(
                    'max-w-[104px] text-[11px] leading-tight transition-colors',
                    item.step === currentStep
                      ? 'font-semibold text-text-primary'
                      : isStepDone(item.step)
                        ? 'font-medium text-status-success'
                        : 'text-text-muted group-hover:text-text-secondary',
                  )"
                >
                  {{ item.title }}
                </StepperTitle>
              </StepperTrigger>
            </StepperItem>
          </div>
        </div>

        <!-- Stepper header (Mobile) -->
        <div class="space-y-2.5 border-b border-border-subtle bg-elevated/70 px-3.5 py-3 md:hidden">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold text-text-primary">
              {{ currentStep }}. {{ currentStepMeta.title }}
            </p>
            <span class="shrink-0 text-[11px] font-medium text-text-muted tabular-nums">
              Step {{ currentStep }} / {{ TOTAL_STEPS }}
            </span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              class="h-full rounded-full bg-accent transition-all duration-300"
              :style="{ width: `${progressPercent}%` }"
            ></div>
          </div>
          <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              v-for="item in steps"
              :key="`m-${item.step}`"
              type="button"
              :class="cn(
                'inline-flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-full border px-2 text-xs font-semibold tabular-nums transition-colors',
                isStepDone(item.step)
                  ? 'border-status-success bg-status-success text-white'
                  : item.step === currentStep
                    ? 'border-accent bg-accent text-accent-foreground'
                    : 'border-border-strong bg-surface text-text-muted',
              )"
              @click="goToStep(item.step)"
            >
              <IconCheck v-if="isStepDone(item.step)" class="h-3.5 w-3.5" />
              <span v-else>{{ item.step }}</span>
            </button>
          </div>
        </div>

        <!-- Step content area -->
        <div class="space-y-4 p-4 sm:p-5">
          <!-- Step 1 -->
          <div v-if="currentStep === 1" class="space-y-3">
            <div
              v-if="locale === 'ja'"
              class="flex items-start gap-2.5 rounded-lg border border-status-warning/40 bg-status-warning-soft/50 px-3.5 py-2.5 text-xs leading-relaxed text-text-primary"
            >
              <IconShieldCheckOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <div>
                <p>以下の手順は、艦これサーバーから正常に送られてきた情報を、通常のブラウザの機能を使って閲覧しているだけのものであり、</p>
                <p class="font-semibold">艦これサーバーへの不正なアクセスや、通常プレイ以外の方法でサーバーへの接続を試みるものではありません。</p>
              </div>
            </div>

            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                1. {{ t('Database.手順タイトル1') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順1') }}
              </p>
            </div>
            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                v-for="(img, idx) in step1Images"
                :key="img.src"
                type="button"
                class="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-border-subtle bg-elevated p-2 text-left transition-colors hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                @click="openLightbox(step1Images, idx)"
              >
                <img
                  :src="img.src"
                  :alt="img.alt"
                  draggable="false"
                  class="max-h-[280px] w-full rounded object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                />
                <span class="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface/90 px-2 py-1 text-[11px] font-medium text-text-secondary shadow-sm backdrop-blur-xs">
                  <IconMagnifyPlusOutline class="h-3.5 w-3.5" />
                  <span>{{ t('Database.クリックで拡大') }}</span>
                </span>
              </button>
            </div>
            <p class="text-xs text-text-muted">
              ※ {{ t('Database.下記はGoogle Chromeの場合です。') }}
            </p>
          </div>

          <!-- Step 2 -->
          <div v-else-if="currentStep === 2" class="space-y-3">
            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                2. {{ t('Database.手順タイトル2') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順2') }}
              </p>
            </div>
            <button
              type="button"
              class="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-border-subtle bg-elevated p-2 text-left transition-colors hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
              @click="openLightbox(step2Images, 0)"
            >
              <img
                :src="step2Images[0].src"
                :alt="step2Images[0].alt"
                draggable="false"
                class="max-h-[360px] w-full rounded object-contain transition-transform duration-200 group-hover:scale-[1.01]"
              />
              <span class="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface/90 px-2 py-1 text-[11px] font-medium text-text-secondary shadow-sm backdrop-blur-xs">
                <IconMagnifyPlusOutline class="h-3.5 w-3.5" />
                <span>{{ t('Database.クリックで拡大') }}</span>
              </span>
            </button>
          </div>

          <!-- Step 3 -->
          <div v-else-if="currentStep === 3" class="space-y-3">
            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                3. {{ t('Database.手順タイトル3') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順3') }}
              </p>
            </div>
            <div class="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3 py-2 text-xs text-text-primary">
              <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <span class="font-medium">{{ t('Database.注意事項') }}</span>
            </div>
            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                v-for="(img, idx) in step3Images"
                :key="img.src"
                type="button"
                class="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-border-subtle bg-elevated p-2 text-left transition-colors hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
                @click="openLightbox(step3Images, idx)"
              >
                <img
                  :src="img.src"
                  :alt="img.alt"
                  draggable="false"
                  class="max-h-[280px] w-full rounded object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                />
                <span class="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface/90 px-2 py-1 text-[11px] font-medium text-text-secondary shadow-sm backdrop-blur-xs">
                  <IconMagnifyPlusOutline class="h-3.5 w-3.5" />
                  <span>{{ t('Database.クリックで拡大') }}</span>
                </span>
              </button>
            </div>
            <p class="text-xs text-text-muted">
              ※ {{ t('Database.ブラウザによって一部表記が変わります。') }}
            </p>
          </div>

          <!-- Step 4: Ship import -->
          <div v-else-if="currentStep === 4" class="space-y-3">
            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                4. {{ t('Database.手順タイトル4') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順4') }}
              </p>
            </div>

            <div
              v-if="justReflectedShip"
              class="flex items-start gap-2.5 rounded-lg border border-status-success/50 bg-status-success-soft/70 px-3.5 py-3 text-xs text-text-primary"
            >
              <IconPartyPopper class="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
              <div class="space-y-0.5">
                <p class="text-sm font-semibold text-status-success">
                  {{ t('Database.艦隊の反映が完了しました！') }}
                </p>
                <p class="text-text-secondary">
                  {{ t('Database.続いて装備の反映に移ります！') }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-elevated/60 p-3">
              <div class="inline-flex rounded-md border border-border-strong bg-surface p-0.5">
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    props.includeUnLockedShip
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="emit('update:includeUnLockedShip', true)"
                >
                  {{ t('Database.未ロックの艦娘も含める') }}
                </button>
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    !props.includeUnLockedShip
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="emit('update:includeUnLockedShip', false)"
                >
                  {{ t('Database.ロック済みの艦娘のみ') }}
                </button>
              </div>

              <label class="inline-flex items-center gap-2 text-xs text-text-secondary">
                <span>{{ t('Database.取込Lv下限') }}</span>
                <UiNumberInput
                  :model-value="props.importMinLevel"
                  :min="1"
                  :max="Const.MAX_LEVEL"
                  class="h-8 w-24 tabular-nums"
                  @update:model-value="(v) => emit('update:importMinLevel', v)"
                />
              </label>
            </div>

            <textarea
              v-model="shipInputText"
              rows="5"
              spellcheck="false"
              :placeholder="t('Database.反映エリア')"
              class="w-full resize-y rounded-md border border-border-strong bg-elevated px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
            ></textarea>
            <UiButton variant="primary" size="sm" class="w-full" @click="handleImportShip">
              {{ t('Database.反映') }}
            </UiButton>
          </div>

          <!-- Step 5: require_info -->
          <div v-else-if="currentStep === 5" class="space-y-3">
            <div
              v-if="props.manager.shipReflectedInSession.value"
              class="flex items-start gap-2.5 rounded-lg border border-status-success/50 bg-status-success-soft/60 px-3.5 py-2.5 text-xs text-text-primary"
            >
              <IconCheckCircle class="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
              <div class="space-y-0.5">
                <p class="font-semibold text-status-success">
                  {{ t('Database.艦隊の反映が完了しました！') }}
                </p>
                <p class="text-text-secondary">
                  {{ t('Database.続いて装備の反映に移ります！') }}
                </p>
              </div>
            </div>

            <div
              v-if="props.manager.shipReflectedInSession.value && props.manager.hasNoExpandedShip.value"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3.5 py-2.5 text-xs text-text-primary"
            >
              <div class="flex items-start gap-2">
                <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
                <span>{{ t('Database.補強増設0隻共有警告') }}</span>
              </div>
              <UiButton variant="outline" size="xs" @click="goToStep(3)">
                {{ t('Database.手順3に戻る') }}
              </UiButton>
            </div>

            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                5. {{ t('Database.手順タイトル5') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順5') }}
              </p>
            </div>

            <div class="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning-soft/60 px-3 py-2 text-xs text-text-primary">
              <IconAlertOutline class="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <span class="font-medium">{{ t('Database.注意事項') }}</span>
            </div>

            <button
              type="button"
              class="group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border border-border-subtle bg-elevated p-2 text-left transition-colors hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
              @click="openLightbox(step5Images, 0)"
            >
              <img
                :src="step5Images[0].src"
                :alt="step5Images[0].alt"
                draggable="false"
                class="max-h-[360px] w-full rounded object-contain transition-transform duration-200 group-hover:scale-[1.01]"
              />
              <span class="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface/90 px-2 py-1 text-[11px] font-medium text-text-secondary shadow-sm backdrop-blur-xs">
                <IconMagnifyPlusOutline class="h-3.5 w-3.5" />
                <span>{{ t('Database.クリックで拡大') }}</span>
              </span>
            </button>
          </div>

          <!-- Step 6: Equipment import -->
          <div v-else-if="currentStep === 6" class="space-y-3">
            <div class="space-y-1">
              <h3 class="text-sm font-semibold text-text-primary">
                6. {{ t('Database.手順タイトル6') }}
              </h3>
              <p class="text-xs leading-relaxed text-text-secondary">
                {{ t('Database.手順4') }}
              </p>
            </div>

            <div
              v-if="justReflectedItem"
              class="flex items-start gap-2.5 rounded-lg border border-status-success/50 bg-status-success-soft/70 px-3.5 py-3 text-xs text-text-primary"
            >
              <IconPartyPopper class="mt-0.5 h-5 w-5 shrink-0 text-status-success" />
              <div class="space-y-0.5">
                <p class="text-sm font-semibold text-status-success">
                  {{ t('Database.装備の反映が完了しました！') }}
                </p>
                <p class="text-text-secondary">
                  {{ t('Database.続いて共有URL発行に進みます！') }}
                </p>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-elevated/60 p-3">
              <div class="inline-flex rounded-md border border-border-strong bg-surface p-0.5">
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    props.includeUnLockedItem
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="emit('update:includeUnLockedItem', true)"
                >
                  {{ t('Database.未ロックの装備も含める') }}
                </button>
                <button
                  type="button"
                  :class="cn(
                    'cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors',
                    !props.includeUnLockedItem
                      ? 'bg-accent text-accent-foreground shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                  )"
                  @click="emit('update:includeUnLockedItem', false)"
                >
                  {{ t('Database.ロック済みの装備のみ') }}
                </button>
              </div>
            </div>

            <textarea
              v-model="itemInputText"
              rows="5"
              spellcheck="false"
              :placeholder="t('Database.反映エリア')"
              class="w-full resize-y rounded-md border border-border-strong bg-elevated px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus-visible:border-ring-focus focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
            ></textarea>
            <UiButton variant="primary" size="sm" class="w-full" @click="handleImportItem">
              {{ t('Database.反映') }}
            </UiButton>
          </div>

          <!-- Step 7: Create Share URL -->
          <div v-else-if="currentStep === 7" class="space-y-4">
            <div
              v-if="props.manager.itemReflectedInSession.value"
              class="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-status-success/50 bg-status-success-soft/60 p-3.5"
            >
              <div class="flex items-center gap-2">
                <IconPartyPopper class="h-5 w-5 shrink-0 text-status-success" />
                <p class="text-sm font-semibold text-status-success">
                  {{
                    hasShipData
                      ? t('Database.艦隊と装備の反映がすべて完了しました！')
                      : t('Database.装備の反映が完了しました！')
                  }}
                </p>
              </div>
              <UiButton variant="outline" size="xs" @click="emit('openTab', 'items')">
                <span>{{ t('Database.装備一覧を見る') }}</span>
                <IconArrowRight class="h-3.5 w-3.5" />
              </UiButton>
            </div>

            <div class="space-y-3">
              <h3 class="text-sm font-semibold text-text-primary">
                7. {{ t('Database.手順タイトル7') }}
              </h3>
              <ManagerShareUrlSection :manager="props.manager" hide-heading>
                <template #warning-action>
                  <div class="flex flex-wrap items-center gap-2">
                    <UiButton v-if="hasShipShareWarning" variant="outline" size="xs" @click="goToStep(3)">
                      {{ t('Database.手順3に戻る') }}
                    </UiButton>
                    <UiButton v-if="hasItemShareWarning" variant="outline" size="xs" @click="goToStep(5)">
                      {{ t('Database.手順5に戻る') }}
                    </UiButton>
                  </div>
                </template>
              </ManagerShareUrlSection>
            </div>
          </div>
        </div>

        <!-- Bottom navigation -->
        <div class="flex items-center justify-between gap-2 border-t border-border-subtle bg-elevated/50 px-4 py-3">
          <UiButton
            variant="outline"
            size="sm"
            :disabled="currentStep <= 1"
            @click="goPrev"
          >
            <IconChevronLeft class="h-4 w-4" />
            <span>{{ t('Database.前の手順') }}</span>
          </UiButton>

          <span class="text-xs font-medium text-text-muted tabular-nums">
            Step {{ currentStep }} / {{ TOTAL_STEPS }}
          </span>

          <UiButton
            v-if="currentStep < TOTAL_STEPS"
            :variant="currentStep === 4 || currentStep === 6 ? 'outline' : 'primary'"
            size="sm"
            @click="goNext"
          >
            <span>{{ t('Database.次の手順') }}</span>
            <IconChevronRight class="h-4 w-4" />
          </UiButton>
          <UiButton
            v-else
            variant="outline"
            size="sm"
            @click="emit('closeGuide')"
          >
            <span>{{ t('Database.ガイドを閉じる') }}</span>
          </UiButton>
        </div>
      </StepperRoot>
    </UiCard>

    <UiImageLightbox
      v-model:open="lightboxOpen"
      :images="lightboxImages"
      :initial-index="lightboxIndex"
    />
  </div>
</template>
