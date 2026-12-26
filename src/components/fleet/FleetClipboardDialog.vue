<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconClipboardArrowDown from '~icons/mdi/clipboard-arrow-down';
import IconCodeJson from '~icons/mdi/code-json';
import IconTrashCanOutline from '~icons/mdi/trash-can-outline';
import Convert from '@/classes/convert';
import type Fleet from '@/classes/fleet/fleet';
import { assetUrl } from '@/lib/utils';
import { useAirCalcStore } from '@/stores/airCalc';
import { useMasterStore } from '@/stores/master';
import { UiButton, UiDialog, UiSeparator } from '@/components/ui';

interface Props {
  open: boolean;
  targetFleet: Fleet | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  restore: [fleet: Fleet];
}>();

const { t } = useI18n();
const airCalcStore = useAirCalcStore();
const masterStore = useMasterStore();

const canPush = ref(true);
const deckBuilderOpen = ref(false);
const deckBuilderText = ref('');
const deckBuilderError = ref(false);

watch(
  () => props.open,
  (open) => {
    if (open) {
      canPush.value = true;
      deckBuilderOpen.value = false;
      deckBuilderError.value = false;
    }
  },
);

function pushCurrent(): void {
  if (!props.targetFleet || !props.targetFleet.ships.some((v) => !v.isEmpty) || !canPush.value) return;
  canPush.value = false;
  airCalcStore.pushTempFleet(props.targetFleet);
}

function restoreOne(fleet: Fleet): void {
  emit('restore', fleet);
  emit('update:open', false);
}

function importDeckBuilder(): void {
  const converter = new Convert(masterStore.items, masterStore.ships, masterStore.enemies, masterStore.cellInfos);
  try {
    const manager = converter.loadDeckBuilder(deckBuilderText.value.trim());
    if (!manager) {
      deckBuilderError.value = true;
      return;
    }
    const fleets = manager.fleetInfo.fleets.filter((f) => f.ships.some((s) => !s.isEmpty));
    airCalcStore.pushTempFleets(fleets);
    deckBuilderOpen.value = false;
    deckBuilderError.value = false;
    deckBuilderText.value = '';
  } catch {
    deckBuilderError.value = true;
  }
}
</script>

<template>
  <UiDialog
    :open="props.open"
    :title="t('Fleet.艦隊クリップボード')"
    class="w-[min(95vw,56rem)]"
    @update:open="(val) => emit('update:open', val)"
  >
    <div class="flex flex-col gap-3">
      <div v-if="props.targetFleet && props.targetFleet.ships.some((v) => !v.isEmpty)" class="flex flex-col gap-2">
        <div class="rounded-md border border-border-subtle bg-elevated/60 p-2">
          <div class="mb-1 text-[10px] text-text-muted">{{ t('Fleet.現在の艦隊') }}</div>
          <div class="flex flex-wrap gap-1.5">
            <template v-for="(ship, i) in props.targetFleet.ships" :key="i">
              <div v-if="ship.data.id" class="flex flex-col gap-0.5">
                <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" alt="" class="h-[26px] w-[104px] rounded-xs object-contain" />
                <div class="flex items-center gap-0.5">
                  <template v-for="(item, j) in ship.items.concat(ship.exItem)" :key="j">
                    <img
                      v-if="item.data.iconTypeId > 0 && j <= 4"
                      :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                      alt=""
                      class="h-4 w-4 object-contain"
                    />
                  </template>
                </div>
              </div>
            </template>
          </div>
        </div>
        <div>
          <UiButton variant="primary" size="sm" :disabled="!canPush" @click="pushCurrent">
            <IconClipboardArrowDown class="h-4 w-4" />
            <span>{{ t('Fleet.クリップボードへ追加') }}</span>
          </UiButton>
        </div>
      </div>

      <UiSeparator />

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-baseline gap-2">
          <span class="text-xs font-semibold">{{ t('Fleet.クリップボード') }}</span>
          <span v-if="airCalcStore.tempFleetList.length" class="text-[10px] text-text-muted">※ {{ t('Fleet.クリックで展開') }}</span>
        </div>
        <div class="flex items-center gap-2">
          <UiButton variant="secondary" size="sm" @click="deckBuilderOpen = !deckBuilderOpen">
            <IconCodeJson class="h-3.5 w-3.5 text-status-success" />
            <span>{{ t('Fleet.デッキビルダー読込') }}</span>
          </UiButton>
          <UiButton
            variant="danger"
            size="sm"
            :disabled="!airCalcStore.tempFleetList.length"
            @click="canPush = true; airCalcStore.clearTempFleetList()"
          >
            <IconTrashCanOutline class="h-3.5 w-3.5" />
            <span>{{ t('Common.リセット') }}</span>
          </UiButton>
        </div>
      </div>

      <div v-if="deckBuilderOpen" class="flex flex-col gap-2 rounded-md border border-border-subtle bg-elevated/40 p-2.5">
        <p class="text-[11px] text-text-secondary">
          {{ t('Fleet.艦隊クリップボードにデッキビルダー形式の艦隊データを直接追加することができます。') }}
        </p>
        <textarea
          v-model="deckBuilderText"
          rows="3"
          placeholder="{'f1':{'s1':{'id':323,'lv':175... }"
          class="w-full rounded-md border bg-surface p-2 text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-ring-focus"
          :class="deckBuilderError ? 'border-status-danger' : 'border-border-subtle'"
          @input="deckBuilderError = false"
        ></textarea>
        <div class="flex justify-end">
          <UiButton variant="primary" size="sm" :disabled="!deckBuilderText.trim()" @click="importDeckBuilder">
            {{ t('Common.実行') }}
          </UiButton>
        </div>
      </div>

      <div class="flex max-h-[48vh] flex-col gap-2 overflow-y-auto">
        <div
          v-for="(temp, i) in airCalcStore.tempFleetList"
          :key="i"
          class="cursor-pointer rounded-md border border-border-subtle bg-elevated/60 p-2 transition-colors hover:border-accent hover:bg-accent-soft/30"
          @click="restoreOne(temp)"
        >
          <div class="mb-1 flex items-center justify-between">
            <span class="text-[10px] font-semibold text-text-muted tabular-nums">#{{ i + 1 }}</span>
            <UiButton variant="ghost" size="icon" class="h-6 w-6" @click.stop="airCalcStore.deleteTempFleet(i)">
              <IconTrashCanOutline class="h-3.5 w-3.5" />
            </UiButton>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <template v-for="(ship, j) in temp.ships" :key="j">
              <div v-if="ship.data.id" class="flex flex-col gap-0.5">
                <img :src="assetUrl(`img/ship/banner/${ship.data.id}.png`)" alt="" class="h-[26px] w-[104px] rounded-xs object-contain" />
                <div class="flex items-center gap-0.5">
                  <template v-for="(item, k) in ship.items.concat(ship.exItem)" :key="k">
                    <img
                      v-if="item.data.iconTypeId > 0 && k <= 4"
                      :src="assetUrl(`img/type/icon${item.data.iconTypeId}.png`)"
                      alt=""
                      class="h-4 w-4 object-contain"
                    />
                  </template>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </UiDialog>
</template>
