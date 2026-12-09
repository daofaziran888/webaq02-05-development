import { MODULE_BY_KEY } from '@/data/modules'
import { allRows, listRows, resetRows } from '@/data/local-store'
import type { ActionResult, EntryRow, ModuleMeta, OverviewResult, PageResult } from '@/data/types'

export function moduleMeta(key: string): ModuleMeta {
  const meta = MODULE_BY_KEY.get(key)
  if (!meta) {
    throw new Error(`没有登记名为 ${key} 的业务模块`)
  }
  return meta
}

export function filterRows(rows: EntryRow[], filters: Record<string, string>): EntryRow[] {
  const pairs = Object.entries(filters).filter(([, value]) => value.trim() !== '')
  if (pairs.length === 0) {
    return rows
  }
  return rows.filter((row) =>
    pairs.every(([field, value]) => String(row[field] ?? '').includes(value.trim())),
  )
}

export function listEntries(key: string, filters: Record<string, string> = {}): PageResult {
  const matched = filterRows(listRows(key), filters)
  return { items: matched, total: matched.length, page: 1, size: matched.length }
}

// 写操作按需加载：登记、流转、改办、导出的实现不在首屏传输。
export function createEntry(key: string, values: Record<string, string>): Promise<ActionResult> {
  return import('@/api/local-service-writes').then((m) => m.createEntry(key, values))
}

export function runAction(key: string, id: number, action: string): Promise<ActionResult> {
  return import('@/api/local-service-writes').then((m) => m.runAction(key, id, action))
}

export function updateEntry(key: string, id: number, values: Record<string, string>): Promise<ActionResult> {
  return import('@/api/local-service-writes').then((m) => m.updateEntry(key, id, values))
}

export function downloadEntries(key: string, filters: Record<string, string> = {}): Promise<void> {
  return import('@/api/local-service-writes').then((m) => m.downloadEntries(key, filters))
}

export function resetModule(key: string): PageResult {
  resetRows(key)
  return listEntries(key)
}

export function loadOverview(): OverviewResult {
  const rows = allRows()
  const modules = [...MODULE_BY_KEY.values()].map((meta) => {
    const entries = rows[meta.key] ?? []
    return {
      name: meta.name,
      created: entries.length,
      pending: entries.filter((row) => row.pending).length,
      abnormal: entries.filter((row) => row.abnormal).length,
    }
  })
  const cards = [
    { label: '业务模块', value: modules.length },
    { label: '登记总量', value: modules.reduce((sum, item) => sum + item.created, 0) },
    { label: '待处理', value: modules.reduce((sum, item) => sum + item.pending, 0) },
    { label: '异常量', value: modules.reduce((sum, item) => sum + item.abnormal, 0) },
  ]
  return { cards, modules }
}
