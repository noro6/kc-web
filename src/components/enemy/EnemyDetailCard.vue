<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import Enemy from '@/classes/enemy/enemy';
import Item from '@/classes/item/item';
import { formatEnemyDisplayName } from '@/composables/enemyMutations';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import ItemSlotRow from '@/components/item/ItemSlotRow.vue';

interface Props {
  enemy: Enemy;
  readonly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  readonly: true,
});

const emit = defineEmits<{
  'select-slot': [slotIndex: number];
  'update:enemy': [next: Enemy];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);
const enemyName = computed(() => formatEnemyDisplayName(props.enemy.data.name, needTrans.value, t));

const airPowerDetail = computed(() => {
  const powers = props.enemy.items.map((v) => (v.data.isRecon ? 0 : v.fullAirPower));
  return powers.some((v) => v > 0) ? `( ${powers.join(' | ')} )` : '';
});

const airPowerDetailAb = computed(() => {
  const powers = props.enemy.items.map((v) => v.fullAirPower);
  return powers.some((v) => v > 0) ? `( ${powers.join(' | ')} )` : '';
});

const sumSlot = computed(() => props.enemy.items.reduce((acc, item) => acc + item.fullSlot, 0));

function handleUpdateSlot(slotIndex: number, item: Item): void {
  if (props.readonly) return;
  const nextItems = props.enemy.items.slice();
  nextItems[slotIndex] = item;
  emit('update:enemy', new Enemy(props.enemy.data, nextItems, props.enemy.isEscort));
}

function handleRemoveSlot(slotIndex: number): void {
  if (props.readonly) return;
  const nextItems = props.enemy.items.slice();
  nextItems[slotIndex] = new Item();
  emit('update:enemy', new Enemy(props.enemy.data, nextItems, props.enemy.isEscort));
}
</script>

<template>
  <div class="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-elevated p-2">
    <!-- Header -->
    <div class="flex items-center gap-2">
      <div class="relative h-[30px] w-[120px] shrink-0 overflow-hidden rounded-xs bg-subtle/40">
        <img
          :src="assetUrl(`img/ship/banner/${props.enemy.data.id}.png`)"
          :alt="enemyName"
          class="h-[30px] w-[120px] object-contain"
        />
        <img
          v-if="props.enemy.hasRadar"
          :src="assetUrl('img/type/icon11.png')"
          alt=""
          class="absolute right-0 top-0 h-[18px] w-[18px] rounded-full bg-black/75 p-0.5"
        />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-text-secondary tabular-nums">
          <span class="font-semibold text-accent">id {{ props.enemy.data.id }}</span>
          <span>{{ t('Common.耐久') }} <strong class="text-text-primary">{{ props.enemy.data.hp }}</strong></span>
          <span>{{ t('Common.装甲') }} <strong class="text-text-primary">{{ props.enemy.actualArmor }}</strong></span>
        </div>
        <div class="truncate text-xs font-medium text-text-primary">{{ enemyName }}</div>
      </div>
    </div>

    <!-- Air power & stats -->
    <div class="flex flex-col gap-0.5 px-0.5 text-[10px] text-text-secondary tabular-nums">
      <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
        <span v-if="props.enemy.fullAirPower > 0 || !props.enemy.fullLBAirPower">
          {{ t('Common.制空') }} <strong class="text-text-primary">{{ props.enemy.fullAirPower }}</strong>
          <span v-if="airPowerDetail" class="ml-1 text-text-muted">{{ airPowerDetail }}</span>
        </span>
        <span v-if="props.enemy.fullLBAirPower && props.enemy.fullLBAirPower !== props.enemy.fullAirPower">
          {{ t('Common.基地制空') }} <strong class="text-text-primary">{{ props.enemy.fullLBAirPower }}</strong>
          <span v-if="airPowerDetailAb" class="ml-1 text-text-muted">{{ airPowerDetailAb }}</span>
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-x-3">
        <span>{{ t('Common.装備命中') }} <strong class="text-text-primary">{{ props.enemy.sumItemAccuracy }}</strong></span>
        <span>{{ t('Common.総搭載数') }} <strong class="text-text-primary">{{ sumSlot }}</strong></span>
      </div>
    </div>

    <!-- Item slots -->
    <div class="kc-item-list flex flex-col border-t border-border-subtle pt-1">
      <ItemSlotRow
        v-for="(item, idx) in props.enemy.items"
        :key="idx"
        :item="item"
        :index="idx"
        :max-slot="999"
        :init-slot="props.enemy.data.slots[idx] ?? 0"
        :readonly="props.readonly"
        :is-enemy="true"
        :item-parent="props.enemy"
        @select="(slotIdx) => { if (!props.readonly) emit('select-slot', slotIdx); }"
        @remove="handleRemoveSlot"
        @update:item="(next) => handleUpdateSlot(idx, next)"
      />
    </div>
  </div>
</template>
