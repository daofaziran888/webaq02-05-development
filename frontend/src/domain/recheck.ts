import type { EntryRow } from '@/data/types'
import { listRows } from '@/data/local-store'

export const MODULE = 'recheck'
export const ENTITY = '标石复查'
export const NAME = '标石复查'
export const OPERATION_TERM = '发起复查'
export const FIELDS = ["复查地点", "标石登记编号", "测线", "采用照片", "登记编号", "负责人", "生效版本", "附注"]
export const REQUIRED_FIELDS = ["复查地点", "标石登记编号", "测线", "采用照片"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = { "发起复查": "待确认", "确认复查": "已确认", "撤回记录": "已撤回" }

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

/** 找到复查事项绑定的标石登记 */
export function boundMonument(row: EntryRow): EntryRow | undefined {
  const regNo = String(row['标石登记编号'] ?? '')
  if (!regNo) return undefined
  return listRows('monument').find((m) => String(m['登记编号']) === regNo)
}

/** 找到复查事项采用的照片记录 */
export function boundPhoto(row: EntryRow): EntryRow | undefined {
  const photoNo = String(row['采用照片'] ?? '')
  if (!photoNo) return undefined
  return listRows('photo').find((p) => String(p['照片编号']) === photoNo)
}

/**
 * 动作规则：确认复查（现场可用性确认）前核对物证。
 * - 只能确认已发起（待确认）的复查；
 * - 标石登记必须仍被准用（已确认）；
 * - 采用照片必须属于同一份标石登记，两套不同时点的物证不能合成一次确认。
 */
export function actionGuard(row: EntryRow, action: string): string | null {
  if (action !== '确认复查') return null
  if (row.status !== '待确认') {
    return `复查 ${row['登记编号']} 当前状态「${row.status}」，请先发起复查再办理确认`
  }
  const regNo = String(row['标石登记编号'] ?? '')
  const monument = boundMonument(row)
  if (!monument) {
    return `标石登记编号 ${regNo} 没有对应的标石登记，不能办理现场可用性确认`
  }
  if (monument.status !== '已确认') {
    return `标石登记 ${regNo} 当前状态「${monument.status}」，不是仍被准用的实际登记，不能据以确认`
  }
  const photoNo = String(row['采用照片'] ?? '')
  const photo = boundPhoto(row)
  if (!photo) {
    return `采用照片 ${photoNo} 没有对应的实地拍照记录，复查物证不全`
  }
  if (!String(photo['拍摄对象']).includes(regNo)) {
    return `照片 ${photoNo} 的拍摄对象是「${photo['拍摄对象']}」，与标石登记 ${regNo} 不属于同一时点物证，不能把两套物证合成一次可用性确认`
  }
  return null
}

/**
 * 改办规则：仅尚未开始的安排（草稿/待确认）可以改办；
 * 已办结的记录保留当时照片和地点供查回，已撤回的不再改办。
 */
export function editGuard(row: EntryRow): string | null {
  if (row.status === '已确认') {
    return `复查 ${row['登记编号']} 已办结，当时的照片和地点仅供查回，不能再改办`
  }
  if (row.status === '已撤回') {
    return `复查 ${row['登记编号']} 已撤回，不能再改办`
  }
  return null
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}
