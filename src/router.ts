import {
  createRouter,
  createWebHistory,
  createWebHashHistory,
  createMemoryHistory,
  type RouteLocationNormalized,
} from 'vue-router'
import { extension, offline } from './client'
import Landing from './Landing.vue'
import NotFound from './NotFound.vue'

import { ownsDraw } from './drawLinks'
import { t } from './ui'
declare module 'vue-router' {
  interface RouteMeta {
    section?: 'draws'
    title?: () => string
    intro?: () => string
  }
}

const Create = () => import('./Create.vue')
const Draws = () => import('./Draws.vue')
const Detail = () => import('./Detail.vue')

function detailProps(route: RouteLocationNormalized) {
  return {
    id: route.params.id,
    manage: route.name === 'manage',
    anchor: route.hash ? route.hash.slice(1) : undefined,
  }
}

// File downloads have no server. Extension URLs must still point at index.html.
const history = offline
  ? createMemoryHistory()
  : extension
    ? createWebHashHistory()
    : createWebHistory()
export const router = createRouter({
  history,
  routes: offline
    ? [
        {
          path: '/',
          name: 'offline',
          component: () => import('./Verify.vue'),
          meta: {
            title: () => t('离线验证器', 'Offline verifier'),
            intro: () =>
              t(
                '选择活动详情页导出的开奖证明，在本机复算中奖结果。',
                'Choose a proof exported from the draw details to check the result on this device.',
              ),
          },
        },
      ]
    : [
        { path: '/', name: 'home', component: Landing },
        {
          path: '/guide',
          name: 'guide',
          component: () => import('./Guide.vue'),
          meta: { title: () => t('公平抽奖指南', 'Fair draw guide') },
        },
        {
          path: '/create',
          name: 'create',
          component: Create,
          meta: {
            title: () => t('发起抽奖', 'Create a draw'),
            intro: () =>
              t(
                '无需提前预约。奖品名称可选填，确认创建时即可截止。',
                'No advance booking needed. Prize names are optional. Close entries on creation or set a time.',
              ),
          },
        },
        {
          path: '/draws',
          name: 'draws',
          component: Draws,
          meta: {
            title: () => t('活动大厅', 'Draws'),
            intro: () =>
              t(
                '浏览公开活动，查询参与资格与开奖结果。',
                'Browse public draws, check eligibility and see results.',
              ),
          },
        },
        {
          path: '/draw/:id([a-f0-9]{64})',
          name: 'draw',
          meta: {
            section: 'draws',
            title: () => t('活动详情', 'Draw details'),
          },
          component: Detail,
          props: detailProps,
        },
        {
          path: '/manage/:id([a-f0-9]{64})',
          name: 'manage',
          meta: { section: 'draws', title: () => t('管理活动', 'Manage draw') },
          component: Detail,
          props: detailProps,
        },
        {
          path: '/:pathMatch(.*)*',
          name: 'missing',
          meta: { title: () => t('找不到这个页面', 'Page not found') },
          component: NotFound,
        },
      ],
  scrollBehavior: (to, from, saved) =>
    saved ??
    (to.name === 'guide' && from.name === 'guide' ? false : { top: 0 }),
})
router.beforeEach((to) => {
  if (offline) return
  if (to.name === 'manage' && !ownsDraw(String(to.params.id)))
    return { name: 'draw', params: to.params, hash: to.hash, replace: true }
})
