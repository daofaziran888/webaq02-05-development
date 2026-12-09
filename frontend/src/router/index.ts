import {
  defineComponent,
  h,
  inject,
  onUnmounted,
  reactive,
  shallowRef,
  watch,
  type App,
  type Component,
  type Ref,
} from 'vue'

import Overview from '@/views/Overview.vue'

// 工作台与标石复查视图按需加载，不进入首屏脚本。
const WorkbenchView = () => import('@/views/WorkbenchView.vue')
const RecheckView = () => import('@/views/RecheckView.vue')

type LazyComponent = () => Promise<{ default: Component }>
type RouteComponent = Component | LazyComponent

interface RouteRecord {
  path: string
  component: RouteComponent
  props?: boolean
  /** 解析后的组件缓存（懒加载路由只取一次） */
  resolved?: Component
}

const routes: RouteRecord[] = [
  { path: '/', component: Overview },
  { path: '/recheck', component: RecheckView },
  { path: '/:moduleKey', component: WorkbenchView, props: true },
]

function matchRoute(path: string): { record: RouteRecord; params: Record<string, string> } | null {
  for (const record of routes) {
    if (!record.path.includes(':')) {
      if (record.path === path) return { record, params: {} }
      continue
    }
    const names = [...record.path.matchAll(/:([^/]+)/g)].map((m) => m[1])
    const pattern = '^' + record.path.replace(/:[^/]+/g, '([^/]+)') + '$'
    const matched = path.match(new RegExp(pattern))
    if (matched) {
      return { record, params: Object.fromEntries(names.map((name, i) => [name, matched[i + 1]])) }
    }
  }
  return null
}

async function resolveComponent(record: RouteRecord): Promise<Component> {
  if (record.resolved) return record.resolved
  const source = record.component
  const component = typeof source === 'function' ? (await (source as LazyComponent)()).default : source
  record.resolved = component
  return component
}

/** 当前路由状态（响应式），模板里以 $route 访问 */
const routeState = reactive({
  path: typeof window === 'undefined' ? '/' : window.location.pathname,
  params: {} as Record<string, string>,
})

function navigate(path: string): void {
  if (path === routeState.path) return
  window.history.pushState({}, '', path)
  routeState.path = path
}

const RouterLink = defineComponent({
  name: 'RouterLink',
  props: { to: { type: String, required: true } },
  setup(props, { slots }) {
    return () =>
      h(
        'a',
        {
          href: props.to,
          class: routeState.path === props.to ? 'router-link-exact-active router-link-active' : '',
          onClick: (event: MouseEvent) => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              event.preventDefault()
              navigate(props.to)
            }
          },
        },
        slots.default?.(),
      )
  },
})

const RouterView = defineComponent({
  name: 'RouterView',
  setup(_, { attrs }) {
    const resolved = shallowRef<Component | null>(null)
    const params: Ref<Record<string, string>> = shallowRef({})
    let token = 0
    const stop = watch(
      () => routeState.path,
      (path) => {
        const current = ++token
        const matched = matchRoute(path)
        if (!matched) {
          resolved.value = null
          params.value = {}
          return
        }
        params.value = matched.params
        routeState.params = matched.params
        void resolveComponent(matched.record).then((component) => {
          if (current === token) resolved.value = component
        })
      },
      { immediate: true },
    )
    onUnmounted(stop)
    return () => {
      const component = resolved.value
      if (!component) return null
      const matched = matchRoute(routeState.path)
      const props = matched?.record.props ? params.value : {}
      return h(component, { ...attrs, ...props })
    }
  },
})

const router = {
  currentRoute: routeState,
  push: navigate,
  install(app: App) {
    app.provide('router', router)
    app.config.globalProperties.$route = routeState
    app.component('RouterLink', RouterLink)
    app.component('RouterView', RouterView)
    window.addEventListener('popstate', () => {
      routeState.path = window.location.pathname
    })
  },
}

export function useRouter() {
  return inject('router', router)
}

export default router
