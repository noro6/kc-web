<script setup lang="ts">
import { ref } from 'vue';
import IconCheck from '~icons/mdi/check';
import IconWeatherNight from '~icons/mdi/weather-night';
import IconWhiteBalanceSunny from '~icons/mdi/white-balance-sunny';
import IconInformationOutline from '~icons/mdi/information-outline';
import {
  THEME_COLOR_OPTIONS,
  THEME_MODE_OPTIONS,
  useTheme,
} from '@/composables/useTheme';
import {
  UiAccordion,
  UiBadge,
  UiButton,
  UiCard,
  UiDialog,
  UiDrawer,
  UiInput,
  UiPopover,
  UiSelect,
  UiSlider,
  UiSwitch,
  UiTabs,
  UiTabsContent,
  UiTabsList,
  UiTabsTrigger,
  UiTooltip,
} from '@/components/ui';

const { themeColor, themeMode, densityMode, setTheme, toggleDensity } = useTheme();

const demoInput = ref('烈風改二');
const demoSelect = ref('as');
const demoSwitch = ref(true);
const demoRange = ref([20, 80]);
const demoSingle = ref([6]);
const dialogOpen = ref(false);
const drawerOpen = ref(false);

const selectOptions = [
  { value: 'as-plus', label: '制空権確保 (AS+)', hint: '3.0x 以上' },
  { value: 'as', label: '航空優勢 (AS)', hint: '1.5x 以上' },
  { value: 'ap', label: '航空均衡 (AP)', hint: '2/3 超' },
  { value: 'ad', label: '航空劣勢 (AD)', hint: '1/3 超' },
];

const accordionItems = [
  { value: 'a', title: 'アクセシビリティとキーボード操作', meta: 'Reka UI' },
  { value: 'b', title: 'CSS 変数トークンの保守性', meta: 'OKLCH' },
];
</script>

<template>
  <div class="flex flex-col gap-3 p-3 sm:p-4">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h1 class="text-base font-semibold text-text-primary">10 テーマ ＆ UI プリミティブ一覧</h1>
        <p class="text-xs text-text-secondary">
          <code class="font-mono">color</code> 5 系統 × <code class="font-mono">mode</code> 2 種の OKLCH テーマと、<code class="font-mono">src/components/ui/</code> の全基本部品を確認できます。
        </p>
      </div>
      <div class="flex items-center gap-2">
        <UiButton variant="secondary" size="sm" @click="toggleDensity">
          表示密度: {{ densityMode === 'compact' ? '高密度' : '標準' }}
        </UiButton>
        <RouterLink
          to="/aircalc"
          class="inline-flex h-7 items-center rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground hover:bg-accent-hover"
        >
          シミュレータ PoC へ戻る
        </RouterLink>
      </div>
    </div>

    <!-- 10-theme matrix -->
    <UiCard title="10 テーマ マトリクス（クリックで即時切替）">
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <template v-for="mode in THEME_MODE_OPTIONS" :key="mode.id">
          <button
            v-for="opt in THEME_COLOR_OPTIONS"
            :key="`${opt.id}-${mode.id}`"
            type="button"
            :class="[
              'flex cursor-pointer flex-col gap-1.5 rounded-lg border p-2.5 text-left transition-all',
              themeColor === opt.id && themeMode === mode.id
                ? 'border-accent bg-accent-soft ring-1 ring-accent'
                : 'border-border-subtle bg-elevated hover:border-border-strong',
            ]"
            @click="setTheme(opt.id, mode.id)"
          >
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <span
                  class="h-4 w-4 rounded-full border border-black/15 dark:border-white/25"
                  :style="{ backgroundColor: mode.id === 'dark' ? opt.swatchDark : opt.swatchLight }"
                ></span>
                <span class="text-xs font-semibold text-text-primary">{{ opt.label }}</span>
              </div>
              <IconCheck v-if="themeColor === opt.id && themeMode === mode.id" class="h-3.5 w-3.5 text-accent" />
              <IconWeatherNight v-else-if="mode.id === 'dark'" class="h-3.5 w-3.5 text-text-muted" />
              <IconWhiteBalanceSunny v-else class="h-3.5 w-3.5 text-text-muted" />
            </div>
            <div class="text-[10px] text-text-muted">{{ mode.label }} · {{ opt.description }}</div>
          </button>
        </template>
      </div>
    </UiCard>

    <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <!-- Buttons & Badges -->
      <UiCard title="Button / Badge / Air State トークン">
        <div class="flex flex-col gap-3">
          <div class="flex flex-wrap gap-1.5">
            <UiButton variant="primary">Primary</UiButton>
            <UiButton variant="secondary">Secondary</UiButton>
            <UiButton variant="soft">Soft</UiButton>
            <UiButton variant="outline">Outline</UiButton>
            <UiButton variant="ghost">Ghost</UiButton>
            <UiButton variant="danger">Danger</UiButton>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <UiBadge variant="as-plus">AS+ 確保</UiBadge>
            <UiBadge variant="as">AS 優勢</UiBadge>
            <UiBadge variant="ap">AP 均衡</UiBadge>
            <UiBadge variant="ad">AD 劣勢</UiBadge>
            <UiBadge variant="ai">AI 喪失</UiBadge>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <UiBadge variant="neutral">Neutral</UiBadge>
            <UiBadge variant="accent">Accent</UiBadge>
            <UiBadge variant="success">Success</UiBadge>
            <UiBadge variant="warning">Warning</UiBadge>
            <UiBadge variant="danger">Danger</UiBadge>
            <UiBadge variant="info">Info</UiBadge>
          </div>
        </div>
      </UiCard>

      <!-- Form Controls -->
      <UiCard title="Input / Select / Switch / Slider">
        <div class="flex flex-col gap-3">
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <UiInput v-model="demoInput" placeholder="装備名検索..." />
            <UiSelect v-model="demoSelect" :options="selectOptions" />
          </div>
          <div class="flex items-center justify-between gap-2">
            <UiSwitch v-model="demoSwitch" label="熟練度MAXを自動適用" />
            <UiTooltip text="Reka UI Tooltip の確認用テキスト" side="left">
              <span class="inline-flex cursor-help items-center gap-1 text-xs text-text-muted">
                <IconInformationOutline class="h-3.5 w-3.5" />
                ホバーで確認
              </span>
            </UiTooltip>
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div class="mb-0.5 flex justify-between text-[10px] text-text-muted tabular-nums">
                <span>単一スライダー（改修値）</span>
                <span>★{{ demoSingle[0] }}</span>
              </div>
              <UiSlider v-model="demoSingle" :min="0" :max="10" />
            </div>
            <div>
              <div class="mb-0.5 flex justify-between text-[10px] text-text-muted tabular-nums">
                <span>範囲スライダー（Lv）</span>
                <span>{{ demoRange[0] }}〜{{ demoRange[1] }}</span>
              </div>
              <UiSlider v-model="demoRange" :min="1" :max="185" />
            </div>
          </div>
        </div>
      </UiCard>

      <!-- Tabs & Overlays -->
      <UiCard title="Tabs / Popover / Dialog / Drawer">
        <div class="flex flex-col gap-3">
          <UiTabs default-value="tab1">
            <UiTabsList>
              <UiTabsTrigger value="tab1">概要</UiTabsTrigger>
              <UiTabsTrigger value="tab2">統計</UiTabsTrigger>
              <UiTabsTrigger value="tab3">互換性</UiTabsTrigger>
            </UiTabsList>
            <UiTabsContent value="tab1" class="rounded border border-border-subtle bg-elevated p-2.5 text-xs text-text-secondary">
              全 10 テーマで明度階層・ボーダー・可読性を揃えています。
            </UiTabsContent>
            <UiTabsContent value="tab2" class="rounded border border-border-subtle bg-elevated p-2.5 text-xs text-text-secondary">
              数値は <code class="font-mono">tabular-nums</code> で桁位置を統一しています。
            </UiTabsContent>
            <UiTabsContent value="tab3" class="rounded border border-border-subtle bg-elevated p-2.5 text-xs text-text-secondary">
              旧 <code class="font-mono">SiteSetting.themeDetail</code> 6 種は <code class="font-mono">mapLegacyTheme</code> で自動変換されます。
            </UiTabsContent>
          </UiTabs>

          <div class="flex flex-wrap gap-2">
            <UiPopover align="start" class="w-64">
              <template #trigger>
                <UiButton variant="secondary">Popover を開く</UiButton>
              </template>
              <div class="text-xs text-text-secondary">
                コンテキストを切らさない軽量ポップオーバー。機体差し替えやテーマ切替に使用します。
              </div>
            </UiPopover>
            <UiButton variant="secondary" @click="dialogOpen = true">Dialog を開く</UiButton>
            <UiButton variant="primary" @click="drawerOpen = true">Drawer を開く</UiButton>
          </div>
        </div>
      </UiCard>

      <!-- Accordion -->
      <UiCard title="Accordion">
        <UiAccordion :items="accordionItems" :default-value="['a']">
          <template #item-a>
            キーボード操作・フォーカストラップ・ESC 閉じなどの挙動を Reka UI に委譲しています。
          </template>
          <template #item-b>
            各画面は原則 <code class="font-mono">src/components/ui/</code> とセマンティックトークンだけで組み上げ、<code class="font-mono">!important</code> を禁止しています。
          </template>
        </UiAccordion>
      </UiCard>
    </div>

    <UiDialog
      v-model:open="dialogOpen"
      title="確認ダイアログ（UiDialog）"
      description="削除確認や短い入力フォームに限定して使用します。"
    >
      <p class="text-xs text-text-secondary">
        旧 <code class="font-mono">v-dialog</code> 105 箇所は、一覧文脈を保つため Drawer / Popover / クイック検索へ適宜整理します。
      </p>
      <template #footer>
        <UiButton variant="ghost" @click="dialogOpen = false">キャンセル</UiButton>
        <UiButton variant="primary" @click="dialogOpen = false">OK</UiButton>
      </template>
    </UiDialog>

    <UiDrawer
      v-model:open="drawerOpen"
      title="スライドオーバードロワー（UiDrawer）"
      description="艦娘編集や戦闘詳細内訳など、背面を見比べたい操作に最適です。"
    >
      <p class="text-xs leading-relaxed text-text-secondary">
        右端からスライド表示されます。ESC キーまたは背景クリックで閉じられます。
      </p>
    </UiDrawer>
  </div>
</template>
