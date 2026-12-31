<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconArrowTopRight from '~icons/mdi/arrow-top-right';
import IconCogOutline from '~icons/mdi/cog-outline';
import IconFolderCogOutline from '~icons/mdi/folder-cog-outline';
import IconHumanGreetingVariant from '~icons/mdi/human-greeting-variant';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const router = useRouter();
const ui = useUiStore();
</script>

<template>
  <section class="grid grid-cols-1 gap-3 md:grid-cols-3">
    <!-- Site Settings (indigo accent) -->
    <button
      type="button"
      class="secondary-card tile-indigo group flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app"
      @click="ui.settingsDrawerOpen = true"
    >
      <span class="secondary-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border">
        <IconCogOutline class="h-4.5 w-4.5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary">
          {{ t('Common.サイト設定') }}
        </h2>
        <p class="mt-0.5 truncate text-[11.5px] text-text-secondary">
          {{ t('UI.設定画面の説明') }}
        </p>
      </div>
      <IconArrowTopRight class="secondary-arrow h-4 w-4 shrink-0 text-text-muted transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </button>

    <!-- Saved Deck Organizer (/savedata, teal accent) -->
    <button
      type="button"
      class="secondary-card tile-teal group flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app"
      @click="router.push('/savedata')"
    >
      <span class="secondary-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border">
        <IconFolderCogOutline class="h-4.5 w-4.5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary">
          {{ t('UI.保存済み編成一覧') }}
        </h2>
        <p class="mt-0.5 truncate text-[11.5px] text-text-secondary">
          {{ t('UI.保存済み編成一覧の説明') }}
        </p>
      </div>
      <IconArrowTopRight class="secondary-arrow h-4 w-4 shrink-0 text-text-muted transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </button>

    <!-- Everyone's Fleets (/list, amber accent) -->
    <button
      type="button"
      class="secondary-card tile-amber group flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app"
      @click="router.push('/list')"
    >
      <span class="secondary-icon inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border">
        <IconHumanGreetingVariant class="h-4.5 w-4.5" />
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary">
          {{ t('Home.みんなの編成') }}
        </h2>
        <p class="mt-0.5 truncate text-[11.5px] text-text-secondary">
          {{ t('Home.他の人がアップロードした編成データを閲覧できます。') }}
        </p>
      </div>
      <IconArrowTopRight class="secondary-arrow h-4 w-4 shrink-0 text-text-muted transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </button>
  </section>
</template>

<style scoped>
.tile-indigo {
  --tile-color: oklch(0.52 0.12 268);
}
html[data-theme-mode='dark'] .tile-indigo {
  --tile-color: oklch(0.72 0.12 268);
}

.tile-teal {
  --tile-color: oklch(0.54 0.13 186);
}
html[data-theme-mode='dark'] .tile-teal {
  --tile-color: oklch(0.73 0.13 186);
}

.tile-amber {
  --tile-color: oklch(0.6 0.15 68);
}
html[data-theme-mode='dark'] .tile-amber {
  --tile-color: oklch(0.77 0.15 72);
}

.secondary-card {
  background-image: linear-gradient(
    120deg,
    color-mix(in oklch, var(--tile-color) 9%, transparent),
    transparent 55%
  );
}

button.secondary-card:not(:disabled):hover {
  border-color: color-mix(in oklch, var(--tile-color) 50%, var(--border-subtle));
  background-image: linear-gradient(
    120deg,
    color-mix(in oklch, var(--tile-color) 15%, transparent),
    transparent 58%
  );
}

button.secondary-card:not(:disabled):hover .secondary-arrow {
  color: var(--tile-color);
}

.secondary-icon {
  background-color: color-mix(in oklch, var(--tile-color) 15%, transparent);
  border-color: color-mix(in oklch, var(--tile-color) 30%, transparent);
  color: var(--tile-color);
}
</style>
