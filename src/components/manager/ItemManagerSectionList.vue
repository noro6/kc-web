<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconSort from '~icons/mdi/sort';
import Convert from '@/classes/convert';
import type ItemMaster from '@/classes/item/itemMaster';
import type { ItemManagerGroup } from '@/lib/itemManagerFilter';
import { assetUrl } from '@/lib/utils';
import { UiPopover } from '@/components/ui';

interface Props {
  groups: readonly ItemManagerGroup[];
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

function itemDisplayName(master: ItemMaster): string {
  return props.needTrans ? t(master.name) : master.name;
}

function formatSortKeyLabel(key: string): string {
  const str = Convert.convertAttributeString(key);
  return props.isNotJapanese ? t(`Common.${str}`) : str;
}

function groupTotalStock(group: ItemManagerGroup): number {
  let total = 0;
  for (let i = 0; i < group.items.length; i += 1) {
    total += group.items[i].allCount;
  }
  return total;
}

function detailChipClass(remodel: number): string {
  if (remodel > 0) {
    return 'border-border-subtle bg-elevated';
  }
  return 'border-border-subtle/80 bg-subtle/80';
}
</script>

<template>
  <div class="space-y-3">
    <section
      v-for="group in props.groups"
      :key="`section-${group.type.id}`"
      class="overflow-hidden rounded-xl border border-border-subtle bg-surface"
    >
      <!-- Section header bar -->
      <div class="flex items-center gap-2 border-b border-border-subtle bg-subtle/45 px-3 py-1.5">
        <img
          :src="assetUrl(`./img/type/type${group.type.id}.png`)"
          :alt="`type-${group.type.id}`"
          class="h-6 w-6 shrink-0 object-contain"
        />
        <span class="min-w-0 truncate text-xs font-semibold text-text-primary">
          {{ t(`EType.${group.type.name}`) }}
        </span>
        <span class="shrink-0 rounded-full bg-subtle px-1.5 py-0.5 text-[10px] text-text-muted tabular-nums">
          {{ t('ItemList.x件', { number: group.items.length }) }}
        </span>
        <span
          v-if="groupTotalStock(group) > 0"
          class="shrink-0 text-[11px] font-medium text-text-secondary tabular-nums"
        >
          {{ t('UI.所持計x個', { count: groupTotalStock(group) }) }}
        </span>

        <div class="ml-auto flex items-center gap-1.5">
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
      </div>

      <!-- Horizontal compact tile grid -->
      <div class="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        <button
          v-for="row in group.items"
          :key="`tile-${row.master.id}`"
          type="button"
          class="flex min-w-0 cursor-pointer flex-col justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring-focus"
          :class="row.allCount > 0
            ? 'border-border-subtle bg-surface hover:border-accent/55 hover:bg-accent-soft/25'
            : 'border-dashed border-border-subtle/80 bg-subtle/35 opacity-60 hover:border-border-strong hover:opacity-90'"
          @click="emit('clickItem', row.master, $event)"
          @mouseenter="emit('hoverItem', row.master, $event)"
          @mouseleave="emit('leaveItem')"
        >
          <!-- Top row: Icon + Name + Total count badge -->
          <div class="flex items-center gap-1.5">
            <img
              :src="assetUrl(`./img/type/icon${row.master.iconTypeId}.png`)"
              :alt="`icon-${row.master.iconTypeId}`"
              class="h-5 w-5 shrink-0 object-contain"
            />
            <span
              class="min-w-0 flex-1 truncate text-xs"
              :class="row.allCount > 0 ? 'font-medium text-text-primary' : 'text-text-secondary'"
            >
              {{ itemDisplayName(row.master) }}
            </span>
            <span
              v-if="row.allCount > 0"
              class="inline-flex shrink-0 items-baseline gap-0.5 rounded-md bg-subtle/85 px-1.5 py-0.5 text-text-muted tabular-nums"
              :title="t('Database.総所持数表示')"
            >
              <span class="text-[10px] opacity-80">
                {{ t('UI.合計短縮') }}
              </span>
              <span class="text-xs font-semibold text-text-primary">
                {{ row.allCount }}
              </span>
            </span>
          </div>

          <!-- Bottom row: Large readable remodel breakdown chips -->
          <div v-if="row.details.length > 0" class="flex flex-wrap items-center gap-1.5">
            <span
              v-for="detail in row.details"
              :key="`chip-${row.master.id}-${detail.remodel}`"
              class="inline-flex items-baseline gap-0.5 rounded-md border px-1.5 py-0.5 leading-snug tabular-nums"
              :class="detailChipClass(detail.remodel)"
            >
              <template v-if="detail.remodel > 0">
                <span class="text-[11px] font-semibold text-[var(--remodel-color)]">★{{ detail.remodel }}</span>
                <span class="text-[10px] text-text-muted">×</span>
                <span class="text-xs font-semibold text-text-primary">{{ detail.count }}</span>
              </template>
              <template v-else>
                <span class="text-[10px] text-text-muted">×</span>
                <span class="text-xs font-semibold text-text-primary">{{ detail.count }}</span>
              </template>
            </span>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>
