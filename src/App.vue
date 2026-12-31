<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AppHeader from '@/components/layout/AppHeader.vue';
import AppSidebar from '@/components/layout/AppSidebar.vue';
import BackupPromptDialog from '@/components/layout/BackupPromptDialog.vue';
import DeckShareRetryBanner from '@/components/layout/DeckShareRetryBanner.vue';
import DisabledDbDialog from '@/components/layout/DisabledDbDialog.vue';
import FavoriteShipBackground from '@/components/layout/FavoriteShipBackground.vue';
import ReadOnlyModeBanner from '@/components/layout/ReadOnlyModeBanner.vue';
import ReleaseNoteDialog from '@/components/layout/ReleaseNoteDialog.vue';
import TabSyncNotice from '@/components/layout/TabSyncNotice.vue';
import ToastContainer from '@/components/layout/ToastContainer.vue';
import AreaOverwriteConfirmDialog from '@/components/manager/AreaOverwriteConfirmDialog.vue';
import ShipImportDiffDialog from '@/components/manager/ShipImportDiffDialog.vue';
import FleetSelectDialog from '@/components/saveData/FleetSelectDialog.vue';
import SaveDataRenameDialog from '@/components/saveData/SaveDataRenameDialog.vue';
import SaveDataTabBar from '@/components/saveData/SaveDataTabBar.vue';
import ShareDialog from '@/components/saveData/ShareDialog.vue';
import SiteSettingDrawer from '@/components/settings/SiteSettingDrawer.vue';
import { UiDrawer, UiTooltipProvider } from '@/components/ui';
import { useAppBootstrap } from '@/composables/useAppBootstrap';
import { useExternalImport } from '@/composables/useExternalImport';
import { useGlobalShortcuts } from '@/composables/useGlobalShortcuts';
import { useUiStore } from '@/stores/ui';

const { t } = useI18n();
const router = useRouter();
const ui = useUiStore();
useAppBootstrap();
useGlobalShortcuts();
const externalImport = useExternalImport(router);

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
    <div class="relative isolate flex min-h-screen flex-col bg-app text-text-primary">
      <FavoriteShipBackground />
      <AppHeader @toggle-sidebar="handleToggleSidebar" />

      <div class="relative z-[1] flex min-h-0 flex-1">
        <!-- Desktop Sidebar -->
        <div
          v-show="ui.sidebarOpen"
          class="relative z-10 hidden w-64 shrink-0 border-r border-border-subtle lg:block"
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
        <div class="relative z-[1] flex min-w-0 flex-1 flex-col">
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
      <ShareDialog />
      <FleetSelectDialog />
      <AreaOverwriteConfirmDialog
        v-model:open="ui.globalAreaOverwriteOpen"
        @overwrite="externalImport.confirmGlobalAreaOverwrite"
        @keep-area="externalImport.confirmGlobalAreaKeep"
      />
      <BackupPromptDialog />
      <ReleaseNoteDialog />
      <ShipImportDiffDialog />
      <TabSyncNotice />
      <DeckShareRetryBanner />
      <DisabledDbDialog />
      <ToastContainer />

      <!-- URL 共有データ読込オーバーレイ -->
      <div
        v-if="ui.urlImportLoading"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[1px]"
      >
        <div class="flex items-center gap-3 rounded-lg border border-border-strong bg-surface px-5 py-3 text-xs font-medium text-text-primary shadow-xl">
          <span class="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent"></span>
          <span>{{ t('UI.共有データを読み込み中') }}...</span>
        </div>
      </div>
    </div>
  </UiTooltipProvider>
</template>
