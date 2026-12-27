<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  getAirstrikeTerms,
  getCriticalBonus,
  type AirstrikeOptions,
  type AirstrikeTerm,
} from '@/classes/aerialCombat/airstrikeDamage';
import Airbase from '@/classes/airbase/airbase';
import type Enemy from '@/classes/enemy/enemy';
import type Ship from '@/classes/fleet/ship';

interface Props {
  options: AirstrikeOptions;
  defense: Ship | Enemy;
  minSlot: number;
  maxSlot: number;
}

const props = defineProps<Props>();

const { t } = useI18n();

interface TermLine {
  label: string;
  value: string;
}

const slot = computed(() => Math.floor((props.maxSlot + props.minSlot) / 2));
const minArmor = computed(() => floor2(props.defense.actualArmor * 0.7));
const maxArmor = computed(() => floor2(props.defense.actualArmor * 1.3 - 0.6));

function floor2(value: number): number {
  return value ? Math.floor(100 * value) / 100 : 0;
}

function getDamageRange(power: number): string {
  if (!power) return '-';
  const rate = props.options.ammoRate ?? 1;
  const max = Math.floor((power - minArmor.value) * rate);
  const min = Math.floor((power - maxArmor.value) * rate);
  if (max <= 0) return t('Result.割合ダメージ');
  return `${min <= 0 ? t('Result.割合ダメージ') : min} ~ ${max}`;
}

function buildPowerLines({ pre, post }: AirstrikeTerm): TermLine[] {
  const { item } = props.options;
  const lines: TermLine[] = [];
  const add = (label: string, value: string | number) => lines.push({ label, value: String(value) });

  if (post.isSubmarine) {
    add(t('Common.対潜'), item.data.asw);
    if (item.remodel) add(t('Result.改修強化値'), `+ ${floor2(pre.actualTorpedo - item.data.asw)}`);
    add(t('Result.実対潜値'), floor2(pre.actualTorpedo));
  } else if (item.data.isTorpedoAttacker && !pre.isLandBase) {
    add(t('Common.雷装'), item.data.torpedo);
    if (pre.torpedoMultiplier !== 1) add(t('Result.雷装補正'), `× ${pre.torpedoMultiplier}`);
    if (item.bonusTorpedo) add(t('Result.改修強化値'), `+ ${floor2(item.bonusTorpedo)}`);
    if (item.attackerTorpedoBonus) add(t('Result.装備シナジーボーナス'), `+ ${item.attackerTorpedoBonus}`);
    if (item.crewTorpedoBonus) add(t('Result.熟練甲板要員ボーナス'), `+ ${item.crewTorpedoBonus}`);
    add(t('Result.実雷装値'), floor2(pre.actualTorpedo));
  } else {
    add(t('Common.爆装'), item.data.bomber);
    if (item.bonusBomber) add(t('Result.改修強化値'), `+ ${floor2(item.bonusBomber)}`);
    if (item.attackerTorpedoBonus) add(t('Result.装備シナジーボーナス'), `+ ${item.attackerTorpedoBonus}`);
    if (item.crewBomberBonus) add(t('Result.熟練甲板要員ボーナス'), `+ ${item.crewBomberBonus}`);
    add(t('Result.実爆装値'), floor2(pre.actualTorpedo));
  }
  const range = props.minSlot !== props.maxSlot ? ` (${props.minSlot} ~ ${props.maxSlot})` : '';
  add(`${t('Result.搭載数')}${range}`, slot.value);
  return lines;
}

function buildPreCapLines({ pre }: AirstrikeTerm): TermLine[] {
  const { rikuteiBonus } = props.options;
  const lines: TermLine[] = [
    { label: t('Result.種別倍率'), value: `× ${pre.typeMultiplier.toFixed(2)}` },
    { label: t('Result.航空戦定数'), value: `+ ${pre.airstrikeModifiers}` },
    { label: t('Result.基本攻撃力'), value: String(floor2(pre.baseFirePower)) },
  ];
  if (pre.B25Modifiers !== 1) lines.push({ label: t('Result.B-25補正'), value: `× ${pre.B25Modifiers.toFixed(2)}` });
  if (rikuteiBonus !== 1) lines.push({ label: t('Result.陸偵補正'), value: `× ${rikuteiBonus.toFixed(2)}` });
  lines.push({ label: t('Result.キャップ前攻撃力'), value: String(floor2(pre.preCapFirePower)) });
  return lines;
}

function buildPostCapLines({ post }: AirstrikeTerm): TermLine[] {
  const { options } = props;
  const lines: TermLine[] = [
    { label: t('Result.キャップ後攻撃力'), value: String(floor2(post.postCapFirePower)) },
  ];
  const addMultiplier = (label: string, value: number, text = value.toFixed(2)) => {
    if (value !== 1) lines.push({ label, value: `× ${text}` });
  };
  if (post.LBASModifiers && post.LBASModifiers !== 1) {
    lines.push({ label: t('Result.基地航空隊補正'), value: `+ ${post.LBASModifiers}` });
  }
  addMultiplier(t('Result.触接補正'), options.contactBonus);
  addMultiplier(t('Result.陸攻補正'), post.airbaseAttackerMultiplier);
  if (options.attacker instanceof Airbase && options.isUnion && !post.isSubmarine) {
    addMultiplier(t('Result.敵連合補正'), 1.1);
  }
  addMultiplier(t('Result.特殊敵補正'), post.specialEnemyMultiplier);
  addMultiplier(t('Result.特効'), options.manualAfterCapBonus, String(options.manualAfterCapBonus));
  if (options.isCritical) {
    lines.push({ label: t('Result.クリティカル補正'), value: '× 1.50' });
    lines.push({
      label: t('Result.熟練度クリティカル補正'),
      value: `× ${getCriticalBonus(options.attacker, options.item).toFixed(2)}`,
    });
  }
  return lines;
}

function buildResultLines({ post }: AirstrikeTerm): TermLine[] {
  const lines: TermLine[] = [
    { label: t('Result.最終攻撃力'), value: String(floor2(post.finalFirePower)) },
    { label: t('Common.装甲'), value: `${minArmor.value} ~ ${maxArmor.value}` },
  ];
  const ammoRate = props.options.ammoRate ?? 1;
  if (ammoRate !== 1) {
    lines.push({ label: t('Result.弾薬補正値'), value: `× ${ammoRate}` });
  }
  lines.push({ label: t('Result.ダメージ幅'), value: getDamageRange(post.finalFirePower) });
  return lines;
}

const termGroups = computed<TermLine[][][]>(() => (
  getAirstrikeTerms(props.options, props.defense, slot.value).map((term) => [
    buildPowerLines(term),
    buildPreCapLines(term),
    buildPostCapLines(term),
    buildResultLines(term),
  ])
));
</script>

<template>
  <div class="grid gap-2" :class="termGroups.length > 1 ? 'grid-cols-2' : ''">
    <div
      v-for="(groups, i) in termGroups"
      :key="i"
      class="flex min-w-44 flex-col text-[11px] font-normal tabular-nums"
      :class="termGroups.length > 1 ? 'rounded border border-border-subtle p-2' : ''"
    >
      <dl
        v-for="(lines, j) in groups"
        :key="j"
        class="grid grid-cols-[auto_auto] gap-x-4"
        :class="j > 0 ? 'mt-1 border-t border-border-subtle pt-1' : ''"
      >
        <template v-for="line in lines" :key="line.label">
          <dt class="text-text-secondary">{{ line.label }}</dt>
          <dd class="text-right text-text-primary">{{ line.value }}</dd>
        </template>
      </dl>
    </div>
  </div>
</template>
