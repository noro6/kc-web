<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCheckAll from '~icons/mdi/check-all';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import type ShipFilter from '@/classes/fleet/shipFilter';
import type { ShipMasterVisibleFilters } from '@/lib/extraCalculatorLogic';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
  shipFilter: ShipFilter;
  visibleFilters: ShipMasterVisibleFilters;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  updateFilter: [updater: (draft: ShipFilter) => void];
  reset: [];
}>();

const { t } = useI18n();

const isAllUncheckedRemodel = computed(() => (
  !props.shipFilter.includeInitial
  && !props.shipFilter.includeIntermediate
  && !props.shipFilter.includeFinal
));
const isAllUncheckedHP = computed(() => (
  !props.shipFilter.HPIs4n
  && !props.shipFilter.HPIs4n1
  && !props.shipFilter.HPIs4n2
  && !props.shipFilter.HPIs4n3
));
const isAllUncheckedSpeed = computed(() => !props.shipFilter.includeFast && !props.shipFilter.includeSlow);
const isAllUncheckedRange = computed(() => (
  !props.shipFilter.includeRange1
  && !props.shipFilter.includeRange2
  && !props.shipFilter.includeRange3
  && !props.shipFilter.includeRange4
));

function toggleBool(key: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    const rec = draft as unknown as Record<string, boolean>;
    rec[key as string] = !rec[key as string];
  });
}

function cycleTri(okKey: keyof ShipFilter, ngKey: keyof ShipFilter): void {
  emit('updateFilter', (draft) => {
    const rec = draft as unknown as Record<string, boolean>;
    if (rec[okKey as string]) {
      rec[okKey as string] = false;
      rec[ngKey as string] = true;
    } else if (rec[ngKey as string]) {
      rec[ngKey as string] = false;
    } else {
      rec[okKey as string] = true;
    }
  });
}

function toggleNationality(index: number): void {
  emit('updateFilter', (draft) => {
    if (draft.nationalities[index]) {
      draft.nationalities[index].isChecked = !draft.nationalities[index].isChecked;
    }
  });
}

function toggleAllNationalities(): void {
  emit('updateFilter', (draft) => {
    const checkAll = draft.nationalities.some((n) => !n.isChecked);
    draft.nationalities.forEach((n) => {
      n.isChecked = checkAll;
    });
  });
}

function pillClass(active: boolean, warn = false): string {
  if (warn) return 'border-status-danger/60 bg-status-danger-soft/50 text-status-danger';
  return active
    ? 'border-accent/60 bg-accent-soft font-medium text-accent'
    : 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary';
}

function triClass(ok: boolean, ng: boolean, disabled = false): string {
  if (disabled) return 'cursor-not-allowed border-border-subtle bg-subtle/30 text-text-muted opacity-45';
  if (ok) return 'border-status-success/60 bg-status-success-soft font-medium text-status-success';
  if (ng) return 'border-status-danger/60 bg-status-danger-soft font-medium text-status-danger';
  return 'border-border-subtle bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary';
}

const equipTriItems = computed(() => [
  { ok: 'landingCraftOK' as const, ng: 'landingCraftNG' as const, icon: 'type24.png', label: t('UI.大発系'), disabled: false },
  { ok: 'tankOK' as const, ng: 'tankNG' as const, icon: 'type46.png', label: t('UI.内火艇'), disabled: false },
  { ok: 'spBomberOK' as const, ng: 'spBomberNG' as const, icon: 'type1100.png', label: t('UI.水爆'), disabled: !props.visibleFilters.spBomber },
  { ok: 'fighterOK' as const, ng: 'fighterNG' as const, icon: 'type4500.png', label: t('UI.水戦'), disabled: !props.visibleFilters.fighter },
  { ok: 'commanderOK' as const, ng: 'commanderNG' as const, icon: 'type34.png', label: t('UI.司令部'), disabled: !props.visibleFilters.commander },
  { ok: 'armorOK' as const, ng: 'armorNG' as const, icon: 'type27.png', label: t('UI.バルジ'), disabled: !props.visibleFilters.armor },
]);

const exEquipChecks: { key: keyof ShipFilter; labelKey: string; icon: string }[] = [
  { key: 'canEquip13RadarOnly', labelKey: 'Fleet.13号電探系', icon: 'type12.png' },
  { key: 'canEquip22RadarOnly', labelKey: 'Fleet.22号電探系', icon: 'type12.png' },
  { key: 'canEquipMastRadarOnly', labelKey: 'Fleet.電探マスト', icon: 'type12.png' },
  { key: 'canEquipRadarOnly', labelKey: 'Fleet.その他電探', icon: 'type13.png' },
  { key: 'canEquipExSmallGunOnly', labelKey: 'EType.小口径主砲', icon: 'type1.png' },
  { key: 'canEquipExSubGunOnly', labelKey: 'EType.副砲', icon: 'type4.png' },
  { key: 'canEquipExCommanderOnly', labelKey: 'EType.司令部施設', icon: 'type34.png' },
  { key: 'canEquipExDepthChargeOnly', labelKey: 'EType.爆雷', icon: 'type15.png' },
  { key: 'canEquipExArmorOnly', labelKey: 'EType.追加装甲', icon: 'type27.png' },
  { key: 'canEquipExTankOnly', labelKey: 'EType.特型内火艇', icon: 'type46.png' },
];

const slotChecks: { key: 'slotCount2' | 'slotCount3' | 'slotCount4' | 'slotCount5'; labelKey: string }[] = [
  { key: 'slotCount2', labelKey: 'Fleet.2スロ以上' },
  { key: 'slotCount3', labelKey: 'Fleet.3スロ以上' },
  { key: 'slotCount4', labelKey: 'Fleet.4スロ以上' },
  { key: 'slotCount5', labelKey: 'Fleet.5スロ以上' },
];

function isSlotDisabled(key: 'slotCount2' | 'slotCount3' | 'slotCount4' | 'slotCount5'): boolean {
  if (key === 'slotCount2') {
    return props.shipFilter.slotCount3 || props.shipFilter.slotCount4 || props.shipFilter.slotCount5;
  }
  if (key === 'slotCount3') {
    return props.shipFilter.slotCount4 || props.shipFilter.slotCount5;
  }
  if (key === 'slotCount4') {
    return props.shipFilter.slotCount5;
  }
  return false;
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.絞り込み')"
    class="w-[min(96vw,48rem)] max-w-none"
    body-class="max-h-[72vh] overflow-y-auto px-4 py-3"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-4 text-xs">
      <!-- Remodel state -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('Fleet.改造状態') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
            :class="pillClass(props.shipFilter.includeInitial, isAllUncheckedRemodel)"
            @click="toggleBool('includeInitial')"
          >
            {{ t('Fleet.未改造') }}
          </button>
          <button
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
            :class="pillClass(props.shipFilter.includeIntermediate, isAllUncheckedRemodel)"
            @click="toggleBool('includeIntermediate')"
          >
            {{ t('Fleet.中間改造') }}
          </button>
          <button
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
            :class="pillClass(props.shipFilter.includeFinal, isAllUncheckedRemodel)"
            @click="toggleBool('includeFinal')"
          >
            {{ t('Fleet.最終改造') }}
          </button>
        </div>
      </section>

      <!-- Equip compatibility -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('Fleet.装備搭載可否') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-45"
            :class="pillClass(props.shipFilter.midgetSubmarineOK)"
            :disabled="!props.visibleFilters.midgetSubmarine"
            @click="toggleBool('midgetSubmarineOK')"
          >
            {{ t('Fleet.甲標的') }}
          </button>
          <button
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
            :class="pillClass(props.shipFilter.largeSearchlightOK)"
            @click="toggleBool('largeSearchlightOK')"
          >
            {{ t('Fleet.大型探照灯') }}
          </button>
        </div>
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          <button
            v-for="item in equipTriItems"
            :key="item.ok"
            type="button"
            :disabled="item.disabled"
            class="flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors"
            :class="triClass(Boolean(props.shipFilter[item.ok]), Boolean(props.shipFilter[item.ng]), item.disabled)"
            @click="cycleTri(item.ok, item.ng)"
          >
            <img :src="assetUrl(`img/type/${item.icon}`)" alt="" class="h-5 w-5 shrink-0 object-contain" />
            <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
            <span class="text-[10px] font-semibold">
              {{ props.shipFilter[item.ok] ? 'OK' : props.shipFilter[item.ng] ? 'NG' : '-' }}
            </span>
          </button>
        </div>
      </section>

      <!-- Expansion slot -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('ItemList.補強増設') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
          <button
            v-for="ex in exEquipChecks"
            :key="String(ex.key)"
            type="button"
            class="flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-left transition-colors"
            :class="pillClass(Boolean(props.shipFilter[ex.key]))"
            @click="toggleBool(ex.key)"
          >
            <img :src="assetUrl(`img/type/${ex.icon}`)" alt="" class="h-4 w-4 shrink-0 object-contain" />
            <span class="truncate">{{ t(ex.labelKey) }}</span>
          </button>
        </div>
      </section>

      <!-- HP 4n -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('Common.耐久') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="hp in ([
              { key: 'HPIs4n1', label: '4n - 1' },
              { key: 'HPIs4n2', label: '4n - 2' },
              { key: 'HPIs4n3', label: '4n - 3' },
              { key: 'HPIs4n', label: '4n' },
            ] as const)"
            :key="hp.key"
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors tabular-nums"
            :class="pillClass(props.shipFilter[hp.key], isAllUncheckedHP)"
            @click="toggleBool(hp.key)"
          >
            {{ hp.label }}
          </button>
        </div>
      </section>

      <!-- Speed & Range -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section class="flex flex-col gap-2">
          <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
            <span>{{ t('Common.速力') }}</span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
              :class="pillClass(props.shipFilter.includeFast, isAllUncheckedSpeed)"
              @click="toggleBool('includeFast')"
            >
              {{ t('Fleet.高速') }}
            </button>
            <button
              type="button"
              class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
              :class="pillClass(props.shipFilter.includeSlow, isAllUncheckedSpeed)"
              @click="toggleBool('includeSlow')"
            >
              {{ t('Fleet.低速') }}
            </button>
          </div>
        </section>

        <section class="flex flex-col gap-2">
          <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
            <span>{{ t('Common.射程') }}</span>
            <span class="h-px flex-1 bg-border-subtle"></span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="r in ([
                { key: 'includeRange1', labelKey: 'Common.短' },
                { key: 'includeRange2', labelKey: 'Common.中' },
                { key: 'includeRange3', labelKey: 'Common.長' },
                { key: 'includeRange4', labelKey: 'Common.超長' },
              ] as const)"
              :key="r.key"
              type="button"
              class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
              :class="pillClass(props.shipFilter[r.key], isAllUncheckedRange)"
              @click="toggleBool(r.key)"
            >
              {{ t(r.labelKey) }}
            </button>
          </div>
        </section>
      </div>

      <!-- Nationality -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('Database.国籍') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
          <UiButton variant="outline" size="xs" @click="toggleAllNationalities">
            <IconCheckAll class="h-3.5 w-3.5" />
            <span>{{ t('Database.一括チェック') }}</span>
          </UiButton>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="(item, idx) in props.shipFilter.nationalities"
            :key="item.value"
            type="button"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors"
            :class="pillClass(item.isChecked, props.shipFilter.nationalities.every((v) => !v.isChecked))"
            @click="toggleNationality(idx)"
          >
            {{ t(`Database.${item.text}`) }}
          </button>
        </div>
      </section>

      <!-- Slot counts -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
          <span>{{ t('Fleet.装備スロット数') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="slot in slotChecks"
            :key="slot.key"
            type="button"
            :disabled="isSlotDisabled(slot.key)"
            class="cursor-pointer rounded-md border px-2.5 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-45"
            :class="pillClass(props.shipFilter[slot.key])"
            @click="toggleBool(slot.key)"
          >
            {{ t(slot.labelKey) }}
          </button>
        </div>
      </section>
    </div>

    <template #footer>
      <UiButton variant="ghost" size="sm" @click="emit('reset')">
        <IconTrashCanOutline class="h-3.5 w-3.5" />
        <span>{{ t('Common.リセット') }}</span>
      </UiButton>
      <UiButton variant="primary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
