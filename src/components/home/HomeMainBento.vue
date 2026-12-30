<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import IconArrowRight from '~icons/mdi/arrow-right';
import IconCalculator from '~icons/mdi/calculator';
import IconDatabaseCog from '~icons/mdi/database-cog';
import { UiTooltip } from '@/components/ui';

const emit = defineEmits<{
  'open-simulator': [];
}>();

const { t } = useI18n();
const router = useRouter();
</script>

<template>
  <section class="grid grid-cols-1 gap-3 md:grid-cols-12">
    <!-- Primary: Air Calculator (7 cols, fixed green accent) -->
    <UiTooltip side="bottom" class="max-w-sm">
      <div class="h-full md:col-span-7">
        <button
          type="button"
          class="bento-card tile-green group relative flex h-full w-full cursor-pointer items-start gap-3.5 overflow-hidden rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 text-left transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app sm:px-5 sm:py-4"
          @click="emit('open-simulator')"
        >
          <div class="bento-dots pointer-events-none absolute inset-0" aria-hidden="true"></div>

          <span class="tile-icon-soft relative mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
            <IconCalculator class="h-5 w-5" />
          </span>

          <div class="relative min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary sm:text-[15px]">
                {{ t('Home.制空権シミュレータ') }}
              </h2>
              <IconArrowRight class="tile-text h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
            </div>
            <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-text-secondary">
              {{ t('Home.基地航空隊や艦隊、敵艦隊を編成することで、道中を含めた全ての戦闘の制空状態や艦載機の損耗、全滅率などのシミュレーションが可能です。') }}
            </p>
          </div>
        </button>
      </div>
      <template #content>
        <div class="flex flex-col gap-1 leading-relaxed">
          <p>{{ t('Home.本サイトの主要機能です。') }}</p>
          <p>{{ t('Home.基地航空隊や艦隊、敵艦隊を編成することで、道中を含めた全ての戦闘の制空状態や艦載機の損耗、全滅率などのシミュレーションが可能です。') }}</p>
        </div>
      </template>
    </UiTooltip>

    <!-- Secondary primary: Ship / Equip Manager (5 cols, fixed blue accent) -->
    <UiTooltip side="bottom" class="max-w-sm">
      <div class="h-full md:col-span-5">
        <button
          type="button"
          class="bento-card tile-blue group relative flex h-full w-full cursor-pointer items-start gap-3.5 overflow-hidden rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 text-left transition-all duration-150 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app sm:px-5 sm:py-4"
          @click="router.push('/manager')"
        >
          <span class="tile-icon-soft relative mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border">
            <IconDatabaseCog class="h-5 w-5" />
          </span>

          <div class="relative min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <h2 class="truncate text-sm font-semibold tracking-tight text-text-primary sm:text-[15px]">
                {{ t('Home.艦娘 / 装備管理') }}
              </h2>
              <IconArrowRight class="tile-text h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1" />
            </div>
            <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-text-secondary">
              {{ t('Home.自分のゲーム内の艦娘、装備情報を登録すると、シミュレータ内で選択できる艦娘や装備に反映され、あの装備持ってた…？と悩む心配がなくなります。') }}
            </p>
          </div>
        </button>
      </div>
      <template #content>
        <div class="flex flex-col gap-1 leading-relaxed">
          <p>{{ t('Home.サブの機能です。') }}</p>
          <p>{{ t('Home.自分のゲーム内の艦娘、装備情報を登録すると、シミュレータ内で選択できる艦娘や装備に反映され、あの装備持ってた…？と悩む心配がなくなります。') }}</p>
        </div>
      </template>
    </UiTooltip>
  </section>
</template>

<style scoped>
.tile-green {
  --tile-color: oklch(0.54 0.16 150);
}
html[data-theme-mode='dark'] .tile-green {
  --tile-color: oklch(0.72 0.16 150);
}

.tile-blue {
  --tile-color: oklch(0.53 0.17 252);
}
html[data-theme-mode='dark'] .tile-blue {
  --tile-color: oklch(0.71 0.15 248);
}

.bento-card {
  background-image: radial-gradient(
    ellipse 68% 82% at 100% 0%,
    color-mix(in oklch, var(--tile-color) 14%, transparent),
    transparent 72%
  );
}

button.bento-card:not(:disabled):hover {
  border-color: color-mix(in oklch, var(--tile-color) 55%, var(--border-subtle));
  background-image: radial-gradient(
    ellipse 74% 88% at 100% 0%,
    color-mix(in oklch, var(--tile-color) 20%, transparent),
    transparent 74%
  );
}

.tile-icon-soft {
  background-color: color-mix(in oklch, var(--tile-color) 16%, transparent);
  border-color: color-mix(in oklch, var(--tile-color) 32%, transparent);
  color: var(--tile-color);
}

.tile-text {
  color: var(--tile-color);
}

.bento-dots {
  background-image: radial-gradient(
    color-mix(in oklch, var(--tile-color) 28%, transparent) 1px,
    transparent 1px
  );
  background-size: 20px 20px;
  mask-image: radial-gradient(ellipse 75% 85% at 92% 8%, black 15%, transparent 78%);
  opacity: 0.35;
}
</style>
