// @ts-nocheck
/**
 * 标石复查领域规则测试
 * - 复查从实际标石登记发起，绑定唯一登记编号
 * - 确认前核对物证：两套不同时点物证不能合成一次可用性确认
 * - 未开始的安排可改办，已办结的保留当时物证
 */
import { describe, it, expect, beforeAll } from 'vitest'

import { allRows, listRows } from '../data/local-store'
import * as recheck from '../domain/recheck'
import {
  actualMonumentEvidence,
  checkRecheckEvidence,
  conflictGroups,
  evidenceForMonument,
  nextRecheckNo,
  surveyLineOf,
} from '../domain/recheck-evidence'

beforeAll(() => {
  allRows()
})

describe('recheck 标石复查领域', () => {
  it('validate 校验必填字段', () => {
    const missing = recheck.validate({})
    expect(missing).toContain('复查地点')
    expect(missing).toContain('标石登记编号')
    expect(missing).toContain('测线')
    expect(missing).toContain('采用照片')
  })

  it('actionTarget 覆盖复查动作', () => {
    expect(recheck.actionTarget('发起复查')).toBe('待确认')
    expect(recheck.actionTarget('确认复查')).toBe('已确认')
    expect(recheck.actionTarget('撤回记录')).toBe('已撤回')
    expect(recheck.actionTarget('不存在的动作')).toBeUndefined()
  })

  it('domainSnapshot 可调用', () => {
    const rows = listRows('recheck')
    const snapshot = recheck.domainSnapshot(rows)
    expect(snapshot.module).toBe('recheck')
    expect(snapshot.count).toBe(rows.length)
  })

  it('种子含已办结/待办/草稿三种复查状态', () => {
    const statuses = listRows('recheck').map((r) => r.status)
    expect(statuses).toContain('已确认')
    expect(statuses).toContain('待确认')
    expect(statuses).toContain('草稿')
  })
})

describe('recheck 确认复查物证守卫', () => {
  const pendingRow = () => listRows('recheck').find((r) => r['登记编号'] === 'REC-0002')

  it('待确认且物证一致可以确认', () => {
    expect(recheck.actionGuard(pendingRow(), '确认复查')).toBeNull()
  })

  it('未发起的复查不能确认', () => {
    const draft = listRows('recheck').find((r) => r['登记编号'] === 'REC-0004')
    const refusal = recheck.actionGuard(draft, '确认复查')
    expect(refusal).toContain('草稿')
  })

  it('两套时点物证不能合成一次确认', () => {
    // 把 2026 新址登记配上 2024 原址照片：跨时点合并，必须拒绝
    const merged = {
      ...pendingRow(),
      标石登记编号: 'MONU-A2V2',
      采用照片: 'PHOT-A2V1-E',
    }
    const refusal = recheck.actionGuard(merged, '确认复查')
    expect(refusal).toContain('不能把两套物证合成一次可用性确认')
  })

  it('标石登记不存在不能确认', () => {
    const orphan = { ...pendingRow(), 标石登记编号: 'MONU-NOPE' }
    expect(recheck.actionGuard(orphan, '确认复查')).toContain('没有对应的标石登记')
  })

  it('采用照片没有记录不能确认', () => {
    const noPhoto = { ...pendingRow(), 采用照片: 'PHOT-NOPE' }
    expect(recheck.actionGuard(noPhoto, '确认复查')).toContain('没有对应的实地拍照记录')
  })

  it('其他动作不受确认守卫限制', () => {
    expect(recheck.actionGuard(pendingRow(), '撤回记录')).toBeNull()
  })
})

describe('recheck 改办守卫', () => {
  it('待确认的旧安排可以改办', () => {
    const pending = listRows('recheck').find((r) => r['登记编号'] === 'REC-0002')
    expect(recheck.editGuard(pending, {})).toBeNull()
  })

  it('已办结的记录不能再改办', () => {
    const done = listRows('recheck').find((r) => r['登记编号'] === 'REC-0001')
    expect(recheck.editGuard(done, {})).toContain('已办结')
  })

  it('已撤回的记录不能再改办', () => {
    const withdrawn = { ...listRows('recheck')[0], status: '已撤回' }
    expect(recheck.editGuard(withdrawn, {})).toContain('已撤回')
  })
})

describe('recheck-evidence 物证链', () => {
  it('MONU-A2V1/A2V2 都是仍被准用的实际登记', () => {
    const regs = actualMonumentEvidence().map((ev) => ev.regNo)
    expect(regs).toContain('MONU-A2V1')
    expect(regs).toContain('MONU-A2V2')
  })

  it('两份登记物证不同：东向 2024 与 西向 2026', () => {
    const v1 = evidenceForMonument(listRows('monument').find((m) => m['登记编号'] === 'MONU-A2V1'))
    const v2 = evidenceForMonument(listRows('monument').find((m) => m['登记编号'] === 'MONU-A2V2'))
    expect(v1.buriedAt).toBe('2024-11-01')
    expect(v1.photos.map((p) => p['照片编号'])).toContain('PHOT-A2V1-E')
    expect(v2.buriedAt).toBe('2026-11-04')
    expect(v2.photos.map((p) => p['照片编号'])).toContain('PHOT-A2V2-W')
    // 同一测线
    expect(v1.lines.map(surveyLineOf)).toContain('山脊线RL-1')
    expect(v2.lines.map(surveyLineOf)).toContain('山脊线RL-1')
  })

  it('控制点 A2 被识别为两套物证并存', () => {
    const groups = conflictGroups()
    expect(groups.has('A2')).toBe(true)
    expect(groups.get('A2').length).toBe(2)
  })

  it('checkRecheckEvidence 检出跨时点合并', () => {
    const merged = {
      ...listRows('recheck').find((r) => r['登记编号'] === 'REC-0002'),
      标石登记编号: 'MONU-A2V2',
      采用照片: 'PHOT-A2V1-E',
    }
    const check = checkRecheckEvidence(merged)
    expect(check.problems.length).toBeGreaterThan(0)
    expect(check.problems.join('')).toContain('不能跨时点合并确认')
  })

  it('checkRecheckEvidence 通过一致物证并列出并存登记', () => {
    const row = listRows('recheck').find((r) => r['登记编号'] === 'REC-0003')
    const check = checkRecheckEvidence(row)
    expect(check.problems).toEqual([])
    expect(check.siblings.length).toBe(2)
  })

  it('nextRecheckNo 取最大编号加一', () => {
    expect(nextRecheckNo()).toBe('REC-0005')
  })
})

/* 集成：通过 local-service 走完整流转（写操作会改动本文件内的共享数据，故放在最后） */
import { createEntry, runAction, updateEntry } from '../api/local-service'

describe('recheck 集成流转（local-service）', () => {
  it('物证一致的待确认复查可以确认办结', async () => {
    const row = listRows('recheck').find((r) => r['登记编号'] === 'REC-0002')
    const result = await runAction('recheck', Number(row.id), '确认复查')
    expect(result.ok).toBe(true)
    expect(listRows('recheck').find((r) => r['登记编号'] === 'REC-0002').status).toBe('已确认')
  })

  it('已办结记录不能改办，当时物证保留可查', async () => {
    const done = listRows('recheck').find((r) => r['登记编号'] === 'REC-0001')
    const result = await updateEntry('recheck', Number(done.id), { 标石登记编号: 'MONU-A2V2' })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('已办结')
    const kept = listRows('recheck').find((r) => r['登记编号'] === 'REC-0001')
    expect(kept['标石登记编号']).toBe('MONU-A2V1')
    expect(kept['采用照片']).toBe('PHOT-A2V1-E')
  })

  it('跨时点合并的复查在确认时被拒绝', async () => {
    const created = await createEntry('recheck', {
      复查地点: '山脊线新址',
      标石登记编号: 'MONU-A2V2',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V1-E',
      登记编号: 'REC-9001',
      负责人: '吴控制',
      生效版本: '2026-11-04物证',
      附注: '故意混入 2024 原址照片',
    })
    expect(created.ok).toBe(true)
    const row = listRows('recheck').find((r) => r['登记编号'] === 'REC-9001')
    const submitted = await runAction('recheck', Number(row.id), '发起复查')
    expect(submitted.ok).toBe(true)
    const confirmed = await runAction('recheck', Number(row.id), '确认复查')
    expect(confirmed.ok).toBe(false)
    expect(confirmed.message).toContain('不能把两套物证合成一次可用性确认')
  })

  it('待确认复查可改办到另一份有效登记', async () => {
    const row = listRows('recheck').find((r) => r['登记编号'] === 'REC-0003')
    const result = await updateEntry('recheck', Number(row.id), {
      复查地点: '山脊线原址',
      标石登记编号: 'MONU-A2V1',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V1-E',
      生效版本: '2024-11-01物证',
    })
    expect(result.ok).toBe(true)
    const updated = listRows('recheck').find((r) => r['登记编号'] === 'REC-0003')
    expect(updated['标石登记编号']).toBe('MONU-A2V1')
    expect(updated.status).toBe('待确认')
  })
})
