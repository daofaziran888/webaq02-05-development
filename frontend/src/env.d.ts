/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string
  readonly VITE_APP_NAME?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'vue' {
  interface ComponentCustomProperties {
    /** 由 src/router/index.ts 注入的当前路由状态 */
    $route: { path: string; params: Record<string, string> }
  }
}

export {}
