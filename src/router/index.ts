import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import AirCalcPocView from '@/views/AirCalcPocView.vue';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Home',
    component: AirCalcPocView,
  },
  {
    path: '/aircalc',
    name: 'AirCalculator',
    component: AirCalcPocView,
  },
  {
    path: '/manager',
    name: 'FleetManager',
    component: () => import('@/views/PlaceholderView.vue'),
  },
  {
    path: '/list',
    name: 'SaveDataList',
    component: () => import('@/views/PlaceholderView.vue'),
  },
  {
    path: '/extra',
    name: 'ExtraPage',
    component: () => import('@/views/ThemeUiKitView.vue'),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
