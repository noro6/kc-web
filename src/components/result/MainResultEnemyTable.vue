<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconInformationOutline from '~icons/mdi/information-outline';
import type Enemy from '@/classes/enemy/enemy';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import EnemyMaster from '@/classes/enemy/enemyMaster';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiButton } from '@/components/ui';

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
    items: { name: string; iconTypeId: number; fullSlot: number; slotResult: number; deathRate: number }[];
  }[] = [];

  for (let i = 0; i < fleet.enemies.length; i += 1) {
    const enemy = fleet.enemies[i];
    const planes = enemy.items.filter((v) => v.data.isPlane && !v.data.isRecon);
    if (planes.length) {
      rows.push({
        enemy,
        index: i,
        allDeathRate: enemy.allPlaneDeathRate,
        items: planes.map((plane) => ({
          name: plane.data.name,
          iconTypeId: plane.data.iconTypeId,
          fullSlot: plane.fullSlot,
          slotResult: plane.slotResult,
          deathRate: Math.floor(plane.deathRate),
        })),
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
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <h4 class="text-xs font-semibold text-text-primary">{{ t('Result.敵機残数') }}</h4>
    <div v-if="enemyRows.length > 0" class="overflow-x-auto rounded-md border border-border-subtle">
      <table class="w-full border-collapse whitespace-nowrap text-right text-[11px] tabular-nums">
        <thead>
          <tr class="border-b border-border-strong bg-subtle/70 text-[10px] text-text-secondary">
            <th class="px-2 py-1 text-center">{{ t('Result.敵艦') }}</th>
            <th class="px-2 py-1 text-center">{{ t('Fleet.装備') }}</th>
            <th class="px-2 py-1">{{ t('Result.初期搭載') }}</th>
            <th class="px-2 py-1">{{ t('Result.残数平均') }}</th>
            <th class="px-2 py-1">{{ t('Result.全滅率') }}</th>
            <th class="px-2 py-1">{{ t('Result.棒立ち率') }}</th>
            <th v-if="!props.capturing" class="px-2 py-1 text-center">{{ t('Result.詳細') }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(row, i) in enemyRows" :key="i">
            <tr
              v-for="(item, j) in row.items"
              :key="`${i}-${j}`"
              class="border-b border-border-subtle hover:bg-subtle/40"
            >
              <td
                v-if="j === 0"
                :rowspan="row.items.length"
                class="max-w-36 truncate px-2 py-0.5 text-center text-xs text-text-primary"
              >
                {{ getEnemyName(row.enemy.data.name) }}
              </td>
              <td class="px-1.5 py-0.5 text-left" :class="`type-${item.iconTypeId}`">
                <div class="flex items-center gap-1">
                  <img
                    :src="assetUrl(`img/type/icon${item.iconTypeId}.png`)"
                    alt=""
                    class="h-5 w-5 shrink-0 object-contain"
                  />
                  <span class="max-w-44 truncate text-[11px] text-text-primary">
                    {{ needTrans ? t(item.name) : item.name }}
                  </span>
                </div>
              </td>
              <td class="px-2 py-0.5">{{ item.fullSlot }}</td>
              <td class="px-2 py-0.5">{{ item.slotResult }}</td>
              <td class="px-2 py-0.5">{{ item.deathRate > 0 ? `${item.deathRate} %` : '-' }}</td>
              <td v-if="j === 0" :rowspan="row.items.length" class="px-2 py-0.5">
                {{ row.allDeathRate > 0 ? `${row.allDeathRate} %` : '-' }}
              </td>
              <td v-if="j === 0 && !props.capturing" :rowspan="row.items.length" class="px-1.5 py-0.5 text-center">
                <UiButton
                  variant="ghost"
                  size="icon"
                  class="h-6 w-6 text-accent"
                  @click="emit('select-enemy', row.enemy, row.index)"
                >
                  <IconInformationOutline class="h-4 w-4" />
                </UiButton>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p v-else class="rounded-md border border-dashed border-border-subtle py-3 text-center text-[11px] text-text-muted">
      -
    </p>
  </div>
</template>
