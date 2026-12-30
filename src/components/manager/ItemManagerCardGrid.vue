<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import IconSort from '~icons/mdi/sort';
import Convert from '@/classes/convert';
import type ItemMaster from '@/classes/item/itemMaster';
import type { ItemManagerGroup } from '@/lib/itemManagerFilter';
import { assetUrl } from '@/lib/utils';
import { UiCard, UiPopover } from '@/components/ui';

interface Props {
  groups: readonly ItemManagerGroup[];
  visibleAllCount: boolean;
  needTrans: boolean;
  isNotJapanese: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  selectSortKey: [typeId: number, key: string];
  clickItem: [master: ItemMaster, event: MouseEvent];
  hoverItem: [master: ItemMaster, event: MouseEvent];
  leaveItem: [];
}>();

const { t } = useI18n();

const isSingleGroup = computed(() => props.groups.length === 1);

function itemDisplayName(master: ItemMaster): string {
  return props.needTrans ? t(master.name) : master.name;
}

function formatSortKeyLabel(key: string): string {
  const str = Convert.convertAttributeString(key);
  return props.isNotJapanese ? t(`Common.${str}`) : str;
}
</script>

<template>
  <div
    :class="isSingleGroup
      ? 'grid grid-cols-1'
      : 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'"
  >
    <UiCard
      v-for="group in props.groups"
      :key="`type-${group.type.id}`"
      class="flex min-w-0 flex-col overflow-hidden"
    >
      <div class="flex items-center gap-1.5 border-b border-border-subtle bg-subtle/40 px-2.5 py-1.5">
        <img
          :src="assetUrl(`./img/type/type${group.type.id}.png`)"
          :alt="`type-${group.type.id}`"
          class="h-6 w-6 shrink-0 object-contain"
        />
        <span class="min-w-0 flex-1 truncate text-xs font-semibold text-text-primary">
          {{ t(`EType.${group.type.name}`) }}
        </span>
        <span class="shrink-0 text-[10px] text-text-muted tabular-nums">
          {{ group.items.length }}
        </span>

        <span
          v-if="group.selectedKey !== 'id'"
          class="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent"
        >
          {{ formatSortKeyLabel(group.selectedKey) }}
        </span>

        <UiPopover v-if="group.type.sortKey?.length" align="end" class="min-w-36 p-1">
          <template #trigger>
            <button
              type="button"
              class="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
              :aria-label="t('Common.ソート')"
            >
              <IconSort class="h-3.5 w-3.5" />
            </button>
          </template>
          <div class="flex flex-col text-xs">
            <button
              type="button"
              class="cursor-pointer rounded px-2.5 py-1.5 text-left transition-colors hover:bg-subtle"
              :class="group.selectedKey === 'id' ? 'bg-accent-soft font-medium text-accent' : 'text-text-primary'"
              @click="emit('selectSortKey', group.type.id, 'id')"
            >
              {{ t('Database.図鑑ID') }}
            </button>
            <button
              v-for="sortKey in group.type.sortKey"
              :key="`sort-${group.type.id}-${sortKey}`"
              type="button"
              class="cursor-pointer rounded px-2.5 py-1.5 text-left transition-colors hover:bg-subtle"
              :class="group.selectedKey === sortKey ? 'bg-accent-soft font-medium text-accent' : 'text-text-primary'"
              @click="emit('selectSortKey', group.type.id, sortKey)"
            >
              {{ formatSortKeyLabel(sortKey) }}
            </button>
          </div>
        </UiPopover>
      </div>

      <div
        :class="isSingleGroup
          ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
          : 'divide-y divide-border-subtle/60'"
      >
        <button
          v-for="row in group.items"
          :key="`item-${row.master.id}`"
          type="button"
          class="flex w-full cursor-pointer items-start gap-1.5 px-2 py-1.5 text-left transition-colors hover:bg-accent-soft/45 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring-focus"
          :class="[
            row.allCount === 0 && 'opacity-55',
            isSingleGroup && 'border-r border-b border-border-subtle/50',
          ]"
          @click="emit('clickItem', row.master, $event)"
          @mouseenter="emit('hoverItem', row.master, $event)"
          @mouseleave="emit('leaveItem')"
        >
          <img
            :src="assetUrl(`./img/type/icon${row.master.iconTypeId}.png`)"
            :alt="`icon-${row.master.iconTypeId}`"
            class="mt-0.5 h-5 w-5 shrink-0 object-contain"
          />
          <span class="min-w-0 flex-1 truncate pt-0.5 text-[11px] text-text-primary">
            {{ itemDisplayName(row.master) }}
          </span>

          <div class="shrink-0 text-right text-[11px] leading-5 tabular-nums">
            <div
              v-if="props.visibleAllCount && row.allCount > 0"
              class="font-semibold text-accent"
            >
              {{ row.allCount }}
            </div>
            <div
              v-for="detail in row.details"
              :key="`detail-${row.master.id}-${detail.remodel}`"
              class="flex items-center justify-end gap-1.5"
            >
              <span v-if="detail.remodel > 0" class="text-[10px] font-medium text-[var(--remodel-color)]">
                ★{{ detail.remodel }}
              </span>
              <span class="min-w-4 text-text-primary">{{ detail.count }}</span>
            </div>
          </div>
        </button>
      </div>
    </UiCard>
  </div>
</template>
