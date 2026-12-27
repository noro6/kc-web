<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconCompareHorizontal from '~icons/mdi/compare-horizontal';
import IconOpenInNew from '~icons/mdi/open-in-new';
import Const from '@/classes/const';
import ItemMaster from '@/classes/item/itemMaster';
import type { ItemPickerEntry } from '@/composables/itemPickerFilter';
import { UiButton } from '@/components/ui';
import ItemTooltip from './ItemTooltip.vue';

interface Props {
  entry: ItemPickerEntry | null;
  isAirbaseMode: boolean;
  canCompare: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  compare: [entry: ItemPickerEntry];
}>();

const { t } = useI18n();

const typeLabel = computed(() => {
  const apiTypeId = props.entry?.item.data.apiTypeId;
  if (!apiTypeId) return '';
  const found = Const.ITEM_API_TYPE.find((v) => v.id === apiTypeId);
  return found ? t(`EType.${found.name}`) : '';
});

function openWiki(): void {
  if (!props.entry || props.entry.item.data.isEnemyItem) return;
  window.open(ItemMaster.getWikiURL(props.entry.item.data), '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <aside class="hidden w-[268px] shrink-0 flex-col border-l border-border-subtle bg-elevated/40 lg:flex">
    <div v-if="props.entry" class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
      <div v-if="typeLabel || (props.entry.text.length && props.entry.text[0] !== 'Saury')" class="flex flex-wrap items-center gap-1">
        <span v-if="typeLabel" class="rounded bg-subtle px-1.5 py-0.5 text-[10px] text-text-secondary">
          {{ typeLabel }}
        </span>
        <span
          v-for="tag in (props.entry.text[0] === 'Saury' ? [] : props.entry.text)"
          :key="tag"
          class="rounded border border-accent/60 bg-surface px-1 text-[10px] font-semibold text-accent"
        >
          {{ tag }}
        </span>
      </div>

      <ItemTooltip
        :item="props.entry.item"
        :bonus-status="props.entry.bonus"
        :is-airbase="props.isAirbaseMode"
        hide-type
        class="w-full"
      />

      <div class="mt-auto flex flex-wrap gap-1.5 border-t border-border-subtle pt-2.5">
        <UiButton
          variant="secondary"
          size="sm"
          class="flex-1 text-[11px]"
          :disabled="!props.canCompare"
          @click="emit('compare', props.entry)"
        >
          <IconCompareHorizontal class="h-3.5 w-3.5" />
          <span>{{ t('ItemList.装備比較') }}</span>
        </UiButton>
        <UiButton
          variant="secondary"
          size="sm"
          class="flex-1 text-[11px]"
          :disabled="props.entry.item.data.isEnemyItem"
          @click="openWiki"
        >
          <IconOpenInNew class="h-3.5 w-3.5" />
          <span>Wiki</span>
        </UiButton>
      </div>
    </div>
    <div v-else class="flex flex-1 items-center justify-center p-4 text-center text-[11px] text-text-muted">
      {{ t('ItemList.詳細プレースホルダ') }}
    </div>
  </aside>
</template>
