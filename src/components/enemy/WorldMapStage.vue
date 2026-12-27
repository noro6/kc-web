<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import IconMagnifyPlusOutline from '~icons/mdi/magnify-plus-outline';
import type {
  CommittedWorldMapNode,
  WorldMapNodeMeta,
} from '@/composables/worldPickerLogic';
import { assetUrl } from '@/lib/utils';

interface Props {
  area: number;
  hasBigMap: boolean;
  mapNodes: WorldMapNodeMeta[];
  committedNodes: CommittedWorldMapNode[];
  selectedNodePoint?: WorldMapNodeMeta;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'click-node': [index: number];
  'dblclick-node': [];
  'expand-map': [];
}>();

const { t } = useI18n();

const imgSrc = ref('');
const hoveredNode = ref<WorldMapNodeMeta | null>(null);

watch(
  () => props.area,
  (area) => {
    imgSrc.value = area > 0 ? assetUrl(`img/maps/${area}.webp`) : assetUrl('img/maps/dummy.webp');
    hoveredNode.value = null;
  },
  { immediate: true },
);

function handleImageError(): void {
  imgSrc.value = assetUrl('img/maps/dummy.webp');
}

function getBadgeFontSize(label: string): number {
  if (label.length > 2) return 7;
  if (label.length > 1) return 8.5;
  return 10.5;
}

const showHoverRing = computed(() => (
  hoveredNode.value !== null && hoveredNode.value.index !== props.selectedNodePoint?.index
));

const hoverLabelStyle = computed(() => {
  const node = hoveredNode.value;
  if (!node) return {};
  const leftPercent = (node.x / 467) * 100;
  const topPercent = (node.y / 268) * 100;

  let translateX = '-50%';
  if (node.x < 55) translateX = '0%';
  else if (node.x > 412) translateX = '-100%';

  const placeBelow = node.y < 48;
  const offsetY = placeBelow ? '14px' : '-14px';
  const translateY = placeBelow ? '0%' : '-100%';

  return {
    left: `${leftPercent}%`,
    top: `${topPercent}%`,
    transform: `translate(${translateX}, calc(${translateY} + ${offsetY}))`,
  };
});
</script>

<template>
  <div class="shrink-0 select-none">
    <div
      class="relative mx-auto aspect-[467/268] w-full overflow-hidden rounded-lg border border-border-strong/75 bg-slate-950/85 shadow-sm ring-1 ring-inset ring-white/10"
    >
      <img
        :src="imgSrc"
        alt="map"
        class="absolute inset-0 block h-full w-full object-contain"
        @error="handleImageError"
      />
      <div
        class="pointer-events-none absolute inset-0 shadow-[inset_0_0_22px_rgba(0,0,0,0.45)]"
      ></div>

      <svg
        class="absolute inset-0 block h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 467 268"
      >
        <defs>
          <filter id="kc-map-target-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="0" stdDeviation="2.2" flood-color="rgb(255, 165, 50)" flood-opacity="0.85" />
          </filter>
        </defs>

        <!-- Selected target ring -->
        <g v-if="props.selectedNodePoint" class="pointer-events-none">
          <circle
            :cx="props.selectedNodePoint.x"
            :cy="props.selectedNodePoint.y"
            r="13.5"
            fill="none"
            stroke="rgba(255, 175, 65, 0.5)"
            stroke-width="1.2"
            stroke-dasharray="3 2"
          />
          <circle
            :cx="props.selectedNodePoint.x"
            :cy="props.selectedNodePoint.y"
            r="9.5"
            fill="rgba(255, 160, 60, 0.18)"
            stroke="rgb(255, 175, 65)"
            stroke-width="1.8"
            filter="url(#kc-map-target-glow)"
          />
        </g>

        <!-- Hover ring -->
        <circle
          v-if="showHoverRing && hoveredNode"
          class="pointer-events-none"
          :cx="hoveredNode.x"
          :cy="hoveredNode.y"
          r="11"
          fill="rgba(255, 200, 100, 0.16)"
          stroke="rgba(255, 210, 120, 0.85)"
          stroke-width="1.2"
        />

        <!-- Committed node badges -->
        <g class="pointer-events-none">
          <template v-for="node in props.committedNodes" :key="`done-${node.index}`">
            <circle
              :cx="node.x"
              :cy="node.y"
              r="8.5"
              fill="rgba(15, 23, 42, 0.88)"
              stroke="rgba(255, 255, 255, 0.9)"
              stroke-width="1.3"
            />
            <text
              class="font-semibold tabular-nums"
              :x="node.x"
              :y="node.y"
              :font-size="getBadgeFontSize(node.label)"
              fill="#fff"
              text-anchor="middle"
              dominant-baseline="central"
            >{{ node.label }}</text>
          </template>
        </g>

        <!-- Interactive hit areas -->
        <circle
          v-for="node in props.mapNodes"
          :key="node.index"
          class="kc-map-node cursor-pointer"
          :cx="node.x"
          :cy="node.y"
          r="15"
          tabindex="0"
          :aria-label="node.nodeName"
          @click="emit('click-node', node.index)"
          @dblclick="emit('dblclick-node')"
          @keypress.enter="emit('click-node', node.index)"
          @mouseenter="hoveredNode = node"
          @mouseleave="hoveredNode = null"
          @focus="hoveredNode = node"
          @blur="hoveredNode = null"
        />
      </svg>

      <!-- Hover mini label -->
      <div
        v-if="hoveredNode"
        class="pointer-events-none absolute z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/15 bg-slate-950/85 px-2 py-0.5 text-[11px] text-white shadow-lg backdrop-blur-sm tabular-nums"
        :style="hoverLabelStyle"
      >
        <img
          :src="assetUrl(hoveredNode.iconPath)"
          alt=""
          class="h-3.5 w-auto max-w-[20px] shrink-0 object-contain"
        />
        <span class="font-semibold">{{ hoveredNode.nodeName }}</span>
        <span v-if="hoveredNode.radius[0]" class="text-[10px] text-white/75">
          {{ t('Common.半径') }} {{ hoveredNode.radius.join('→') }}
        </span>
      </div>

      <!-- Expand map button -->
      <button
        v-if="props.hasBigMap"
        type="button"
        class="absolute bottom-2 left-2 z-10 flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/65 px-2.5 text-[11px] font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-950/85"
        :aria-label="t('UI.拡大マップ')"
        @click.stop="emit('expand-map')"
      >
        <IconMagnifyPlusOutline class="h-4 w-4 shrink-0" />
        <span class="hidden sm:inline">{{ t('UI.拡大マップ') }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.kc-map-node {
  fill: transparent;
}
.kc-map-node:focus {
  outline: none;
}
</style>
