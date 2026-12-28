<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAlertOutline from '~icons/mdi/alert-outline';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronRight from '~icons/mdi/chevron-right';
import IconPlayOutline from '~icons/mdi/play-outline';
import IconShieldAirplane from '~icons/mdi/shield-airplane';
import IconStar from '~icons/mdi/star';
import type { AACIPresetItem, BuiltAACIPresets } from '@/composables/itemPresetLogic';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton } from '@/components/ui';

interface Props {
  data: BuiltAACIPresets;
  isMobile?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isMobile: false,
});

const emit = defineEmits<{
  expand: [item: AACIPresetItem, forceStock: boolean];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const showGeneric = ref(false);
const needTrans = computed(() => locale.value !== 'ja' && !settingStore.setting.nameIsNotTranslate);

watch(
  () => props.data.unique.length,
  (len) => {
    if (len === 0) showGeneric.value = true;
  },
  { immediate: true },
);

function itemLabel(name: string): string {
  return needTrans.value && name ? String(t(name)) : name;
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto" :class="props.isMobile ? 'pb-1' : 'bg-app/75 p-3'">
    <!-- Empty state -->
    <div
      v-if="props.data.unique.length === 0 && props.data.generic.length === 0"
      class="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"
    >
      <div class="inline-flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-text-muted">
        <IconShieldAirplane class="h-5 w-5" />
      </div>
      <p class="text-xs text-text-muted">{{ t('UI.発動可能な対空カットインはありません') }}</p>
    </div>

    <template v-else>
      <!-- Unique AACI section -->
      <section v-if="props.data.unique.length > 0" class="flex flex-col gap-1.5">
        <div class="flex items-center gap-1.5 text-[10.5px] font-semibold text-status-success">
          <span>{{ t('ItemList.固有プリセット') }}</span>
          <span class="tabular-nums">({{ props.data.unique.length }})</span>
        </div>

        <article
          v-for="item in props.data.unique"
          :key="item.key"
          class="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-surface p-2 shadow-2xs"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-1.5">
              <UiBadge variant="success" size="xs" class="shrink-0 tabular-nums">
                {{ item.name }}
              </UiBadge>
              <span class="truncate text-[10.5px] text-text-secondary tabular-nums">
                {{ t('UI.固定') }} +{{ item.fixedShootdown }} · ×{{ item.rateBonus.toFixed(2) }} · {{ item.triggerRate }}%
              </span>
            </div>
            <IconAlertOutline v-if="item.isLack" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
          </div>

          <div class="flex flex-col gap-0.5 rounded border border-border-subtle/75 bg-surface/75 px-1.5 py-1">
            <div
              v-for="(slot, idx) in item.slots"
              :key="idx"
              class="flex h-4.5 items-center gap-1 text-[11px] leading-tight"
            >
              <img
                v-if="slot.data.iconTypeId"
                :src="assetUrl(`img/type/icon${slot.data.iconTypeId}.png`)"
                alt=""
                draggable="false"
                class="h-3.5 w-3.5 shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate" :class="slot.isLack ? 'text-status-warning' : 'text-text-primary'">
                {{ itemLabel(slot.data.name) }}
              </span>
              <span v-if="slot.remodel > 0" class="inline-flex shrink-0 items-center text-[10px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ slot.remodel }}
              </span>
              <IconAlertOutline v-if="slot.isLack" class="h-3 w-3 shrink-0 text-status-warning" />
            </div>

            <div
              v-if="item.exSlot"
              class="mt-0.5 flex h-4.5 items-center gap-1 border-t border-border-subtle/60 pt-0.5 text-[11px] leading-tight"
            >
              <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-accent-soft text-[9px] font-bold text-accent">
                {{ t('UI.増') }}
              </span>
              <img
                v-if="item.exSlot.data.iconTypeId"
                :src="assetUrl(`img/type/icon${item.exSlot.data.iconTypeId}.png`)"
                alt=""
                draggable="false"
                class="h-3.5 w-3.5 shrink-0 object-contain"
              />
              <span class="min-w-0 flex-1 truncate" :class="item.exSlot.isLack ? 'text-status-warning' : 'text-text-primary'">
                {{ itemLabel(item.exSlot.data.name) }}
              </span>
              <span v-if="item.exSlot.remodel > 0" class="inline-flex shrink-0 items-center text-[10px] text-remodel tabular-nums">
                <IconStar class="h-2.5 w-2.5" />{{ item.exSlot.remodel }}
              </span>
              <IconAlertOutline v-if="item.exSlot.isLack" class="h-3 w-3 shrink-0 text-status-warning" />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-1">
            <UiButton variant="primary" size="xs" class="h-6.5 gap-1 px-2 text-[11px]" @click="emit('expand', item, false)">
              <IconPlayOutline class="h-3.5 w-3.5" />
              <span>{{ t('Common.展開') }}</span>
            </UiButton>
            <UiButton
              v-if="item.isLack"
              variant="secondary"
              size="xs"
              class="h-6.5 px-2 text-[10.5px] text-status-warning hover:text-status-warning"
              @click="emit('expand', item, true)"
            >
              {{ t('ItemList.在庫がなくても展開') }}
            </UiButton>
          </div>
        </article>
      </section>

      <!-- Generic AACI collapsible section -->
      <section v-if="props.data.generic.length > 0" class="flex flex-col gap-1.5">
        <button
          type="button"
          class="flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-left text-[10.5px] font-semibold text-text-secondary transition-colors hover:bg-subtle hover:text-text-primary"
          @click="showGeneric = !showGeneric"
        >
          <IconChevronDown v-if="showGeneric" class="h-3.5 w-3.5" />
          <IconChevronRight v-else class="h-3.5 w-3.5" />
          <span>{{ t('UI.汎用対空カットイン') }}</span>
          <span class="tabular-nums">({{ props.data.generic.length }})</span>
        </button>

        <template v-if="showGeneric">
          <article
            v-for="item in props.data.generic"
            :key="item.key"
            class="flex flex-col gap-1.5 rounded-md border border-border-subtle bg-surface p-2 shadow-2xs"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-1.5">
                <UiBadge variant="neutral" size="xs" class="shrink-0 tabular-nums">
                  {{ item.name }}
                </UiBadge>
                <span class="truncate text-[10.5px] text-text-secondary tabular-nums">
                  {{ t('UI.固定') }} +{{ item.fixedShootdown }} · ×{{ item.rateBonus.toFixed(2) }} · {{ item.triggerRate }}%
                </span>
              </div>
              <IconAlertOutline v-if="item.isLack" class="h-3.5 w-3.5 shrink-0 text-status-warning" />
            </div>

            <div class="flex flex-col gap-0.5 rounded border border-border-subtle/75 bg-surface/75 px-1.5 py-1">
              <div
                v-for="(slot, idx) in item.slots"
                :key="idx"
                class="flex h-4.5 items-center gap-1 text-[11px] leading-tight"
              >
                <img
                  v-if="slot.data.iconTypeId"
                  :src="assetUrl(`img/type/icon${slot.data.iconTypeId}.png`)"
                  alt=""
                  draggable="false"
                  class="h-3.5 w-3.5 shrink-0 object-contain"
                />
                <span class="min-w-0 flex-1 truncate" :class="slot.isLack ? 'text-status-warning' : 'text-text-primary'">
                  {{ itemLabel(slot.data.name) }}
                </span>
                <span v-if="slot.remodel > 0" class="inline-flex shrink-0 items-center text-[10px] text-remodel tabular-nums">
                  <IconStar class="h-2.5 w-2.5" />{{ slot.remodel }}
                </span>
                <IconAlertOutline v-if="slot.isLack" class="h-3 w-3 shrink-0 text-status-warning" />
              </div>

              <div
                v-if="item.exSlot"
                class="mt-0.5 flex h-4.5 items-center gap-1 border-t border-border-subtle/60 pt-0.5 text-[11px] leading-tight"
              >
                <span class="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-accent-soft text-[9px] font-bold text-accent">
                  {{ t('UI.増') }}
                </span>
                <img
                  v-if="item.exSlot.data.iconTypeId"
                  :src="assetUrl(`img/type/icon${item.exSlot.data.iconTypeId}.png`)"
                  alt=""
                  draggable="false"
                  class="h-3.5 w-3.5 shrink-0 object-contain"
                />
                <span class="min-w-0 flex-1 truncate" :class="item.exSlot.isLack ? 'text-status-warning' : 'text-text-primary'">
                  {{ itemLabel(item.exSlot.data.name) }}
                </span>
                <span v-if="item.exSlot.remodel > 0" class="inline-flex shrink-0 items-center text-[10px] text-remodel tabular-nums">
                  <IconStar class="h-2.5 w-2.5" />{{ item.exSlot.remodel }}
                </span>
                <IconAlertOutline v-if="item.exSlot.isLack" class="h-3 w-3 shrink-0 text-status-warning" />
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-1">
              <UiButton variant="secondary" size="xs" class="h-6.5 gap-1 px-2 text-[11px]" @click="emit('expand', item, false)">
                <IconPlayOutline class="h-3.5 w-3.5" />
                <span>{{ t('Common.展開') }}</span>
              </UiButton>
              <UiButton
                v-if="item.isLack"
                variant="ghost"
                size="xs"
                class="h-6.5 px-2 text-[10.5px] text-status-warning hover:text-status-warning"
                @click="emit('expand', item, true)"
              >
                {{ t('ItemList.在庫がなくても展開') }}
              </UiButton>
            </div>
          </article>
        </template>
      </section>
    </template>
  </div>
</template>
