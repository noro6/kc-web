import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import HomeView from '@/views/HomeView.vue';
import AirCalculatorView from '@/views/AirCalculatorView.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: HomeView,
  },
  {
    path: '/aircalc',
    name: 'AirCalculator',
    component: AirCalculatorView,
  },
  {
    path: '/manager',
    name: 'FleetManager',
    component: () => import('@/views/FleetManagerView.vue'),
  },
  {
    path: '/list',
    name: 'SaveDataList',
    component: () => import('@/views/SaveDataListView.vue'),
  },
  {
    path: '/savedata',
    name: 'SavedDeckList',
    component: () => import('@/views/SavedDeckListView.vue'),
  },
  {
    path: '/d/:code',
    name: 'DeckShareRedirect',
    component: HomeView,
  },
  {
    path: '/f/:code',
    name: 'StockShareRedirect',
    component: HomeView,
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/SettingsView.vue'),
  },
  {
    path: '/extra',
    name: 'ExtraPage',
    component: () => import('@/views/ExtraCalculatorView.vue'),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
