<script setup lang="ts">
import IconOpenInNew from '~icons/mdi/open-in-new';
import type { ReleaseNote } from '@/classes/releaseNote';

interface Props {
  releases: ReleaseNote[];
}

const props = defineProps<Props>();

function formatDate(time: number): string {
  const date = new Date(time);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}/${month}/${day}`;
}
</script>

<template>
  <div class="flex flex-col divide-y divide-border-subtle">
    <article v-for="release in props.releases" :key="release.tag" class="py-2.5 first:pt-0 last:pb-0">
      <div class="flex items-center gap-2">
        <h3 class="text-sm font-semibold text-text-primary">{{ release.name }}</h3>
        <span class="text-[11px] text-text-muted tabular-nums">{{ formatDate(release.publishedAt) }}</span>
        <a
          :href="release.url"
          target="_blank"
          rel="noopener noreferrer"
          class="ml-auto inline-flex h-6 w-6 items-center justify-center rounded text-text-muted transition-colors hover:bg-subtle hover:text-text-primary"
          aria-label="GitHub Release"
        >
          <IconOpenInNew class="h-3.5 w-3.5" />
        </a>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div class="release-body mt-1.5 text-xs leading-relaxed text-text-secondary" v-html="release.html"></div>
    </article>
  </div>
</template>

<style scoped>
.release-body :deep(h1),
.release-body :deep(h2),
.release-body :deep(h3),
.release-body :deep(h4) {
  margin: 10px 0 4px;
  padding-left: 8px;
  font-size: 0.8125rem;
  font-weight: 600;
  border-left: 4px solid var(--border-strong);
  line-height: 1.4;
  color: var(--text-primary);
}
.release-body :deep(.release-heading-new) {
  border-left-color: #e53935;
}
.release-body :deep(.release-heading-update) {
  border-left-color: #4caf50;
}
.release-body :deep(.release-heading-fix) {
  border-left-color: #ff9800;
}
.release-body :deep(ul) {
  list-style: disc;
  padding-left: 20px;
}
.release-body :deep(li) {
  margin: 2px 0;
}
.release-body :deep(p) {
  margin: 4px 0;
}
.release-body :deep(a) {
  color: var(--accent);
  text-decoration: underline;
}
.release-body :deep(img) {
  max-width: 100%;
  border-radius: 0.25rem;
}
</style>
