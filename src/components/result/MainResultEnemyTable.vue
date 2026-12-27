<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconInformationOutline from '~icons/mdi/information-outline';
import type Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import type Item from '@/classes/item/item';
import { getDeathRateSeverity } from '@/composables/mainResultLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton } from '@/components/ui';
import SlotRangeBar from './SlotRangeBar.vue';

interface Props {
  enemyFleet: EnemyFleet | undefined;
  capturing?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  capturing: false,
});

const emit = defineEmits<{
  'select-enemy': [enemy: Enemy, enemyIndex: number];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

const enemyRows = computed(() => {
  const fleet = props.enemyFleet;
  if (!fleet) return [];
  const rows: {
    enemy: Enemy;
    index: number;
    allDeathRate: number;
    items: Item[];
  }[] = [];

  for (let i = 0; i < fleet.enemies.length; i += 1) {
    const enemy = fleet.enemies[i];
    const planes = enemy.items.filter((v) => v.data.isPlane && !v.data.isRecon);
    if (planes.length) {
      rows.push({
        enemy,
        index: i,
        allDeathRate: enemy.allPlaneDeathRate,
        items: planes,
      });
    }
  }
  return rows;
});

function getEnemyName(name: string): string {
  if (name && needTrans.value) {
    return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
  }
  return name || '';
}

function getEnemyDeathRateClass(rate: number): string {
  const severity = getDeathRateSeverity(rate);
  if (severity === 3) return 'inline-block rounded bg-status-success-soft/75 px-1 py-0.5 font-semibold leading-tight text-status-success';
  if (severity === 2) return 'inline-block rounded px-1 py-0.5 font-semibold leading-tight text-status-success';
  if (severity === 1) return 'inline-block rounded px-1 py-0.5 leading-tight text-text-secondary';
  return 'inline-block rounded px-1 py-0.5 leading-tight text-text-muted/45';
}
</script>

<template>
  <!-- Compact single-line bar when no enemy aircraft exist -->
  <div
    v-if="enemyRows.length === 0"
    class="flex items-center justify-between gap-2 rounded-md border border-dashed border-border-subtle bg-surface/60 px-3 py-1.5 text-[11px]"
  >
    <span class="font-semibold text-text-secondary">{{ t('Result.敵機残数') }}</span>
    <span class="text-text-muted">{{ t('UI.敵航空機なし') }}</span>
  </div>

  <div v-else class="flex flex-col gap-1.5">
    <div class="flex flex-wrap items-center justify-between gap-2 px-0.5">
      <h5 class="text-[11px] font-semibold text-text-secondary">{{ t('Result.敵機残数') }}</h5>
      <div class="inline-flex items-center gap-2 text-[10px] text-text-muted">
        <span class="inline-flex items-center gap-1">
          <svg viewBox="0 0 10 10" class="h-2.5 w-2.5 shrink-0" aria-hidden="true">
            <circle cx="5" cy="5" r="3" stroke-width="1" class="fill-status-success stroke-surface" />
          </svg>
          <span>{{ t('Common.平均') }}</span>
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="inline-block h-1.5 w-3 rounded-[2px] bg-status-success/65" aria-hidden="true"></span>
          <span>{{ t('UI.80%区間') }}</span>
        </span>
        <span class="inline-flex items-center gap-1">
          <svg viewBox="0 0 14 10" class="h-2.5 w-3.5 shrink-0" aria-hidden="true">
            <line x1="1.5" x2="12.5" y1="5" y2="5" stroke-width="1.2" class="stroke-text-muted/80" />
            <line x1="1.5" x2="1.5" y1="2" y2="8" stroke-width="1.2" stroke-linecap="round" class="stroke-text-muted/80" />
            <line x1="12.5" x2="12.5" y1="2" y2="8" stroke-width="1.2" stroke-linecap="round" class="stroke-text-muted/80" />
          </svg>
          <span>{{ t('UI.最小〜最大') }}</span>
        </span>
      </div>
    </div>
    <div class="overflow-x-auto rounded-md border border-border-subtle bg-surface">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong/80 bg-subtle/70 text-[10px] text-text-secondary">
            <th class="w-px px-2 pr-3 py-1.5 text-left font-medium">{{ t('Result.敵艦') }}</th>
            <th class="w-px px-2 pr-3 py-1.5 text-left font-medium">{{ t('Fleet.装備') }}</th>
            <th class="px-2 py-1.5 font-medium">{{ t('Result.初期搭載') }}</th>
            <th class="px-2 py-1.5 text-center font-medium">{{ t('Result.残数平均') }}</th>
            <th class="px-2 py-1.5 font-medium">{{ t('Result.全滅率') }}</th>
            <th class="px-2 py-1.5 font-medium">{{ t('Result.棒立ち率') }}</th>
            <th v-if="!props.capturing" class="w-10 px-2 py-1.5 text-center font-medium">{{ t('Result.詳細') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(row, i) in enemyRows" :key="i">
            <tr
              v-for="(item, j) in row.items"
              :key="`${i}-${j}`"
              class="cursor-pointer border-b border-border-subtle last:border-b-0 transition-colors hover:bg-accent-soft/20"
              :class="i > 0 && j === 0 ? 'border-t border-border-strong/60' : ''"
              @click="emit('select-enemy', row.enemy, row.index)"
            >
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="w-px px-2 pr-3 py-1 text-left align-middle"
              >
                <div class="flex items-center gap-1.5">
                  <img
                    v-if="row.enemy.data.id > 0"
                    :src="assetUrl(`img/ship/banner/${row.enemy.data.id}.png`)"
                    :alt="getEnemyName(row.enemy.data.name)"
                    class="h-4 w-16 shrink-0 rounded-[2px] object-contain"
                  />
                  <span
                    class="max-w-48 truncate text-xs font-medium text-text-primary"
                    :title="getEnemyName(row.enemy.data.name)"
                  >
                    {{ getEnemyName(row.enemy.data.name) }}
                  </span>
                </div>
              </td>
              <td class="w-px px-1.5 pr-3 py-0.5 text-left" :class="`type-${item.data.iconTypeId}`">
                <div class="flex items-center gap-1">
                  <img
                    :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                    alt=""
                    class="h-5 w-5 shrink-0 object-contain"
                  />
                  <span
                    class="max-w-60 truncate text-[11px] text-text-primary"
                    :title="needTrans ? t(item.data.name) : item.data.name"
                  >
                    {{ needTrans ? t(item.data.name) : item.data.name }}
                  </span>
                </div>
              </td>
              <td class="px-2 py-0.5 text-text-secondary">{{ item.fullSlot }}</td>
              <td class="px-2 py-0.5">
                <SlotRangeBar
                  :item="item"
                  variant="enemy"
                  :capturing="props.capturing"
                  :tooltip-delay="settingStore.setting.popUpCount"
                />
              </td>
              <td class="px-2 py-0.5">
                <span :class="getEnemyDeathRateClass(Math.floor(item.deathRate))">
                  {{ Math.floor(item.deathRate) > 0 ? `${Math.floor(item.deathRate)}%` : '-' }}
                </span>
              </td>
              <td v-if="j === 0" :rowspan="row.items.length" class="px-2 py-0.5 align-middle">
                <span :class="getEnemyDeathRateClass(row.allDeathRate)">
                  {{ row.allDeathRate > 0 ? `${row.allDeathRate}%` : '-' }}
                </span>
              </td>
              <td v-if="j === 0 && !props.capturing" :rowspan="row.items.length" class="px-1.5 py-0.5 text-center align-middle">
                <UiButton
                  variant="ghost"
                  size="icon"
                  class="h-6 w-6 text-accent"
                  @click.stop="emit('select-enemy', row.enemy, row.index)"
                >
                  <IconInformationOutline class="h-4 w-4" />
                </UiButton>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
