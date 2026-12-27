<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconClose from '~icons/mdi/close';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import IconUndo from '~icons/mdi/undo';
import type EnemyFleet from '@/classes/enemy/enemyFleet';
import { assetUrl } from '@/lib/utils';

export interface QueuedBattleItem {
  fleet: EnemyFleet;
  area: number;
  nodeName: string;
  iconPath: string;
  isBoss: boolean;
}

interface Props {
  items: QueuedBattleItem[];
  maxCount?: number;
}

const props = withDefaults(defineProps<Props>(), {
  maxCount: 10,
});

const emit = defineEmits<{
  'focus-item': [item: QueuedBattleItem];
  'remove-item': [index: number];
  undo: [];
  clear: [];
}>();

const { t } = useI18n();
</script>

<template>
  <div
    class="rounded-lg border border-border-subtle bg-surface/80 p-2.5"
    :class="props.items.length === 0 ? 'hidden lg:block' : ''"
  >
    <div class="mb-2 flex items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-1.5 text-xs">
        <span class="font-semibold text-text-primary">{{ t('UI.選択済みルート') }}</span>
        <span class="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary tabular-nums">
          {{ props.items.length }} / {{ props.maxCount }}
        </span>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          class="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-border-subtle bg-elevated px-2 text-[10px] font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="props.items.length === 0"
          @click="emit('undo')"
        >
          <IconUndo class="h-3 w-3" />
          <span>{{ t('UI.1つ戻す') }}</span>
        </button>
        <button
          type="button"
          class="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-border-subtle bg-elevated px-2 text-[10px] font-medium text-text-secondary transition-colors hover:border-status-danger/50 hover:text-status-danger disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="props.items.length === 0"
          @click="emit('clear')"
        >
          <IconTrashCanOutline class="h-3 w-3" />
          <span>{{ t('Common.リセット') }}</span>
        </button>
      </div>
    </div>

    <div v-if="props.items.length > 0" class="flex flex-wrap items-center gap-1">
      <template v-for="(item, i) in props.items" :key="`${item.area}-${item.nodeName}-${i}`">
        <IconChevronRight v-if="i > 0" class="h-3.5 w-3.5 shrink-0 text-text-muted" />
        <div
          class="inline-flex h-6 items-center overflow-hidden rounded-full border text-[11px] tabular-nums transition-colors"
          :class="item.isBoss
            ? 'border-status-danger/45 bg-status-danger-soft/35 text-status-danger'
            : 'border-border-subtle bg-elevated text-text-primary'"
        >
          <button
            type="button"
            class="inline-flex h-full cursor-pointer items-center gap-1 pl-1.5 pr-1 hover:bg-subtle/60"
            @click="emit('focus-item', item)"
          >
            <span class="text-[10px] font-semibold opacity-75">{{ i + 1 }}</span>
            <img
              :src="assetUrl(item.iconPath)"
              alt=""
              class="h-3.5 w-auto max-w-[18px] shrink-0 object-contain"
            />
            <span class="font-semibold">{{ item.nodeName }}</span>
          </button>
          <button
            type="button"
            class="inline-flex h-full cursor-pointer items-center border-l border-border-subtle/60 px-1 text-text-muted transition-colors hover:bg-status-danger-soft/60 hover:text-status-danger"
            :aria-label="t('Common.削除')"
            @click.stop="emit('remove-item', i)"
          >
            <IconClose class="h-3 w-3" />
          </button>
        </div>
      </template>
    </div>
    <div v-else class="py-1 text-[11px] text-text-muted">
      {{ t('Enemies.展開したい海域、セル、敵編成を選択してください。') }}
    </div>
  </div>
</template>
