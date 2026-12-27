<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconClipboardOutline from '~icons/mdi/clipboard-outline';
import IconDockRight from '~icons/mdi/dock-right';
import type Ship from '@/classes/fleet/ship';
import { useClipboardTrayStore } from '@/stores/clipboardTray';
import { useShipClipboardStore } from '@/stores/shipClipboard';
import { UiButton, UiPopover } from '@/components/ui';
import ShipClipboardItemCard from './ShipClipboardItemCard.vue';

const emit = defineEmits<{
  select: [ship: Ship];
}>();

const { t } = useI18n();
const clipboardStore = useShipClipboardStore();
const clipboardTrayStore = useClipboardTrayStore();

const open = ref(false);
const count = computed(() => clipboardStore.count);
const isEmpty = computed(() => count.value === 0);

function handleSelect(ship: Ship): void {
  emit('select', ship);
  open.value = false;
}

function handleOpenDrawer(): void {
  open.value = false;
  clipboardTrayStore.openShipTab();
}
</script>

<template>
  <UiPopover
    v-model:open="open"
    align="center"
    side="bottom"
    :class="isEmpty ? 'w-[min(92vw,17.5rem)] p-3' : 'w-[min(92vw,22rem)] p-2'"
  >
    <template #trigger>
      <button
        type="button"
        :title="isEmpty ? t('UI.クリップボードが空です') : t('Fleet.艦娘クリップボード')"
        class="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border px-2 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus"
        :class="isEmpty
          ? 'border-dashed border-border-strong/60 bg-surface/40 text-text-muted hover:border-border-strong hover:bg-surface/75 hover:text-text-secondary'
          : 'border-border-subtle bg-surface/90 text-text-secondary shadow-2xs hover:border-accent/55 hover:text-text-primary'"
      >
        <IconClipboardOutline v-if="isEmpty" class="h-3.5 w-3.5" />
        <IconClipboardArrowDown v-else class="h-3.5 w-3.5 text-accent" />
        <span>{{ t('Fleet.クリップボード') }}</span>
        <span
          v-if="count > 0"
          class="rounded-full bg-accent-soft px-1.5 text-[9.5px] font-semibold leading-tight text-accent tabular-nums"
        >
          {{ count }}
        </span>
      </button>
    </template>

    <!-- 0 items guide -->
    <div v-if="isEmpty" class="flex flex-col items-center gap-2 text-center">
      <div class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-subtle text-text-muted">
        <IconClipboardOutline class="h-4 w-4" />
      </div>
      <div class="text-xs font-semibold text-text-primary">
        {{ t('UI.クリップボードが空です') }}
      </div>
      <p class="text-[11px] leading-relaxed text-text-secondary">
        {{ t('UI.艦娘クリップボード案内') }}
      </p>
      <UiButton variant="secondary" size="xs" class="mt-0.5 gap-1" @click="handleOpenDrawer">
        <IconDockRight class="h-3.5 w-3.5" />
        <span>{{ t('UI.トレイで管理') }}</span>
      </UiButton>
    </div>

    <!-- 1+ items quick paste list -->
    <div v-else class="flex flex-col gap-1.5">
      <div class="flex items-center justify-between border-b border-border-subtle px-0.5 pb-1">
        <span class="text-[11px] font-semibold text-text-primary">
          {{ t('Fleet.艦娘クリップボード') }}
        </span>
        <span class="text-[10px] text-text-muted">
          ※ {{ t('Fleet.クリックで展開') }}
        </span>
      </div>

      <div class="flex max-h-[min(56vh,24rem)] flex-col gap-1.5 overflow-y-auto pr-0.5">
        <ShipClipboardItemCard
          v-for="entry in clipboardStore.entries"
          :key="entry.id"
          :entry="entry"
          compact
          @select="handleSelect(entry.ship)"
          @toggle-pin="clipboardStore.togglePin(entry.id)"
          @remove="clipboardStore.removeEntry(entry.id)"
        />
      </div>

      <div class="flex justify-end border-t border-border-subtle pt-1.5">
        <UiButton variant="ghost" size="xs" class="h-6 gap-1 text-[11px] text-accent" @click="handleOpenDrawer">
          <IconDockRight class="h-3.5 w-3.5" />
          <span>{{ t('UI.トレイで管理') }}</span>
        </UiButton>
      </div>
    </div>
  </UiPopover>
</template>
