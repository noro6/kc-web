<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import IconAccount from '~icons/mdi/account';
import IconChevronDown from '~icons/mdi/chevron-down';
import IconChevronUp from '~icons/mdi/chevron-up';
import IconClockOutline from '~icons/mdi/clock-time-four-outline';
import IconOpenInNew from '~icons/mdi/open-in-new';
import type Ship from '@/classes/fleet/ship';
import ShipMaster from '@/classes/fleet/shipMaster';
import type { UploadedPreset } from '@/classes/interfaces/uploadedPreset';
import ShipTooltip from '@/components/fleet/ShipTooltip.vue';
import { extractPresetSummary } from '@/lib/presetListHelper';
import { assetUrl } from '@/lib/utils';
import { useSettingStore } from '@/stores/setting';
import { UiBadge, UiButton, UiTooltip } from '@/components/ui';

interface Props {
  preset: UploadedPreset;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  expand: [preset: UploadedPreset];
}>();

const { t, locale } = useI18n();
const settingStore = useSettingStore();

const memoExpanded = ref(false);

const summary = computed(() => extractPresetSummary(props.preset));
const setting = computed(() => settingStore.setting);
const needTrans = computed(() => locale.value !== 'ja' && !setting.value.nameIsNotTranslate);

const fleetSections = computed(() => {
  const sections: Array<{ key: string; label: string; ships: Ship[] }> = [
    {
      key: 'fleet1',
      label: summary.value.isUnion ? t('Fleet.主力艦隊') : '',
      ships: summary.value.fleet1Ships,
    },
  ];
  if (summary.value.fleet2Ships.length > 0) {
    sections.push({
      key: 'fleet2',
      label: t('Fleet.随伴艦隊'),
      ships: summary.value.fleet2Ships,
    });
  }
  return sections;
});

const speedBadgeClass = computed(() => {
  const speed = summary.value.fleetSpeed;
  if (speed === '低速') {
    return 'border-status-warning/40 bg-status-warning-soft/50 text-status-warning';
  }
  if (speed === '高速+' || speed === '最速') {
    return 'border-status-info/40 bg-status-info-soft/50 text-status-info';
  }
  return 'border-border-subtle bg-subtle text-text-secondary';
});

function getShipName(ship: Ship): string {
  if (!ship.data.name) return '';
  return needTrans.value
    ? ShipMaster.getSuffix(ship.data).map((v) => (v ? String(t(v)) : '')).join('')
    : ship.data.name;
}
</script>

<template>
  <article class="flex flex-col rounded-xl border border-border-subtle bg-surface shadow-xs transition-all duration-150 hover:border-border-strong hover:shadow-sm">
    <!-- Header -->
    <div class="flex items-start justify-between gap-2.5 border-b border-border-subtle/80 px-3.5 py-2.5">
      <div class="min-w-0 flex-1">
        <h2
          class="line-clamp-2 break-words text-sm font-semibold leading-snug text-text-primary"
          :title="preset.name"
        >
          {{ preset.name }}
        </h2>

        <div class="mt-1.5 flex flex-wrap items-center gap-1">
          <UiBadge v-if="summary.difficultyTextKey" variant="warning" size="xs">
            {{ t(summary.difficultyTextKey) }}
          </UiBadge>
          <UiBadge :variant="summary.isUnion ? 'accent' : 'neutral'" size="xs">
            {{ t(summary.fleetTypeKey) }}
          </UiBadge>
          <UiBadge variant="neutral" size="xs">
            {{ t('UI.x隻', { count: summary.shipCount }) }}
          </UiBadge>
          <UiBadge v-if="summary.airPower > 0" variant="neutral" size="xs">
            {{ t('Common.制空') }} {{ summary.airPower }}
          </UiBadge>
          <span
            v-if="summary.fleetSpeed"
            class="inline-flex shrink-0 items-center whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none"
            :class="speedBadgeClass"
          >
            {{ t(`Fleet.${summary.fleetSpeed}`) }}
          </span>
          <UiBadge v-if="summary.activeAirbases.length > 0" variant="info" size="xs">
            {{ t('Airbase.基地航空隊') }} ×{{ summary.activeAirbases.length }}
          </UiBadge>
        </div>
      </div>

      <UiButton
        variant="primary"
        size="xs"
        class="shrink-0 gap-1"
        @click="emit('expand', preset)"
      >
        <IconOpenInNew class="h-3.5 w-3.5" />
        <span>{{ t('UI.計算画面で開く') }}</span>
      </UiButton>
    </div>

    <!-- Body -->
    <div class="flex flex-1 flex-col gap-2.5 p-3.5">
      <!-- Fleet ship mini-cards -->
      <div
        v-for="section in fleetSections"
        :key="section.key"
        class="flex flex-col gap-1.5"
      >
        <div
          v-if="section.label"
          class="flex items-center gap-2 text-[10.5px] font-semibold text-text-muted"
        >
          <span>{{ section.label }}</span>
          <span class="h-px flex-1 bg-border-subtle/80"></span>
        </div>

        <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          <div
            v-for="(ship, idx) in section.ships"
            :key="`${section.key}_${preset.id}_${idx}`"
            class="min-w-0 rounded-md border border-border-subtle/80 bg-elevated/45 p-1.5 transition-colors hover:border-border-strong"
          >
            <UiTooltip
              :disabled="setting.disabledShipTooltip"
              :delay-duration="setting.popUpCount"
              side="top"
              align="start"
              disable-hoverable-content
              class="max-w-[calc(100vw-16px)] p-2.5"
            >
              <div class="flex flex-col gap-1">
                <div class="flex items-center justify-between gap-1">
                  <img
                    :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)"
                    :alt="getShipName(ship)"
                    class="h-[22px] w-[88px] shrink-0 rounded-xs object-cover"
                    loading="lazy"
                    draggable="false"
                  />
                  <span class="shrink-0 whitespace-nowrap text-[9.5px] font-semibold text-accent tabular-nums">
                    Lv {{ ship.level }}
                  </span>
                </div>
                <div
                  class="truncate text-[10.5px] font-medium leading-tight text-text-primary"
                  :title="getShipName(ship)"
                >
                  {{ getShipName(ship) }}
                </div>

                <div class="flex min-h-[14px] flex-wrap items-center gap-0.5">
                  <template v-for="(item, itemIdx) in ship.items" :key="itemIdx">
                    <img
                      v-if="item.data.iconTypeId > 0"
                      :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                      alt=""
                      class="h-3.5 w-3.5 shrink-0 object-contain"
                      draggable="false"
                    />
                  </template>
                  <template v-if="ship.exItem.data.iconTypeId > 0">
                    <span class="mx-0.5 h-2.5 w-px bg-border-strong/70"></span>
                    <img
                      :src="assetUrl(`img/type/icon${ship.exItem.data.iconTypeId}.png`)"
                      alt=""
                      class="h-3.5 w-3.5 shrink-0 object-contain"
                      draggable="false"
                    />
                  </template>
                </div>
              </div>

              <template #content>
                <ShipTooltip :ship="ship" />
              </template>
            </UiTooltip>
          </div>
        </div>
      </div>

      <!-- Airbase mini strip -->
      <div
        v-if="summary.activeAirbases.length > 0"
        class="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md border border-border-subtle/70 bg-subtle/35 px-2.5 py-1.5"
      >
        <div
          v-for="ab in summary.activeAirbases"
          :key="ab.index"
          class="inline-flex items-center gap-1.5"
        >
          <span class="text-[10px] font-semibold text-text-secondary tabular-nums">#{{ ab.index }}</span>
          <UiBadge :variant="ab.isDefense ? 'warning' : 'info'" size="xs">
            {{ t(ab.isDefense ? 'Airbase.防空' : 'Airbase.出撃') }}
          </UiBadge>
          <div class="flex items-center gap-0.5">
            <img
              v-for="(iconId, idx) in ab.itemIconIds"
              :key="`${ab.index}_${idx}`"
              :src="assetUrl(`img/type/icon${iconId}.png`)"
              alt=""
              class="h-3.5 w-3.5 shrink-0 object-contain"
              draggable="false"
            />
          </div>
        </div>
      </div>

      <!-- Memo -->
      <div
        v-if="preset.memo"
        class="rounded-lg border border-border-subtle/75 bg-elevated/55 px-3 py-2"
      >
        <p
          class="whitespace-pre-line break-words text-xs leading-relaxed text-text-secondary"
          :class="summary.hasLongMemo && !memoExpanded ? 'line-clamp-4' : ''"
        >
          {{ preset.memo }}
        </p>
        <div v-if="summary.hasLongMemo" class="mt-1 flex justify-end">
          <button
            type="button"
            class="inline-flex cursor-pointer items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent transition-colors hover:bg-accent-soft"
            @click="memoExpanded = !memoExpanded"
          >
            <span>{{ memoExpanded ? t('UI.折りたたむ') : t('UI.展開する') }}</span>
            <IconChevronUp v-if="memoExpanded" class="h-3.5 w-3.5" />
            <IconChevronDown v-else class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Footer metadata -->
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-border-subtle/70 bg-elevated/30 px-3.5 py-2 text-[11px] text-text-muted">
      <span v-if="preset.user" class="inline-flex min-w-0 items-center gap-1 text-text-secondary">
        <IconAccount class="h-3.5 w-3.5 shrink-0 text-text-muted" />
        <span class="truncate">{{ preset.user }}</span>
      </span>
      <span v-else></span>

      <span class="inline-flex shrink-0 items-center gap-1 tabular-nums">
        <IconClockOutline class="h-3.5 w-3.5" />
        <span>{{ preset.createdAt }}</span>
      </span>
    </div>
  </article>
</template>
