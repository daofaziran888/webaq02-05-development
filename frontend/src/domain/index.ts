import type { EntryRow } from '@/data/types'

/**
 * 领域模块契约：每个业务模块在 src/domain/<模块>.ts 里独立实现
 * 字段校验、动作规则与可选的动作/改办守卫。
 */
export interface DomainModule {
  validate(values: Record<string, string>): string[]
  actionTarget(action: string): string | undefined
  domainSnapshot(rows: EntryRow[]): unknown
  /** 动作前守卫：返回拒绝原因，null 表示放行（可选） */
  actionGuard?: (row: EntryRow, action: string) => string | null
  /** 改办前守卫：返回拒绝原因，null 表示放行（可选） */
  editGuard?: (row: EntryRow, values: Record<string, string>) => string | null
}

// 领域模块按需加载：登记/流转/改办时才取对应模块，首屏不打包领域代码。
const loaders = import.meta.glob(['./*.ts', '!./index.ts', '!./cross-module.ts', '!./recheck-evidence.ts']) as Record<
  string,
  () => Promise<DomainModule>
>

export async function domainFor(key: string): Promise<DomainModule> {
  const loader = loaders[`./${key}.ts`]
  if (!loader) throw new Error(`没有登记名为 ${key} 的本地领域模块`)
  return loader()
}
