/**
 * 标石复查物证链 — 从实际标石登记追溯控制点、观测测线与现场照片。
 *
 * 仅供标石复查视图按需加载，不进入首屏 bundle。
 */
import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'

/** 一份实际标石登记及其全套物证 */
export interface MonumentEvidence {
  /** 标石登记行 */
  monument: EntryRow
  /** 标石登记编号，如 MONU-A2V1 */
  regNo: string
  /** 控制点号，如 A2 */
  pointNo: string
  /** 标石类型，如 永久标石 / 迁建标石 */
  monumentType: string
  /** 埋设日期 — 物证时代 */
  buriedAt: string
  /** 埋设地点（取自附注），如 山脊线原址 */
  site: string
  /** 关联控制点记录 */
  control: EntryRow | undefined
  /** 该登记名下的现场照片 */
  photos: EntryRow[]
  /** 经过该点号的已核准观测（测线） */
  lines: EntryRow[]
}

/** 从观测附注解析测线名，格式「测线：山脊线RL-1；…」 */
export function surveyLineOf(leveling: EntryRow): string {
  const note = String(leveling['附注'] ?? '')
  const match = note.match(/测线：([^；;]+)/)
  return match ? match[1].trim() : ''
}

/** 单条标石登记的物证链 */
export function evidenceForMonument(monument: EntryRow): MonumentEvidence {
  const regNo = String(monument['登记编号'] ?? '')
  const pointNo = String(monument['点号'] ?? '')
  const control = listRows('control').find((c) => String(c['点号']) === pointNo)
  const photos = listRows('photo').filter((p) => String(p['拍摄对象']).includes(regNo))
  const lines = listRows('leveling').filter(
    (l) =>
      l.status === '已确认' &&
      (String(l['起点号']) === pointNo || String(l['终点号']) === pointNo),
  )
  return {
    monument,
    regNo,
    pointNo,
    monumentType: String(monument['标石类型'] ?? ''),
    buriedAt: String(monument['埋设日期'] ?? ''),
    site: String(monument['附注'] ?? ''),
    control,
    photos,
    lines,
  }
}

/** 仍被准用的实际标石登记（已确认）及其物证 */
export function actualMonumentEvidence(): MonumentEvidence[] {
  return listRows('monument')
    .filter((m) => m.status === '已确认')
    .map(evidenceForMonument)
}

/** 同一控制点并存多份有效登记的冲突组（点号 → 物证链列表） */
export function conflictGroups(): Map<string, MonumentEvidence[]> {
  const groups = new Map<string, MonumentEvidence[]>()
  for (const ev of actualMonumentEvidence()) {
    const list = groups.get(ev.pointNo) ?? []
    list.push(ev)
    groups.set(ev.pointNo, list)
  }
  for (const [pointNo, list] of groups) {
    if (list.length < 2) groups.delete(pointNo)
  }
  return groups
}

/** 复查事项的物证核对结果 */
export interface RecheckEvidenceCheck {
  /** 复查绑定的标石登记物证链；登记缺失时为 undefined */
  evidence: MonumentEvidence | undefined
  /** 同一点号并存的有效登记（含本次采用的），>=2 即两套物证并存 */
  siblings: MonumentEvidence[]
  /** 核对发现的问题；为空表示物证一致、可以确认 */
  problems: string[]
}

/** 核对一条复查事项：登记是否仍准用、照片是否属于同一时点物证 */
export function checkRecheckEvidence(row: EntryRow): RecheckEvidenceCheck {
  const regNo = String(row['标石登记编号'] ?? '')
  const monument = listRows('monument').find((m) => String(m['登记编号']) === regNo)
  const problems: string[] = []
  let evidence: MonumentEvidence | undefined
  if (!monument) {
    problems.push(`标石登记 ${regNo} 不存在`)
  } else {
    evidence = evidenceForMonument(monument)
    if (monument.status !== '已确认') {
      problems.push(`标石登记 ${regNo} 状态「${monument.status}」，不是仍被准用的实际登记`)
    }
    const photoNo = String(row['采用照片'] ?? '')
    const photo = evidence.photos.find((p) => String(p['照片编号']) === photoNo)
    if (!photo) {
      problems.push(`照片 ${photoNo} 不属于登记 ${regNo} 的物证，不能跨时点合并确认`)
    }
  }
  const siblings = evidence
    ? actualMonumentEvidence().filter((ev) => ev.pointNo === evidence!.pointNo)
    : []
  return { evidence, siblings, problems }
}

/** 生成下一个复查登记编号 REC-xxxx */
export function nextRecheckNo(): string {
  const used = listRows('recheck').map((r) => String(r['登记编号'] ?? ''))
  let max = 0
  for (const no of used) {
    const match = no.match(/^REC-(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `REC-${String(max + 1).padStart(4, '0')}`
}
