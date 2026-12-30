<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import AppHeader from '@/components/layout/AppHeader.vue';
import AppSidebar from '@/components/layout/AppSidebar.vue';
import BackupPromptDialog from '@/components/layout/BackupPromptDialog.vue';
import DisabledDbDialog from '@/components/layout/DisabledDbDialog.vue';
import ReadOnlyModeBanner from '@/components/layout/ReadOnlyModeBanner.vue';
import ReleaseNoteDialog from '@/components/layout/ReleaseNoteDialog.vue';
import TabSyncNotice from '@/components/layout/TabSyncNotice.vue';
import ToastContainer from '@/components/layout/ToastContainer.vue';
import ShipImportDiffDialog from '@/components/manager/ShipImportDiffDialog.vue';
import SaveDataRenameDialog from '@/components/saveData/SaveDataRenameDialog.vue';
import SaveDataTabBar from '@/components/saveData/SaveDataTabBar.vue';
import SiteSettingDrawer from '@/components/settings/SiteSettingDrawer.vue';
import { UiDrawer, UiTooltipProvider } from '@/components/ui';
import { useAppBootstrap } from '@/composables/useAppBootstrap';
import { useGlobalShortcuts } from '@/composables/useGlobalShortcuts';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const ui = useUiStore();
useAppBootstrap();
useGlobalShortcuts();

function handleToggleSidebar(): void {
  if (typeof window !== 'undefined' && window.innerWidth < 1024) {
    ui.mobileSidebarOpen = !ui.mobileSidebarOpen;
  } else {
    ui.toggleSidebar();
  }
}
</script>

<template>
  <UiTooltipProvider :delay-duration="220">
    <div class="flex min-h-screen flex-col bg-app text-text-primary">
      <AppHeader @toggle-sidebar="handleToggleSidebar" />

      <div class="flex min-h-0 flex-1">
        <!-- Desktop Sidebar -->
        <div
          v-show="ui.sidebarOpen"
          class="hidden w-64 shrink-0 border-r border-border-subtle lg:block"
        >
          <div class="sticky top-12 h-[calc(100vh-3rem)]">
            <AppSidebar />
          </div>
        </div>

        <!-- Mobile Sidebar Drawer -->
        <UiDrawer
          v-model:open="ui.mobileSidebarOpen"
          :title="t('Setting.編成データ')"
          side="left"
          class="w-72 p-0"
        >
          <div class="-m-3 h-[calc(100vh-4rem)]">
            <AppSidebar />
          </div>
        </UiDrawer>

        <!-- Main View Area -->
        <div class="flex min-w-0 flex-1 flex-col">
          <SaveDataTabBar />
          <main class="min-w-0 flex-1 overflow-x-clip">
            <ReadOnlyModeBanner />
            <RouterView />
          </main>
        </div>
      </div>

      <!-- Global overlays -->
      <SiteSettingDrawer />
      <SaveDataRenameDialog />
      <BackupPromptDialog />
      <ReleaseNoteDialog />
      <ShipImportDiffDialog />
      <TabSyncNotice />
      <DisabledDbDialog />
      <ToastContainer />
    </div>
  </UiTooltipProvider>
</template>
