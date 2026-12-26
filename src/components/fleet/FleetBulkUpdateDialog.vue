<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconStar from '~icons/mdi/star';
import Const from '@/classes/const';
import Fleet from '@/classes/fleet/fleet';
import FleetInfo from '@/classes/fleet/fleetInfo';
import Ship, { type ShipBuilder } from '@/classes/fleet/ship';
import Item, { type ItemBuilder } from '@/classes/item/item';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiDialog, UiNumberInput, UiTooltip } from '@/components/ui';

interface Props {
  open: boolean;
  fleetInfo: FleetInfo;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  update: [next: FleetInfo];
}>();

const { t, locale } = useI18n();

const targets = ref<boolean[]>([]);
const customLevel = ref(99);
const isJapanese = computed(() => locale.value === 'ja');
const isTargetAll = computed(() => targets.value.length > 0 && targets.value.every(Boolean));

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    const count = props.fleetInfo.fleets.length;
    targets.value = Array.from({ length: count }, (_, i) => targets.value[i] ?? true);
  },
  { immediate: true },
);

const slotPresets = [
  { value: 1, tone: 'text-status-danger border-status-danger/50 hover:bg-status-danger-soft', hint: '制空権喪失において、stage1被撃墜数が0となる最大機数' },
  { value: 2, tone: 'text-orange-500 border-orange-500/50 hover:bg-orange-500/10', hint: '航空劣勢において、stage1被撃墜数が0となる最大機数' },
  { value: 3, tone: 'text-status-warning border-status-warning/50 hover:bg-status-warning-soft', hint: '航空拮抗において、stage1被撃墜数が0となる最大機数' },
  { value: 5, tone: 'text-lime-600 dark:text-lime-400 border-lime-500/50 hover:bg-lime-500/10', hint: '航空優勢において、stage1被撃墜数が0となる最大機数' },
  { value: 17, tone: 'text-status-success border-status-success/50 hover:bg-status-success-soft', hint: '制空権確保において、stage1被撃墜数が0となる最大機数' },
];

function toggleAll(): void {
  const next = !isTargetAll.value;
  targets.value = targets.value.map(() => next);
}

function toggleOne(idx: number): void {
  const next = targets.value.slice();
  next[idx] = !next[idx];
  targets.value = next;
}

function applyShips(builder: ShipBuilder): void {
  const fleets = props.fleetInfo.fleets.map((fleet, i) => {
    if (!targets.value[i]) return fleet;
    const ships = fleet.ships.map((ship) => new Ship({
      ship,
      level: builder.level,
      hp: builder.hp,
      asw: builder.asw,
      luck: builder.luck,
    }));
    return new Fleet({ fleet, ships });
  });
  emit('update', new FleetInfo({ info: props.fleetInfo, fleets }));
}

function applyItems(builder: ItemBuilder, isResetSlot = false, onlyFighter = false): void {
  const fleets = props.fleetInfo.fleets.map((fleet, i) => {
    if (!targets.value[i]) return fleet;
    const ships = fleet.ships.map((ship) => {
      const items = ship.items.map((it, k) => {
        if (onlyFighter && !it.data.isFighter) return it;
        const slot = builder.slot ? Math.min(builder.slot, ship.slots[k]) : ship.slots[k];
        return new Item({
          item: it,
          slot: isResetSlot && it.data.isPlane ? slot : undefined,
          remodel: it.data.canRemodel ? builder.remodel : undefined,
          level: builder.level,
        });
      });
      const exItem = new Item({
        item: ship.exItem,
        remodel: ship.exItem.data.canRemodel ? builder.remodel : undefined,
        level: builder.level,
      });
      return new Ship({ ship, items, exItem });
    });
    return new Fleet({ fleet, ships });
  });
  emit('update', new FleetInfo({ info: props.fleetInfo, fleets }));
}

function setShipLevel(level: number): void {
  customLevel.value = level;
  applyShips({ level });
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Common.一括設定')"
    class="w-[min(95vw,42rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-4 text-xs">
      <!-- Targets -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.適用対象') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <p class="text-[11px] text-text-muted">{{ t('Common.選択されている艦隊の全艦娘に対し、下記の設定を適用します。') }}</p>
        <div class="flex flex-wrap gap-3">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="isTargetAll" class="accent-accent" @change="toggleAll" />
            <span>{{ t('Fleet.全艦隊') }}</span>
          </label>
          <label v-for="(_, i) in props.fleetInfo.fleets" :key="i" class="inline-flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" :checked="targets[i]" class="accent-accent" @change="toggleOne(i)" />
            <span>{{ t('Fleet.第x艦隊', { number: i + 1 }) }}</span>
          </label>
        </div>
      </section>

      <!-- Ship Level -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>Lv</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <UiButton variant="secondary" size="sm" @click="setShipLevel(1)">Lv1</UiButton>
          <UiButton variant="secondary" size="sm" @click="setShipLevel(50)">Lv50</UiButton>
          <UiButton variant="secondary" size="sm" @click="setShipLevel(80)">Lv80</UiButton>
          <UiButton variant="secondary" size="sm" @click="setShipLevel(99)">Lv99</UiButton>
          <UiButton variant="secondary" size="sm" class="text-status-danger" @click="setShipLevel(Const.MAX_LEVEL)">Lv{{ Const.MAX_LEVEL }}</UiButton>
          <div class="ml-auto flex items-center gap-1.5">
            <UiNumberInput v-model="customLevel" :min="1" :max="Const.MAX_LEVEL" class="h-7 w-16 text-right text-xs tabular-nums" />
            <UiButton variant="primary" size="sm" @click="setShipLevel(customLevel)">{{ t('Common.適用') }}</UiButton>
          </div>
        </div>
      </section>

      <!-- Reset improvements -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.リセット') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <UiButton variant="secondary" size="sm" @click="applyShips({ luck: 0 })">{{ t('Common.運改修') }}</UiButton>
          <UiButton variant="secondary" size="sm" @click="applyShips({ hp: 0 })">{{ t('Database.耐久改修') }}</UiButton>
          <UiButton variant="secondary" size="sm" @click="applyShips({ asw: 0 })">{{ t('Database.対潜改修') }}</UiButton>
        </div>
      </section>

      <!-- Proficiency -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.熟練度') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="lv in 9"
            :key="lv - 1"
            type="button"
            class="flex h-10 w-9 cursor-pointer flex-col items-center justify-center rounded-md border border-border-subtle bg-elevated hover:border-accent hover:bg-accent-soft"
            @click="applyItems({ level: Const.PROF_LEVEL_BORDER[lv - 1] })"
          >
            <img :src="assetUrl(`img/util/prof${lv - 1}.png`)" alt="" class="h-5 w-4 object-contain" />
            <span class="text-[9px] font-bold leading-none tabular-nums">{{ Const.PROF_LEVEL_BORDER[lv - 1] }}</span>
          </button>
          <UiButton variant="secondary" size="sm" class="ml-auto" @click="applyItems({ level: 120 }, false, true)">
            {{ t('Common.戦闘機のみ最大') }}
          </UiButton>
        </div>
      </section>

      <!-- Remodel -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.改修値') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-6 gap-1 sm:grid-cols-11">
          <button
            v-for="r in 11"
            :key="r - 1"
            type="button"
            class="inline-flex h-8 cursor-pointer items-center justify-center gap-0.5 rounded-md border border-border-subtle bg-elevated text-xs font-medium text-remodel hover:border-accent hover:bg-accent-soft tabular-nums"
            @click="applyItems({ remodel: r - 1 })"
          >
            <IconStar class="h-3 w-3" /><span>{{ r - 1 }}</span>
          </button>
        </div>
      </section>

      <!-- Slot counts -->
      <section class="flex flex-col gap-2">
        <div class="flex items-center gap-2 text-[11px] font-medium text-text-secondary">
          <span>{{ t('Common.艦載機搭載数') }}</span>
          <span class="h-px flex-1 bg-border-subtle"></span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <UiTooltip v-for="p in slotPresets" :key="p.value" :disabled="!isJapanese" :text="p.hint" side="bottom">
            <button
              type="button"
              class="h-8 w-full cursor-pointer rounded-md border bg-elevated text-xs font-medium transition-colors tabular-nums"
              :class="p.tone"
              @click="applyItems({ slot: p.value }, true)"
            >
              {{ t('ItemList.x機', { number: p.value }) }}
            </button>
          </UiTooltip>
          <UiButton variant="secondary" size="sm" @click="applyItems({}, true)">
            {{ t('Common.初期値') }}
          </UiButton>
        </div>
      </section>
    </div>

    <template #footer>
      <UiButton variant="primary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
