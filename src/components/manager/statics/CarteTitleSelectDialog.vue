<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import IconCheckboxBlankOutline from '~icons/mdi/checkbox-blank-outline';
import IconCheckboxMarked from '~icons/mdi/checkbox-marked';
import IconClose from '~icons/mdi/close';
import type { AdmiralTitleBadge } from '@/classes/fleet/fleetStaticsHelper';
import { UiButton, UiDialog } from '@/components/ui';
import { resolveStaticsIcon } from '@/lib/staticsIconMap';
import { resolveTitleIconHex } from '@/lib/staticsUiHelper';

export interface CarteTitleGroup {
  key: string;
  labelKey: string;
  titles: AdmiralTitleBadge[];
}

interface Props {
  open: boolean;
  selectedBadges: readonly AdmiralTitleBadge[];
  selectedIds: readonly string[];
  groups: readonly CarteTitleGroup[];
  getTitleText: (badge: AdmiralTitleBadge) => string;
  getTitleReason: (badge: AdmiralTitleBadge) => string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  toggle: [id: string];
}>();

const { t } = useI18n();

function isSelected(id: string): boolean {
  return props.selectedIds.includes(id);
}
</script>

<template>
  <UiDialog
    :open="props.open"
    hide-header
    :title="t('Database.カード表示称号変更')"
    body-class="flex max-h-[88vh] flex-col overflow-hidden p-0"
    class="w-[min(96vw,840px)] max-w-none overflow-hidden"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex max-h-[88vh] flex-col">
      <!-- Header -->
      <div class="flex shrink-0 items-center border-b border-border-subtle px-3 py-2">
        <div class="min-w-0">
          <div class="text-sm font-medium text-text-primary">{{ t('Database.カード表示称号変更') }}</div>
          <div class="text-[11px] text-text-secondary">
            {{ t('Database.カード表示称号案内') }}
            <span class="ml-1 tabular-nums">({{ props.selectedBadges.length }}/4)</span>
          </div>
        </div>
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

      <!-- Body -->
      <div class="max-h-[62vh] flex-1 overflow-y-auto p-3">
        <!-- Selected chips -->
        <div class="mb-3.5 border-b border-dashed border-border-subtle pb-3">
          <div class="mb-2 text-[11px] text-text-secondary tabular-nums">
            {{ t('Database.カード表示称号選択中') }} ({{ props.selectedBadges.length }}/4)
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="badge in props.selectedBadges"
              :key="`sel_${badge.id}`"
              type="button"
              class="inline-flex max-w-full cursor-pointer items-center rounded-full border border-blue-500/70 bg-blue-500/10 px-2 py-1 text-[12.5px] leading-tight text-text-primary transition-colors hover:bg-blue-500/20"
              @click="emit('toggle', badge.id)"
            >
              <component
                :is="resolveStaticsIcon(badge.icon)"
                class="mr-1 h-3.5 w-3.5 shrink-0"
                :style="{ color: resolveTitleIconHex(badge.color) }"
              />
              <span class="truncate">{{ props.getTitleText(badge) }}</span>
              <IconClose class="ml-1 h-3.5 w-3.5 shrink-0 opacity-75" />
            </button>
            <span v-if="!props.selectedBadges.length" class="text-[11px] text-text-secondary">
              {{ t('Database.カード表示称号未選択') }}
            </span>
          </div>
        </div>

        <!-- Groups -->
        <div
          v-for="(group, gIdx) in props.groups"
          :key="group.key"
          :class="gIdx > 0 ? 'mt-3.5' : ''"
        >
          <div class="mb-2 text-[11px] text-text-secondary">
            {{ t(`Database.${group.labelKey}`) }}
          </div>
          <div class="grid grid-cols-1 gap-2 min-[700px]:grid-cols-2">
            <button
              v-for="badge in group.titles"
              :key="`dlg_${badge.id}`"
              type="button"
              :disabled="!isSelected(badge.id) && props.selectedBadges.length >= 4"
              :class="[
                'flex w-full items-start rounded-lg border p-2.5 text-left transition-colors',
                isSelected(badge.id)
                  ? 'cursor-pointer border-blue-500/70 bg-blue-500/10'
                  : props.selectedBadges.length >= 4
                    ? 'cursor-not-allowed border-border-subtle opacity-50'
                    : 'cursor-pointer border-border-subtle hover:bg-subtle/60',
              ]"
              @click="emit('toggle', badge.id)"
            >
              <IconCheckboxMarked
                v-if="isSelected(badge.id)"
                class="mt-0.5 mr-2 h-4 w-4 shrink-0 text-blue-500"
              />
              <IconCheckboxBlankOutline
                v-else
                class="mt-0.5 mr-2 h-4 w-4 shrink-0 text-text-muted"
              />
              <component
                :is="resolveStaticsIcon(badge.icon)"
                class="mt-0.5 mr-2 h-4 w-4 shrink-0"
                :style="{ color: resolveTitleIconHex(badge.color) }"
              />
              <div class="min-w-0 flex-1">
                <div class="text-[13px] font-medium leading-snug text-text-primary">
                  {{ props.getTitleText(badge) }}
                </div>
                <div class="text-[11px] leading-snug text-text-secondary">
                  {{ props.getTitleReason(badge) }}
                </div>
              </div>
            </button>
          </div>
        </div>

        <div v-if="props.selectedBadges.length >= 4" class="mt-2 text-[11px] text-text-secondary">
          {{ t('Database.カード表示称号上限') }}
        </div>
      </div>

      <!-- Footer -->
      <div class="flex shrink-0 items-center justify-end border-t border-border-subtle px-3 py-2.5">
        <UiButton size="sm" @click="emit('update:open', false)">
          {{ t('Common.閉じる') }}
        </UiButton>
      </div>
    </div>
  </UiDialog>
</template>
