<script setup lang="ts">
import { TooltipProvider } from 'reka-ui';
import AppHeader from '@/components/layout/AppHeader.vue';
import AppSidebar from '@/components/layout/AppSidebar.vue';
import { UiDrawer } from '@/components/ui';
import { useUiStore } from '@/stores/ui';
import { useTheme } from '@/composables/useTheme';

const ui = useUiStore();
// Initialize theme CSS attributes on mount
useTheme();

function handleToggleSidebar(): void {
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    ui.mobileSidebarOpen = !ui.mobileSidebarOpen;
  } else {
    ui.sidebarOpen = !ui.sidebarOpen;
  }
}
</script>

<template>
  <TooltipProvider :delay-duration="220">
    <div class="flex min-h-screen flex-col bg-app text-text-primary">
      <AppHeader @toggle-sidebar="handleToggleSidebar" />

      <div class="flex min-h-0 flex-1">
        <!-- Desktop Sidebar -->
        <div
          v-show="ui.sidebarOpen"
          class="hidden w-60 shrink-0 border-r border-border-subtle lg:block"
        >
          <div class="sticky top-12 h-[calc(100vh-3rem)]">
            <AppSidebar />
          </div>
        </div>

        <!-- Mobile Sidebar Drawer -->
        <UiDrawer
          v-model:open="ui.mobileSidebarOpen"
          title="編成データ"
          side="left"
          class="w-72 p-0"
        >
          <div class="-m-3 h-[calc(100vh-4rem)]">
            <AppSidebar />
          </div>
        </UiDrawer>

        <!-- Main View -->
        <main class="min-w-0 flex-1 overflow-x-clip">
          <RouterView />
        </main>
      </div>
    </div>
  </TooltipProvider>
</template>
