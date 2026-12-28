<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconBriefcaseVariant from '~icons/mdi/briefcase-variant';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import IconPin from '~icons/mdi/pin';
import IconPlus from '~icons/mdi/plus';
import ItemPreset from '@/classes/item/itemPreset';
import type { AACIPresetItem, EvaluatedPreset } from '@/composables/itemPresetLogic';
import { useItemPresetActions } from '@/composables/useItemPresetActions';
import { useItemPresetTrayStore, type ItemPresetScopeFilter } from '@/stores/itemPresetTray';
import { useSaveDataStore } from '@/stores/saveData';
import { useSettingStore } from '@/stores/setting';
import { UiButton, UiDrawer, UiInput, UiTooltip } from '@/components/ui';
import ItemPresetAaciTab from './ItemPresetAaciTab.vue';
import ItemPresetCard from './ItemPresetCard.vue';
import ItemPresetEditorDialog from './ItemPresetEditorDialog.vue';
import ItemPresetTargetSection from './ItemPresetTargetSection.vue';

const { t, locale } = useI18n();
const trayStore = useItemPresetTrayStore();
const saveDataStore = useSaveDataStore();
const settingStore = useSettingStore();
const actions = useItemPresetActions();

const isMobile = ref(false);
const keyword = ref('');
const editorOpen = ref(false);
const editorIsNew = ref(true);
const editorDraft = shallowRef<ItemPreset | null>(null);

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const isFiltering = computed(() => keyword.value.trim().length > 0 || trayStore.onlyCompatible);

function syncViewport(): void {
  if (typeof window === 'undefined') return;
  isMobile.value = window.innerWidth < 640;
}

onMounted(() => {
  syncViewport();
  window.addEventListener('resize', syncViewport);
});

watch(() => saveDataStore.mainDeckId, () => trayStore.clearTarget());

onBeforeUnmount(() => {
  trayStore.clearTarget();
  window.removeEventListener('resize', syncViewport);
});

const selectedAirbaseIndex = computed(() => (
  trayStore.target?.kind === 'airbase' ? trayStore.target.airbaseIndex : null
));

function matchesKeyword(evaluated: EvaluatedPreset, q: string): boolean {
  if (!q) return true;
  if (evaluated.preset.name.toLowerCase().includes(q)) return true;
  if ((evaluated.preset.memo ?? '').toLowerCase().includes(q)) return true;
  for (let i = 0; i < evaluated.slots.length; i += 1) {
    const m = evaluated.slots[i].master;
    if (!m) continue;
    const translated = needTrans.value ? String(t(m.name)) : m.name;
    if (m.name.toLowerCase().includes(q) || translated.toLowerCase().includes(q)) return true;
  }
  const exM = evaluated.exSlot?.master;
  if (exM) {
    const translated = needTrans.value ? String(t(exM.name)) : exM.name;
    if (exM.name.toLowerCase().includes(q) || translated.toLowerCase().includes(q)) return true;
  }
  return false;
}

const scopedPresets = computed(() => {
  const filter = trayStore.scopeFilter;
  if (filter === 'all') return actions.evaluatedPresets.value;
  return actions.evaluatedPresets.value.filter((ev) => ev.scope === filter);
});

const visiblePresets = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  const hasTarget = Boolean(actions.targetObject.value);
  return scopedPresets.value.filter((ev) => {
    if (hasTarget && trayStore.onlyCompatible && ev.compatibilityLevel === 'incompatible') return false;
    return matchesKeyword(ev, q);
  });
});

const pinnedPresets = computed(() => visiblePresets.value.filter((ev) => ev.preset.pinned));
const unpinnedPresets = computed(() => visiblePresets.value.filter((ev) => !ev.preset.pinned));

const scopeOptions: { value: ItemPresetScopeFilter; labelKey: string }[] = [
  { value: 'ship', labelKey: 'Fleet.艦娘' },
  { value: 'airbase', labelKey: 'UI.基地' },
  { value: 'all', labelKey: 'ItemList.すべて' },
];

function openCreateEditor(): void {
  editorDraft.value = actions.createEmptyDraft(
    trayStore.scopeFilter === 'airbase' ? 'airbase' : trayStore.target?.kind === 'airbase' ? 'airbase' : 'ship',
  );
  editorIsNew.value = true;
  editorOpen.value = true;
}

function openEditEditor(evaluated: EvaluatedPreset): void {
  // 用途未設定の旧プリセットは推測した用途で開く（基地用が艦娘用として保存されるのを防ぐ）
  editorDraft.value = Object.assign(new ItemPreset(), evaluated.preset, { scope: evaluated.scope });
  editorIsNew.value = false;
  editorOpen.value = true;
}

async function handleSaveEditor(draft: ItemPreset, isNew: boolean): Promise<void> {
  await actions.savePreset(draft, isNew);
}

function handleExpandUser(evaluated: EvaluatedPreset, forceStock: boolean): void {
  const ok = actions.expandUserPreset(evaluated, forceStock);
  if (ok && isMobile.value) {
    trayStore.closeDrawer();
  }
}

function handleExpandAaci(item: AACIPresetItem, forceStock: boolean): void {
  const ok = actions.expandAACIPreset(item, forceStock);
  if (ok && isMobile.value) {
    trayStore.closeDrawer();
  }
}

function movePreset(group: EvaluatedPreset[], idx: number, delta: -1 | 1): void {
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= group.length) return;
  const visibleIds = group.map((ev) => ev.preset.id);
  void actions.reorderInVisibleGroup(visibleIds, idx, targetIdx);
}
</script>

<template>
  <!-- PC: non-modal right slide tray -->
  <Teleport to="body">
    <Transition
      enter-active-class="transition-transform duration-200 ease-out"
      leave-active-class="transition-transform duration-150 ease-in"
      enter-from-class="translate-x-full"
      leave-to-class="translate-x-full"
    >
      <aside
        v-if="!isMobile && trayStore.drawerOpen"
        class="fixed top-12 right-0 bottom-0 z-40 flex w-[min(94vw,28rem)] flex-col border-l border-border-strong bg-surface text-text-primary shadow-2xl"
      >
        <header class="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-3 py-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <IconBriefcaseVariant class="h-4 w-4 shrink-0 text-accent" />
            <h2 class="truncate text-sm font-semibold text-text-primary">
              {{ t('ItemList.装備プリセット') }}
            </h2>
          </div>

          <UiButton
            variant="ghost"
            size="icon"
            class="h-7 w-7"
            :title="t('Common.閉じる')"
            @click="trayStore.closeDrawer()"
          >
            <IconClose class="h-4 w-4" />
          </UiButton>
        </header>

        <!-- Target zone (ship / airbase / unselected) -->
        <ItemPresetTargetSection
          :target-ship="actions.targetShip.value"
          :target-airbase="actions.targetAirbase.value"
          :target-label="actions.targetLabel.value"
          :target-has-items="actions.targetHasItems.value"
          :fleet-ships="actions.fleetShipsForQuickSwitch.value"
          :airbases="actions.airbases.value"
          :selected-airbase-index="selectedAirbaseIndex"
          :is-defense-mode="actions.isDefenseMode.value"
          @select-ship="(fi, si) => trayStore.setTargetShip(fi, si)"
          @select-airbase="(idx) => trayStore.setTargetAirbase(idx)"
          @create-from-target="actions.createFromTarget()"
        />

        <!-- Preset list header & tabs -->
        <div class="shrink-0 border-b border-border-subtle bg-surface px-3 py-2">
          <div v-if="actions.targetShip.value" class="flex items-center gap-1.5">
            <div class="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-md bg-subtle/70 p-0.5">
              <button
                type="button"
                class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
                :class="trayStore.activeTab === 'user'
                  ? 'bg-surface text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'"
                @click="trayStore.setActiveTab('user')"
              >
                <span class="truncate">{{ t('UI.登録プリセット') }}</span>
                <span
                  class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
                  :class="trayStore.activeTab === 'user' ? 'bg-accent-soft text-accent' : 'bg-surface/80 text-text-muted'"
                >
                  {{ actions.normalizedPresets.value.length }}
                </span>
              </button>
              <button
                type="button"
                class="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium transition-colors"
                :class="trayStore.activeTab === 'aaci'
                  ? 'bg-surface text-text-primary shadow-xs'
                  : 'text-text-secondary hover:text-text-primary'"
                @click="trayStore.setActiveTab('aaci')"
              >
                <span class="truncate">{{ t('UI.対空CI') }}</span>
                <span
                  class="rounded-full px-1.5 text-[10px] font-semibold leading-tight tabular-nums"
                  :class="trayStore.activeTab === 'aaci' ? 'bg-accent-soft text-accent' : 'bg-surface/80 text-text-muted'"
                >
                  {{ actions.aaciTotalCount.value }}
                </span>
              </button>
            </div>
            <UiButton
              v-if="trayStore.activeTab === 'user'"
              variant="secondary"
              size="xs"
              class="h-7 shrink-0 gap-1 px-2 text-[10.5px]"
              @click="openCreateEditor"
            >
              <IconPlus class="h-3.5 w-3.5" />
              <span>{{ t('UI.新規作成') }}</span>
            </UiButton>
          </div>

          <div v-else class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-1.5">
              <IconBriefcaseVariant class="h-3.5 w-3.5 shrink-0 text-text-muted" />
              <span class="truncate text-xs font-semibold text-text-primary">
                {{ t('UI.プリセット一覧') }}
              </span>
              <span class="rounded-full bg-subtle px-1.5 text-[10px] font-semibold leading-tight text-text-secondary tabular-nums">
                {{ actions.normalizedPresets.value.length }}
              </span>
            </div>
            <UiButton variant="secondary" size="xs" class="h-6.5 shrink-0 gap-1 px-2 text-[10.5px]" @click="openCreateEditor">
              <IconPlus class="h-3.5 w-3.5" />
              <span>{{ t('UI.新規作成') }}</span>
            </UiButton>
          </div>

          <!-- User preset filters & search -->
          <div v-if="trayStore.activeTab === 'user' || !actions.targetShip.value" class="mt-2 flex flex-col gap-1.5">
            <!-- Scope filter + compatible toggle -->
            <div class="flex flex-wrap items-center justify-between gap-1.5">
              <div class="flex items-center gap-0.5 rounded bg-subtle/70 p-0.5">
                <button
                  v-for="opt in scopeOptions"
                  :key="opt.value"
                  type="button"
                  class="h-6 cursor-pointer rounded px-2 text-[10.5px] font-medium transition-colors"
                  :class="trayStore.scopeFilter === opt.value
                    ? 'bg-surface text-text-primary shadow-2xs'
                    : 'text-text-secondary hover:text-text-primary'"
                  @click="trayStore.setScopeFilter(opt.value)"
                >
                  {{ t(opt.labelKey) }}
                </button>
              </div>

              <button
                v-if="actions.targetObject.value"
                type="button"
                class="h-6 cursor-pointer rounded border px-2 text-[10.5px] font-medium transition-colors"
                :class="trayStore.onlyCompatible
                  ? 'border-accent/60 bg-accent-soft/45 text-accent'
                  : 'border-border-subtle bg-surface text-text-secondary hover:text-text-primary'"
                @click="trayStore.setOnlyCompatible(!trayStore.onlyCompatible)"
              >
                {{ t('UI.装備可のみ') }}
              </button>
            </div>

            <!-- Expand mode switch (only when stock data exists) -->
            <div v-if="actions.hasStock.value" class="flex items-center justify-between gap-2">
              <div class="grid flex-1 grid-cols-2 gap-0.5 rounded bg-subtle/70 p-0.5">
                <button
                  type="button"
                  class="h-6 cursor-pointer rounded px-1.5 text-[10.5px] font-medium transition-colors"
                  :class="trayStore.expandMode === 'exact'
                    ? 'bg-surface text-text-primary shadow-2xs'
                    : 'text-text-secondary hover:text-text-primary'"
                  @click="trayStore.setExpandMode('exact')"
                >
                  {{ t('UI.登録値そのまま') }}
                </button>
                <UiTooltip :text="t('UI.空き在庫最適化説明')" side="bottom">
                  <button
                    type="button"
                    class="h-6 w-full cursor-pointer rounded px-1.5 text-[10.5px] font-medium transition-colors"
                    :class="trayStore.expandMode === 'stock_best'
                      ? 'bg-surface text-accent shadow-2xs'
                      : 'text-text-secondary hover:text-text-primary'"
                    @click="trayStore.setExpandMode('stock_best')"
                  >
                    {{ t('UI.空き在庫で最適化') }}
                  </button>
                </UiTooltip>
              </div>
            </div>

            <!-- Search -->
            <div class="relative">
              <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <UiInput
                v-model="keyword"
                :placeholder="t('UI.プリセット名・メモ・装備で検索')"
                class="h-7.5 pr-7 pl-8 text-xs"
              />
              <button
                v-if="keyword"
                type="button"
                class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
                @click="keyword = ''"
              >
                <IconClose class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <!-- User presets list canvas -->
        <div
          v-if="trayStore.activeTab === 'user' || !actions.targetShip.value"
          class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-app/75 p-3"
        >
          <div
            v-if="actions.normalizedPresets.value.length === 0"
            class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
          >
            <div class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
              <IconBriefcaseVariant class="h-5 w-5" />
            </div>
            <p class="text-xs font-semibold text-text-primary">{{ t('UI.装備プリセットがありません') }}</p>
            <p class="max-w-[16rem] text-[11px] leading-relaxed text-text-secondary">
              {{ t('UI.装備プリセット案内') }}
            </p>
          </div>

          <template v-else-if="visiblePresets.length > 0">
            <section v-if="pinnedPresets.length > 0" class="flex flex-col gap-1.5">
              <div class="flex items-center gap-1 text-[10px] font-semibold text-accent">
                <IconPin class="h-3 w-3" />
                <span>{{ t('UI.ピン留め') }}</span>
                <span class="tabular-nums">({{ pinnedPresets.length }})</span>
              </div>
              <ItemPresetCard
                v-for="(ev, idx) in pinnedPresets"
                :key="`pin-${ev.preset.id}`"
                :evaluated="ev"
                :expand-mode="trayStore.expandMode"
                :has-target="Boolean(actions.targetObject.value)"
                :can-overwrite="actions.targetHasItems.value"
                :show-scope-badge="trayStore.scopeFilter === 'all'"
                :show-move-buttons="!isFiltering && pinnedPresets.length > 1"
                :can-move-up="idx > 0"
                :can-move-down="idx < pinnedPresets.length - 1"
                can-drag
                @expand="(force) => handleExpandUser(ev, force)"
                @overwrite="actions.overwriteFromTarget(ev.preset.id)"
                @edit="openEditEditor(ev)"
                @duplicate="actions.duplicatePreset(ev.preset.id)"
                @toggle-pin="actions.togglePin(ev.preset.id)"
                @remove="actions.deletePreset(ev.preset.id)"
                @move-up="movePreset(pinnedPresets, idx, -1)"
                @move-down="movePreset(pinnedPresets, idx, 1)"
              />
            </section>

            <section v-if="unpinnedPresets.length > 0" class="flex flex-col gap-1.5">
              <div v-if="pinnedPresets.length > 0" class="text-[10px] font-semibold text-text-muted">
                {{ t('UI.登録プリセット') }}
                <span class="tabular-nums">({{ unpinnedPresets.length }})</span>
              </div>
              <ItemPresetCard
                v-for="(ev, idx) in unpinnedPresets"
                :key="`usr-${ev.preset.id}`"
                :evaluated="ev"
                :expand-mode="trayStore.expandMode"
                :has-target="Boolean(actions.targetObject.value)"
                :can-overwrite="actions.targetHasItems.value"
                :show-scope-badge="trayStore.scopeFilter === 'all'"
                :show-move-buttons="!isFiltering && unpinnedPresets.length > 1"
                :can-move-up="idx > 0"
                :can-move-down="idx < unpinnedPresets.length - 1"
                can-drag
                @expand="(force) => handleExpandUser(ev, force)"
                @overwrite="actions.overwriteFromTarget(ev.preset.id)"
                @edit="openEditEditor(ev)"
                @duplicate="actions.duplicatePreset(ev.preset.id)"
                @toggle-pin="actions.togglePin(ev.preset.id)"
                @remove="actions.deletePreset(ev.preset.id)"
                @move-up="movePreset(unpinnedPresets, idx, -1)"
                @move-down="movePreset(unpinnedPresets, idx, 1)"
              />
            </section>
          </template>

          <div v-else class="py-8 text-center text-xs text-text-muted">
            {{ t('UI.該当するプリセットがありません') }}
          </div>
        </div>

        <!-- AACI tab -->
        <ItemPresetAaciTab
          v-else
          :data="actions.aaciPresets.value"
          @expand="handleExpandAaci"
        />
      </aside>
    </Transition>
  </Teleport>

  <!-- Mobile: bottom sheet drawer -->
  <UiDrawer
    v-if="isMobile"
    :open="trayStore.drawerOpen"
    side="bottom"
    :title="t('ItemList.装備プリセット')"
    class="max-h-[85vh]"
    @update:open="(val) => { if (!val) trayStore.closeDrawer(); }"
  >
    <div class="flex flex-col gap-2.5">
      <ItemPresetTargetSection
        is-mobile
        :target-ship="actions.targetShip.value"
        :target-airbase="actions.targetAirbase.value"
        :target-label="actions.targetLabel.value"
        :target-has-items="actions.targetHasItems.value"
        :fleet-ships="actions.fleetShipsForQuickSwitch.value"
        :airbases="actions.airbases.value"
        :selected-airbase-index="selectedAirbaseIndex"
        :is-defense-mode="actions.isDefenseMode.value"
        @select-ship="(fi, si) => trayStore.setTargetShip(fi, si)"
        @select-airbase="(idx) => trayStore.setTargetAirbase(idx)"
        @create-from-target="actions.createFromTarget()"
      />

      <div class="flex flex-col gap-2 rounded-lg border border-border-subtle bg-app/60 p-2">
        <div v-if="actions.targetShip.value" class="flex items-center gap-1.5">
          <div class="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-md bg-subtle/70 p-0.5">
            <button
              type="button"
              class="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium"
              :class="trayStore.activeTab === 'user' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary'"
              @click="trayStore.setActiveTab('user')"
            >
              <span>{{ t('UI.登録プリセット') }}</span>
              <span class="text-[10px] tabular-nums">({{ actions.normalizedPresets.value.length }})</span>
            </button>
            <button
              type="button"
              class="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded text-xs font-medium"
              :class="trayStore.activeTab === 'aaci' ? 'bg-surface text-text-primary shadow-xs' : 'text-text-secondary'"
              @click="trayStore.setActiveTab('aaci')"
            >
              <span>{{ t('UI.対空CI') }}</span>
              <span class="text-[10px] tabular-nums">({{ actions.aaciTotalCount.value }})</span>
            </button>
          </div>
          <UiButton
            v-if="trayStore.activeTab === 'user'"
            variant="secondary"
            size="xs"
            class="h-8 shrink-0 gap-1 px-2 text-[11px]"
            @click="openCreateEditor"
          >
            <IconPlus class="h-3.5 w-3.5" />
            <span>{{ t('UI.新規作成') }}</span>
          </UiButton>
        </div>

        <div v-else class="flex items-center justify-between gap-2">
          <div class="flex min-w-0 items-center gap-1.5">
            <IconBriefcaseVariant class="h-3.5 w-3.5 shrink-0 text-text-muted" />
            <span class="truncate text-xs font-semibold text-text-primary">
              {{ t('UI.プリセット一覧') }}
            </span>
            <span class="rounded-full bg-subtle px-1.5 text-[10px] font-semibold leading-tight text-text-secondary tabular-nums">
              {{ actions.normalizedPresets.value.length }}
            </span>
          </div>
          <UiButton variant="secondary" size="xs" class="h-7 shrink-0 gap-1 px-2 text-[11px]" @click="openCreateEditor">
            <IconPlus class="h-3.5 w-3.5" />
            <span>{{ t('UI.新規作成') }}</span>
          </UiButton>
        </div>

        <template v-if="trayStore.activeTab === 'user' || !actions.targetShip.value">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="flex items-center gap-0.5 rounded bg-subtle/70 p-0.5">
              <button
                v-for="opt in scopeOptions"
                :key="opt.value"
                type="button"
                class="h-7 cursor-pointer rounded px-2 text-[11px] font-medium"
                :class="trayStore.scopeFilter === opt.value ? 'bg-surface text-text-primary shadow-2xs' : 'text-text-secondary'"
                @click="trayStore.setScopeFilter(opt.value)"
              >
                {{ t(opt.labelKey) }}
              </button>
            </div>
            <button
              v-if="actions.targetObject.value"
              type="button"
              class="h-7 cursor-pointer rounded border px-2 text-[11px] font-medium"
              :class="trayStore.onlyCompatible
                ? 'border-accent/60 bg-accent-soft/45 text-accent'
                : 'border-border-subtle bg-surface text-text-secondary'"
              @click="trayStore.setOnlyCompatible(!trayStore.onlyCompatible)"
            >
              {{ t('UI.装備可のみ') }}
            </button>
          </div>

          <div v-if="actions.hasStock.value" class="grid grid-cols-2 gap-0.5 rounded bg-subtle/70 p-0.5">
            <button
              type="button"
              class="h-7 cursor-pointer rounded text-[11px] font-medium"
              :class="trayStore.expandMode === 'exact' ? 'bg-surface text-text-primary shadow-2xs' : 'text-text-secondary'"
              @click="trayStore.setExpandMode('exact')"
            >
              {{ t('UI.登録値そのまま') }}
            </button>
            <button
              type="button"
              class="h-7 cursor-pointer rounded text-[11px] font-medium"
              :class="trayStore.expandMode === 'stock_best' ? 'bg-surface text-accent shadow-2xs' : 'text-text-secondary'"
              @click="trayStore.setExpandMode('stock_best')"
            >
              {{ t('UI.空き在庫で最適化') }}
            </button>
          </div>

          <div class="relative">
            <IconMagnify class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            <UiInput
              v-model="keyword"
              :placeholder="t('UI.プリセット名・メモ・装備で検索')"
              class="h-8 pr-7 pl-8 text-xs"
            />
            <button
              v-if="keyword"
              type="button"
              class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted"
              @click="keyword = ''"
            >
              <IconClose class="h-3.5 w-3.5" />
            </button>
          </div>

          <div v-if="visiblePresets.length > 0" class="flex flex-col gap-1.5 pb-1">
            <ItemPresetCard
              v-for="ev in visiblePresets"
              :key="`mob-${ev.preset.id}`"
              :evaluated="ev"
              :expand-mode="trayStore.expandMode"
              :has-target="Boolean(actions.targetObject.value)"
              :can-overwrite="actions.targetHasItems.value"
              :show-scope-badge="trayStore.scopeFilter === 'all'"
              @expand="(force) => handleExpandUser(ev, force)"
              @overwrite="actions.overwriteFromTarget(ev.preset.id)"
              @edit="openEditEditor(ev)"
              @duplicate="actions.duplicatePreset(ev.preset.id)"
              @toggle-pin="actions.togglePin(ev.preset.id)"
              @remove="actions.deletePreset(ev.preset.id)"
            />
          </div>
          <div v-else class="py-6 text-center text-xs text-text-muted">
            {{ actions.normalizedPresets.value.length === 0 ? t('UI.装備プリセットがありません') : t('UI.該当するプリセットがありません') }}
          </div>
        </template>

        <ItemPresetAaciTab
          v-else
          is-mobile
          :data="actions.aaciPresets.value"
          @expand="handleExpandAaci"
        />
      </div>
    </div>
  </UiDrawer>

  <ItemPresetEditorDialog
    v-model:open="editorOpen"
    :draft="editorDraft"
    :is-new="editorIsNew"
    :master-map="actions.masterMap.value"
    :can-import-from-target="actions.targetHasItems.value"
    :target-preset-builder="() => actions.buildPresetFromCurrentTarget(editorDraft?.id ?? 1, editorDraft?.name ?? '')"
    @save="handleSaveEditor"
  />
</template>
