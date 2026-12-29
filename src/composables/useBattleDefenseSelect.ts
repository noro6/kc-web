import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type Enemy from '@/classes/enemy/enemy';
import type Fleet from '@/classes/fleet/fleet';
import { useAirCalcStore } from '@/stores/airCalc';

export interface BattleDefenseOption {
  label: string;
  value: number;
  ships: Enemy[];
  isUnion: boolean;
}

export interface UseBattleDefenseSelectOptions {
  fleet: () => Fleet;
  defenseIndex: () => number | undefined;
  onUpdateDefenseIndex: (index: number) => void;
}

export function useBattleDefenseSelect(options: UseBattleDefenseSelectOptions) {
  const { t } = useI18n();
  const airCalcStore = useAirCalcStore();

  const localDefenseIndex = ref(0);

  const defenseFleets = computed<BattleDefenseOption[]>(() => {
    void airCalcStore.calcRevision;
    return airCalcStore.calcManager.battleInfo.fleets.map((f, i) => ({
      label: f.nodeName ? `${t('Result.x戦目', { number: i + 1 })} (${f.nodeName})` : t('Result.x戦目', { number: i + 1 }),
      value: i,
      ships: f.enemies.filter((v) => v.data.id > 0),
      isUnion: f.isUnion,
    }));
  });

  const defenseSelectOptions = computed(() =>
    defenseFleets.value.map((d) => ({ value: String(d.value), label: d.label })),
  );

  const activeDefenseIndex = computed<number>(() => {
    const propIndex = options.defenseIndex();
    const raw = propIndex !== undefined ? propIndex : localDefenseIndex.value;
    return Math.max(0, Math.min(raw, Math.max(0, defenseFleets.value.length - 1)));
  });

  const defenseFleet = computed(() => defenseFleets.value[activeDefenseIndex.value]);

  function handleDefenseChange(val: string): void {
    const idx = Number(val);
    if (!Number.isFinite(idx)) return;
    localDefenseIndex.value = idx;
    options.onUpdateDefenseIndex(idx);
  }

  watch(
    () => [options.fleet(), defenseFleets.value.length] as const,
    () => {
      if (options.defenseIndex() === undefined) {
        localDefenseIndex.value = Math.max(0, defenseFleets.value.length - 1);
      }
    },
    { immediate: true },
  );

  return {
    defenseFleets,
    defenseSelectOptions,
    activeDefenseIndex,
    defenseFleet,
    handleDefenseChange,
  };
}
