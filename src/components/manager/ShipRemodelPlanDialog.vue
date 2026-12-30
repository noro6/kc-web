<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowRightBold from '~icons/mdi/arrow-right-bold';
import IconCheckCircleOutline from '~icons/mdi/check-circle-outline';
import IconChevronDown from '~icons/mdi/chevron-down';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { RemodelPlanShipRow } from '@/lib/shipAnalyticsHelper';
import { assetUrl } from '@/lib/utils';
import { UiButton, UiDialog } from '@/components/ui';

interface Props {
  open: boolean;
  title: string;
  rows: readonly RemodelPlanShipRow[];
  usedMode: boolean;
  needTrans: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { t } = useI18n();
const expandedSet = ref<Set<number>>(new Set());

watch(
  () => [props.open, props.rows] as const,
  ([open]) => {
    if (open) {
      expandedSet.value = new Set();
    }
  },
);

function getShipName(ship: ShipMaster): string {
  if (props.needTrans) {
    return ShipMaster.getSuffix(ship).map((v) => (v ? String(t(v)) : '')).join('');
  }
  return ship.name || '';
}

function toggleRow(index: number): void {
  const next = new Set(expandedSet.value);
  if (next.has(index)) next.delete(index);
  else next.add(index);
  expandedSet.value = next;
}

function expandAll(): void {
  expandedSet.value = new Set(props.rows.map((_, i) => i));
}

function collapseAll(): void {
  expandedSet.value = new Set();
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="props.title"
    class="w-[min(96vw,46rem)]"
    body-class="max-h-[70vh] space-y-2 p-3 text-xs"
    @update:open="(val) => emit('update:open', val)"
  >
    <div v-if="!props.rows.length" class="py-8 text-center text-text-muted">
      {{ t('UI.データがありません') }}
    </div>

    <div
      v-for="(row, i) in props.rows"
      :key="`plan-${row.stock.uniqueId}-${i}`"
      class="overflow-hidden rounded-lg border border-border-subtle bg-elevated/40"
    >
      <button
        type="button"
        class="flex w-full cursor-pointer items-center gap-2 p-2 text-left transition-colors hover:bg-subtle/70"
        @click="toggleRow(i)"
      >
        <img
          :src="assetUrl(`img/ship/banner/${row.master.id}.png`)"
          :alt="row.master.name"
          class="h-[30px] w-[120px] shrink-0 object-contain sm:h-[40px] sm:w-[160px]"
        />
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-medium text-accent tabular-nums">Lv.{{ row.stock.level }}</div>
          <div class="truncate text-xs text-text-primary">{{ getShipName(row.master) }}</div>
        </div>
        <div class="flex shrink-0 items-center gap-1.5 sm:gap-3 tabular-nums">
          <div class="flex items-center gap-1" :class="row.blueprints ? '' : 'opacity-25'">
            <img :src="assetUrl('img/util/blueprint.png')" alt="blueprint" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
            <span class="text-xs">×{{ row.blueprints }}</span>
          </div>
          <div class="flex items-center gap-1" :class="row.actionReports ? '' : 'opacity-25'">
            <img :src="assetUrl('img/util/actionReport.png')" alt="actionReport" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
            <span class="text-xs">×{{ row.actionReports }}</span>
          </div>
          <div class="flex items-center gap-1" :class="row.catapults ? '' : 'opacity-25'">
            <img :src="assetUrl('img/util/catapult.png')" alt="catapult" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
            <span class="text-xs">×{{ row.catapults }}</span>
          </div>
        </div>
        <IconChevronDown
          class="h-4 w-4 shrink-0 text-text-muted transition-transform"
          :class="expandedSet.has(i) ? 'rotate-180' : ''"
        />
      </button>

      <div
        v-if="expandedSet.has(i)"
        class="space-y-2 border-t border-border-subtle bg-surface p-2.5"
      >
        <div
          v-for="(detail, j) in row.details"
          :key="`detail-${i}-${j}`"
          class="flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div class="flex min-w-0 flex-1 items-center gap-2">
            <div v-if="!props.usedMode" class="flex w-10 shrink-0 flex-col items-center tabular-nums">
              <IconArrowRightBold
                class="h-4 w-4"
                :class="detail.requireEXP ? 'text-status-warning' : 'text-status-success'"
              />
              <span
                class="text-[10px] font-medium"
                :class="detail.requireEXP ? 'text-status-warning' : 'text-status-success'"
              >
                Lv.{{ detail.base.nextLv }}
              </span>
            </div>
            <img
              :src="assetUrl(`img/ship/banner/${detail.next.id}.png`)"
              :alt="detail.next.name"
              class="h-[30px] w-[120px] shrink-0 object-contain sm:h-[40px] sm:w-[160px]"
            />
            <div class="min-w-0 flex-1">
              <template v-if="!props.usedMode">
                <div v-if="detail.requireEXP" class="text-[10px] text-status-warning tabular-nums">
                  {{ t('Database.残exp') }} {{ detail.requireEXP.toLocaleString() }}
                </div>
                <IconCheckCircleOutline v-else class="h-4 w-4 text-status-success" />
              </template>
              <div class="truncate text-xs text-text-primary">{{ getShipName(detail.next) }}</div>
            </div>
          </div>

          <div class="flex shrink-0 items-center justify-end gap-2 sm:gap-3 tabular-nums">
            <div class="flex items-center gap-1" :class="detail.blueprints ? '' : 'opacity-25'">
              <img :src="assetUrl('img/util/blueprint.png')" alt="blueprint" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
              <span class="text-xs">×{{ detail.blueprints }}</span>
            </div>
            <div class="flex items-center gap-1" :class="detail.actionReports ? '' : 'opacity-25'">
              <img :src="assetUrl('img/util/actionReport.png')" alt="actionReport" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
              <span class="text-xs">×{{ detail.actionReports }}</span>
            </div>
            <div class="flex items-center gap-1" :class="detail.catapults ? '' : 'opacity-25'">
              <img :src="assetUrl('img/util/catapult.png')" alt="catapult" class="h-7 w-7 object-contain sm:h-9 sm:w-9" />
              <span class="text-xs">×{{ detail.catapults }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <span class="mr-auto text-[11px] text-text-muted tabular-nums">
        {{ t('ItemList.x件', { number: props.rows.length }) }}
      </span>
      <UiButton variant="outline" size="sm" @click="expandAll">
        {{ t('Database.全て展開') }}
      </UiButton>
      <UiButton variant="ghost" size="sm" @click="collapseAll">
        {{ t('Database.全て折りたたむ') }}
      </UiButton>
      <UiButton variant="primary" size="sm" @click="emit('update:open', false)">
        {{ t('Common.閉じる') }}
      </UiButton>
    </template>
  </UiDialog>
</template>
