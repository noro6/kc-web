<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import type EnemyMaster from '@/classes/enemy/enemyMaster';
import type ShipMaster from '@/classes/fleet/shipMaster';
import type { AntiAirCutInBreakdown } from '@/composables/antiAirLogic';
import { assetUrl } from '@/lib/utils';
import { UiBadge } from '@/components/ui';

interface Props {
  breakdown: AntiAirCutInBreakdown;
  selectedCutInId: number;
  getShipName: (master: ShipMaster | EnemyMaster) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'select-cut-in': [cutInId: number];
}>();

const { t } = useI18n();
const isExpanded = ref(true);

interface DonutSegment {
  key: string;
  cutInId: number;
  label: string;
  color: string;
  value: number;
  isFull: boolean;
  path: string;
  isSelected: boolean;
}

function polarToCartesian(radius: number, angleDeg: number): string {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return `${(50 + radius * Math.cos(rad)).toFixed(3)} ${(50 + radius * Math.sin(rad)).toFixed(3)}`;
}

function buildRingArcPath(startAngle: number, endAngle: number, outerR: number, innerR: number): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${polarToCartesian(outerR, startAngle)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${polarToCartesian(outerR, endAngle)}`,
    `L ${polarToCartesian(innerR, endAngle)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${polarToCartesian(innerR, startAngle)}`,
    'Z',
  ].join(' ');
}

const donutSegments = computed<DonutSegment[]>(() => {
  const rows = props.breakdown.rows;
  let angle = 0;
  const segments: DonutSegment[] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (row.rate <= 0) continue;
    const sweep = (row.rate / 100) * 360;
    const isFull = sweep >= 359.99;
    const isSelected = row.cutInId === props.selectedCutInId;
    const outerR = isSelected ? 49 : 45.5;
    const innerR = isSelected ? 33 : 34.5;
    segments.push({
      key: `${i}-${row.cutInId}`,
      cutInId: row.cutInId,
      label: row.cutInId ? `${row.cutInId}${t('UI.種')}` : t('Result.不発'),
      color: row.color,
      value: row.rate,
      isFull,
      path: isFull ? '' : buildRingArcPath(angle, angle + sweep, outerR, innerR),
      isSelected,
    });
    angle += sweep;
  }
  return segments;
});

const cutInCount = computed(() => Math.max(0, props.breakdown.rows.length - 1));
</script>

<template>
  <!-- Compact bar when no anti-air cut-ins are available -->
  <div
    v-if="!props.breakdown.hasCutIn"
    class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-elevated/40 px-3 py-2 text-[11px]"
  >
    <span class="text-text-muted">{{ t('UI.発動可能な対空カットインはありません') }}</span>
    <UiBadge variant="neutral" size="xs">{{ t('Result.不発') }} 100%</UiBadge>
  </div>

  <!-- Full interactive breakdown card -->
  <section
    v-else
    class="rounded-lg border border-border-subtle bg-elevated/40"
  >
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle/70 px-3 py-1.5">
      <div class="flex flex-wrap items-center gap-2">
        <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.対空CI一覧') }}</h4>
        <UiBadge variant="accent" size="xs">{{ cutInCount }}</UiBadge>
        <span class="hidden text-[10px] text-text-muted sm:inline">{{ t('Result.CIクリック案内') }}</span>
      </div>
      <button
        type="button"
        class="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
        :aria-label="t('Result.対空CI一覧')"
        :aria-expanded="isExpanded"
        @click="isExpanded = !isExpanded"
      >
        <IconChevronUp v-if="isExpanded" class="h-3.5 w-3.5" />
        <IconChevronDown v-else class="h-3.5 w-3.5" />
      </button>
    </div>

    <div
      v-if="isExpanded"
      class="grid grid-cols-1 items-center gap-3 p-2.5 md:grid-cols-[auto_minmax(0,1fr)]"
    >
      <!-- Interactive SVG Donut -->
      <div class="relative mx-auto h-36 w-36 shrink-0">
        <svg viewBox="0 0 100 100" class="h-full w-full">
          <template v-for="seg in donutSegments" :key="seg.key">
            <circle
              v-if="seg.isFull"
              cx="50"
              cy="50"
              :r="seg.isSelected ? 41 : 40"
              fill="none"
              :stroke="seg.color"
              :stroke-width="seg.isSelected ? 14 : 11"
              class="cursor-pointer transition-opacity duration-150"
              :class="seg.isSelected ? 'opacity-100' : 'opacity-70 hover:opacity-95'"
              @click="emit('select-cut-in', seg.cutInId)"
            >
              <title>{{ seg.label }}: {{ seg.value }}%</title>
            </circle>
            <path
              v-else
              :d="seg.path"
              :fill="seg.color"
              class="cursor-pointer transition-opacity duration-150"
              :class="seg.isSelected ? 'opacity-100' : 'opacity-70 hover:opacity-95'"
              @click="emit('select-cut-in', seg.cutInId)"
            >
              <title>{{ seg.label }}: {{ seg.value }}%</title>
            </path>
          </template>
        </svg>
        <div class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center tabular-nums">
          <span class="text-[9px] leading-tight text-text-muted">{{ t('Result.合計発動率') }}</span>
          <span class="text-sm font-bold text-text-primary">{{ props.breakdown.totalCutInRate }}%</span>
        </div>
      </div>

      <!-- Priority-sorted interactive table -->
      <div class="max-h-44 overflow-auto rounded-md border border-border-subtle bg-surface">
        <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
          <thead class="sticky top-0 z-10 bg-subtle text-[10px] text-text-secondary">
            <tr class="border-b border-border-strong">
              <th class="px-2 py-1 text-left font-medium">{{ t('Fleet.艦娘') }}</th>
              <th class="px-2 py-1 text-left font-medium">{{ t('Result.種別id') }}</th>
              <th class="px-2 py-1 font-medium">{{ t('Result.固定') }}</th>
              <th class="px-2 py-1 font-medium">{{ t('Result.変動') }}</th>
              <th class="px-2 py-1 font-medium">{{ t('Result.発動率') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, i) in props.breakdown.rows"
              :key="`${i}-${item.cutInId}`"
              class="cursor-pointer border-b border-border-subtle/70 transition-colors"
              :class="item.cutInId === props.selectedCutInId
                ? 'bg-accent-soft/65 font-medium shadow-[inset_3px_0_0_var(--accent)]'
                : 'hover:bg-subtle/45'"
              @click="emit('select-cut-in', item.cutInId)"
            >
              <td class="px-2 py-0.5 text-left">
                <div class="flex items-center gap-1.5">
                  <span
                    class="h-3 w-1.5 shrink-0 rounded-full"
                    :style="{ backgroundColor: item.color }"
                  ></span>
                  <template v-if="item.id && item.data">
                    <img
                      :src="assetUrl(`img/ship/banner/${item.id}.png`)"
                      :alt="props.getShipName(item.data)"
                      class="h-[24px] w-[96px] shrink-0 object-contain"
                    />
                    <span class="hidden max-w-[8rem] truncate text-[11px] text-text-primary lg:inline">
                      {{ props.getShipName(item.data) }}
                    </span>
                  </template>
                  <span v-else class="inline-block w-[96px] text-center text-[11px] text-text-muted">
                    {{ t('Result.不発') }}
                  </span>
                </div>
              </td>
              <td class="px-2 py-1 text-left">
                <template v-if="item.cutInId">
                  <span class="font-semibold text-text-primary">{{ item.cutInId }}{{ t('UI.種') }}</span>
                  <span v-if="item.remarks" class="ml-1.5 hidden text-[10px] text-text-muted sm:inline">
                    {{ item.remarks }}
                  </span>
                </template>
                <span v-else class="text-text-muted">-</span>
              </td>
              <td class="px-2 py-1">
                {{ item.cutInId ? `+${item.fix}` : item.fix }}
              </td>
              <td class="px-2 py-1">
                {{ item.cutInId ? `×${item.variable}` : item.variable }}
              </td>
              <td class="px-2 py-1 font-medium text-text-primary">
                {{ item.rate }} %
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
