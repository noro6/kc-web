<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconChevronDoubleLeft from '~icons/mdi/chevron-double-left';
import IconChevronDoubleRight from '~icons/mdi/chevron-double-right';
import IconChevronLeft from '~icons/mdi/chevron-left';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconClose from '~icons/mdi/close';
import IconMagnify from '~icons/mdi/magnify';
import { UiButton, UiDialog, UiInput } from '@/components/ui';
import { assetUrl } from '@/lib/utils';

export interface CarteFullRowItem {
  rank: number;
  name: string;
  imgId: number;
  isShip: boolean;
  subText?: string;
  cells: string[];
  detailMode: 'orig' | 'ship' | 'item';
  detailId: number;
  detailLevel?: number;
}

export interface CarteFullListColumn {
  key: string;
  header: string;
}

interface Props {
  open: boolean;
  title: string;
  columns: readonly CarteFullListColumn[];
  rows: readonly CarteFullRowItem[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  'open-detail': [payload: { mode: 'orig' | 'ship' | 'item'; id: number; level?: number }];
}>();

const { t } = useI18n();

const keyword = ref('');
const page = ref(1);
const itemsPerPage = 50;

watch(
  () => [props.open, props.title] as const,
  ([isOpen]) => {
    if (isOpen) {
      keyword.value = '';
      page.value = 1;
    }
  },
);

watch(keyword, () => {
  page.value = 1;
});

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return props.rows;
  return props.rows.filter((r) => r.name.toLowerCase().includes(kw));
});

const pageCount = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / itemsPerPage)));

const pagedRows = computed(() => {
  const start = (page.value - 1) * itemsPerPage;
  return filteredRows.value.slice(start, start + itemsPerPage);
});
</script>

<template>
  <UiDialog
    :open="props.open"
    hide-header
    :title="props.title"
    body-class="flex max-h-[88vh] flex-col overflow-hidden p-0"
    class="w-[min(96vw,540px)] max-w-none overflow-hidden"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex max-h-[88vh] flex-col">
      <!-- Header -->
      <div class="flex shrink-0 items-center border-b border-border-subtle px-3 py-2">
        <div class="truncate text-sm font-medium text-text-primary">{{ props.title }}</div>
        <UiButton
          variant="ghost"
          size="icon"
          class="ml-auto h-7 w-7 shrink-0"
          aria-label="閉じる"
          @click="emit('update:open', false)"
        >
          <IconClose class="h-4 w-4" />
        </UiButton>
      </div>

      <!-- Search -->
      <div class="flex shrink-0 items-center gap-2 border-b border-border-subtle px-2.5 py-2">
        <div class="relative flex-1">
          <IconMagnify class="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
          <UiInput v-model="keyword" class="pr-7 pl-7" />
          <button
            v-if="keyword"
            type="button"
            class="absolute top-1/2 right-1.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-text-muted hover:text-text-primary"
            aria-label="クリア"
            @click="keyword = ''"
          >
            <IconClose class="h-3.5 w-3.5" />
          </button>
        </div>
        <span class="whitespace-nowrap text-[11px] text-text-secondary tabular-nums">
          {{ filteredRows.length }} / {{ props.rows.length }}
        </span>
      </div>

      <!-- Scrollable Table -->
      <div class="max-h-[62vh] flex-1 overflow-auto">
        <table class="w-full border-collapse text-xs">
          <thead class="sticky top-0 z-10 border-b border-border-subtle bg-elevated text-[11px] text-text-secondary">
            <tr>
              <th class="w-[34px] whitespace-nowrap px-2 py-1.5 text-right font-medium">{{ t('Database.順位') }}</th>
              <th class="whitespace-nowrap px-2 py-1.5 text-left font-medium">{{ t('Database.名称') }}</th>
              <th
                v-for="col in props.columns"
                :key="col.key"
                class="whitespace-nowrap px-2 py-1.5 text-right font-medium"
              >
                {{ t(col.header) }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border-subtle/60">
            <tr
              v-for="(row, idx) in pagedRows"
              :key="`fl_${row.rank}_${idx}`"
              class="cursor-pointer transition-colors hover:bg-subtle/70"
              @click="emit('open-detail', { mode: row.detailMode, id: row.detailId, level: row.detailLevel })"
            >
              <td class="w-[34px] whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-secondary tabular-nums">
                {{ row.rank }}
              </td>
              <td class="w-full max-w-0 overflow-hidden px-1 py-1">
                <div class="flex min-w-0 items-center">
                  <img
                    v-if="row.isShip"
                    :src="assetUrl(`img/ship/banner/${row.imgId}.png`)"
                    alt=""
                    draggable="false"
                    loading="lazy"
                    class="mr-1.5 h-[26px] w-[104px] shrink-0 object-cover"
                  />
                  <img
                    v-else
                    :src="assetUrl(`img/type/icon${row.imgId}.png`)"
                    alt=""
                    draggable="false"
                    loading="lazy"
                    class="mr-1.5 h-6 w-6 shrink-0 object-contain"
                  />
                  <div class="min-w-0">
                    <div class="truncate text-[11px] text-text-primary">{{ row.name }}</div>
                    <div v-if="row.subText" class="truncate text-[10px] leading-tight text-text-secondary tabular-nums">
                      {{ row.subText }}
                    </div>
                  </div>
                </div>
              </td>
              <td
                v-for="(cell, cellIdx) in row.cells"
                :key="`flc_${row.rank}_${cellIdx}`"
                class="w-[1%] whitespace-nowrap px-2 py-1 text-right text-[11px] text-text-primary tabular-nums"
              >
                {{ cell }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div v-if="pageCount > 1" class="flex shrink-0 items-center justify-center gap-2 border-t border-border-subtle px-3 py-2 text-xs text-text-secondary">
        <UiButton variant="outline" size="icon" class="h-7 w-7" :aria-label="t('UI.最初のページ')" :disabled="page <= 1" @click="page = 1">
          <IconChevronDoubleLeft class="h-4 w-4" />
        </UiButton>
        <UiButton variant="outline" size="icon" class="h-7 w-7" :disabled="page <= 1" @click="page -= 1">
          <IconChevronLeft class="h-4 w-4" />
        </UiButton>
        <span class="min-w-[56px] text-center tabular-nums">{{ page }} / {{ pageCount }}</span>
        <UiButton variant="outline" size="icon" class="h-7 w-7" :disabled="page >= pageCount" @click="page += 1">
          <IconChevronRight class="h-4 w-4" />
        </UiButton>
        <UiButton variant="outline" size="icon" class="h-7 w-7" :aria-label="t('UI.最後のページ')" :disabled="page >= pageCount" @click="page = pageCount">
          <IconChevronDoubleRight class="h-4 w-4" />
        </UiButton>
      </div>
    </div>
  </UiDialog>
</template>
