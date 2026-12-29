<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconArrowRight from '~icons/mdi/arrow-right';
import type Enemy from '@/classes/enemy/enemy';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiTooltip } from '@/components/ui';

export interface FirepowerDamageTableRow {
  key: string | number;
  enemy: Enemy;
  hp: number;
  armor: number;
  effectiveArmor?: number;
  highlightTag?: string;
  status: 'normal' | 'disabled' | 'disabledAsw' | 'supportAswHint' | 'empty';
  damageText: string;
  death: number;
  taiha: number;
  chuha: number;
  tooltipDisabled?: boolean;
}

interface Props {
  rows: FirepowerDamageTableRow[];
  emptyText?: string;
  hasTooltip?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  emptyText: '',
  hasTooltip: true,
});

const emit = defineEmits<{
  'open-asw-tab': [];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

function getEnemyName(name: string): string {
  if (name && needTrans.value) {
    return EnemyMaster.getSuffix(name).map((v) => (v ? t(v) : '')).join('');
  }
  return name || '';
}

function getRowClass(row: FirepowerDamageTableRow): string {
  if (row.status !== 'normal') return 'hover:bg-subtle/30';
  if (row.death >= 90) return 'bg-status-info-soft/55 hover:bg-status-info-soft/80';
  if (row.death + row.taiha >= 70) return 'bg-status-danger-soft/55 hover:bg-status-danger-soft/80';
  if (row.death + row.taiha + row.chuha >= 50) return 'bg-status-warning-soft/55 hover:bg-status-warning-soft/80';
  return 'hover:bg-subtle/40';
}

function barWidth(rate: number): string {
  return `${Math.max(0, Math.min(100, rate))}%`;
}

function formatRate(row: FirepowerDamageTableRow, rate: number): string {
  return row.damageText ? `${rate}%` : '';
}
</script>

<template>
  <div class="min-h-0 flex-1 overflow-auto rounded-md border border-border-subtle bg-surface">
    <div
      v-if="!props.rows.length"
      class="flex h-full min-h-32 items-center justify-center px-3 text-center text-xs text-text-muted"
    >
      {{ props.emptyText || t('UI.敵艦隊が設定されていません。') }}
    </div>

    <table v-else class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
      <thead class="sticky top-0 z-10 bg-subtle text-[10px] text-text-secondary">
        <tr class="border-b border-border-strong">
          <th class="px-2 py-1.5 text-left font-medium">{{ t('Result.敵艦') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Common.耐久') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Common.装甲') }}</th>
          <th class="px-2 py-1.5 font-medium">{{ t('Result.ダメージ幅') }}</th>
          <th class="w-16 px-2 py-1.5 font-medium">{{ t('Result.撃沈率') }}</th>
          <th class="w-16 px-2 py-1.5 font-medium">{{ t('Result.大破率') }}</th>
          <th class="w-16 px-2 py-1.5 font-medium">{{ t('Result.中破率') }}</th>
        </tr>
      </thead>
      <tbody>
        <UiTooltip
          v-for="(row, i) in props.rows"
          :key="row.key"
          :disabled="!props.hasTooltip || row.tooltipDisabled || row.status !== 'normal' || !row.damageText"
          :delay-duration="settingStore.setting.popUpCount"
          side="top"
          follow-cursor
          class="p-2.5"
        >
          <tr class="border-b border-border-subtle last:border-b-0" :class="getRowClass(row)">
            <td class="px-2 py-1 text-left">
              <div class="flex items-center gap-2">
                <img
                  :src="assetUrl(`img/ship/banner/${row.enemy.data.id}.png`)"
                  :alt="getEnemyName(row.enemy.data.name)"
                  class="h-[28px] w-[112px] shrink-0 object-contain"
                />
                <div class="hidden min-w-0 sm:block">
                  <div class="flex items-center gap-1 leading-tight">
                    <span class="text-[10px] text-accent">id {{ row.enemy.data.id }}</span>
                    <UiBadge v-if="row.highlightTag" variant="accent" size="xs" class="px-1 py-0 text-[9px]">
                      {{ row.highlightTag }}
                    </UiBadge>
                  </div>
                  <div class="max-w-36 truncate text-[11px] text-text-primary">{{ getEnemyName(row.enemy.data.name) }}</div>
                </div>
              </div>
            </td>

            <td v-if="row.status === 'disabled'" colspan="6" class="px-2 py-1 text-center text-text-muted">-</td>

            <td v-else-if="row.status === 'supportAswHint'" colspan="6" class="px-2 py-1 text-center">
              <div class="inline-flex flex-wrap items-center justify-center gap-2 text-[11px] text-text-muted">
                <span>{{ t('Result.対潜支援火力計算機で確認してください') }}</span>
                <UiButton
                  variant="secondary"
                  size="sm"
                  class="h-6 gap-1 px-2 text-[10px]"
                  @click.stop="emit('open-asw-tab')"
                >
                  <span>{{ t('Result.対潜支援タブを開く') }}</span>
                  <IconArrowRight class="h-3 w-3" />
                </UiButton>
              </div>
            </td>

            <template v-else>
              <td class="px-2 py-1 text-text-primary">{{ row.hp }}</td>
              <td class="px-2 py-1">
                <template v-if="row.effectiveArmor !== undefined && row.effectiveArmor !== row.armor">
                  <span class="font-semibold text-accent">{{ row.effectiveArmor }}</span>
                  <span class="ml-0.5 text-[9px] text-text-muted">({{ row.armor }})</span>
                </template>
                <span v-else class="text-text-primary">{{ row.armor }}</span>
              </td>

              <td v-if="row.status === 'disabledAsw'" colspan="4" class="px-2 py-1 text-center text-text-muted">
                {{ t('Result.対潜攻撃不可') }}
              </td>

              <template v-else-if="row.status === 'empty'">
                <td class="px-2 py-1 text-text-muted">-</td>
                <td class="px-2 py-1"></td>
                <td class="px-2 py-1"></td>
                <td class="px-2 py-1"></td>
              </template>

              <template v-else>
                <td class="px-2 py-1 font-medium text-text-primary">{{ row.damageText }}</td>
                <td v-if="row.death >= 100" colspan="3" class="px-2 py-1 text-center">
                  <UiBadge variant="danger" size="xs" class="px-2.5 py-0.5 font-semibold">
                    {{ t('Result.確殺') }}
                  </UiBadge>
                </td>
                <template v-else>
                  <td class="px-2 py-1">
                    <div class="flex flex-col items-end gap-0.5">
                      <span :class="row.death > 0 ? 'font-medium text-text-primary' : 'text-text-muted/60'">
                        {{ formatRate(row, row.death) }}
                      </span>
                      <div v-if="row.damageText" class="h-1 w-full overflow-hidden rounded-full bg-border-subtle/70">
                        <div class="h-full rounded-full bg-status-info transition-all" :style="{ width: barWidth(row.death) }"></div>
                      </div>
                    </div>
                  </td>
                  <td class="px-2 py-1">
                    <div class="flex flex-col items-end gap-0.5">
                      <span :class="row.taiha > 0 ? 'font-medium text-text-primary' : 'text-text-muted/60'">
                        {{ formatRate(row, row.taiha) }}
                      </span>
                      <div v-if="row.damageText" class="h-1 w-full overflow-hidden rounded-full bg-border-subtle/70">
                        <div class="h-full rounded-full bg-status-danger transition-all" :style="{ width: barWidth(row.taiha) }"></div>
                      </div>
                    </div>
                  </td>
                  <td class="px-2 py-1">
                    <div class="flex flex-col items-end gap-0.5">
                      <span :class="row.chuha > 0 ? 'font-medium text-text-primary' : 'text-text-muted/60'">
                        {{ formatRate(row, row.chuha) }}
                      </span>
                      <div v-if="row.damageText" class="h-1 w-full overflow-hidden rounded-full bg-border-subtle/70">
                        <div class="h-full rounded-full bg-status-warning transition-all" :style="{ width: barWidth(row.chuha) }"></div>
                      </div>
                    </div>
                  </td>
                </template>
              </template>
            </template>
          </tr>

          <template #content>
            <slot name="tooltip" :row="row" :index="i" />
          </template>
        </UiTooltip>
      </tbody>
    </table>
  </div>
</template>
