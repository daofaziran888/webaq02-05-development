import { MODULES } from './modules'
import type { EntryRow } from './types'

// 示例数据：首次打开时播种，之后浏览器里的改动优先，重置才会回到这份。
// 18 个通用模块的样例行按同一模板生成，标石复查场景的实际记录单列在后。

type FieldRule = 'sample' | 'code' | 'date' | 'satellites'

const GENERIC_FIELD_RULES: Record<string, { prefix: string; rules: FieldRule[] }> = {
  zone: { prefix: 'ZONE', rules: ['sample', 'sample', 'date'] },
  control: { prefix: 'CONT', rules: ['sample', 'sample', 'sample'] },
  leveling: { prefix: 'LEVE', rules: ['sample', 'sample', 'sample'] },
  traverse: { prefix: 'TRAV', rules: ['code', 'sample', 'sample'] },
  detail: { prefix: 'DETA', rules: ['sample', 'sample', 'sample'] },
  sketch: { prefix: 'SKET', rules: ['code', 'sample', 'sample'] },
  gnss: { prefix: 'GNSS', rules: ['sample', 'satellites', 'sample'] },
  photo: { prefix: 'PHOT', rules: ['code', 'sample', 'sample'] },
  instrument: { prefix: 'INST', rules: ['code', 'date', 'sample'] },
  monument: { prefix: 'MONU', rules: ['sample', 'sample', 'date'] },
  transform: { prefix: 'TRAN', rules: ['sample', 'sample', 'sample'] },
  boundary: { prefix: 'BOUN', rules: ['sample', 'sample', 'sample'] },
  review: { prefix: 'REVI', rules: ['code', 'sample', 'sample'] },
  report: { prefix: 'REPO', rules: ['sample', 'date', 'sample'] },
  archive: { prefix: 'ARCH', rules: ['code', 'date', 'date'] },
  calc: { prefix: 'CALC', rules: ['code', 'sample', 'sample'] },
  metadata: { prefix: 'META', rules: ['code', 'sample', 'sample'] },
  handover: { prefix: 'HAND', rules: ['sample', 'sample', 'sample'] },
}

const GENERIC_STATUSES = ['草稿', '待确认', '已确认']

function genericRows(key: string): EntryRow[] {
  const meta = MODULES.find((item) => item.key === key)
  if (!meta) throw new Error(`没有登记名为 ${key} 的业务模块`)
  const { prefix, rules } = GENERIC_FIELD_RULES[key]
  return GENERIC_STATUSES.map((status, index) => {
    const n = index + 1
    const code = `${prefix}-${String(n).padStart(4, '0')}`
    const sample = `${meta.entity}样例${n}`
    const row: EntryRow = {
      id: n,
      status,
      pending: status !== '已确认',
      abnormal: status === '待确认',
    }
    meta.fields.forEach((field, fieldIndex) => {
      const rule = fieldIndex < 3 ? rules[fieldIndex] : field === '登记编号' ? 'code' : 'sample'
      row[field] =
        rule === 'code' ? code : rule === 'date' ? `2026-09-0${n}` : rule === 'satellites' ? n * 10 : sample
    })
    return row
  })
}

// 山脊线复核场景：同一点号 A2 并存两份仍被准用的标石登记（2024 原址 / 2026 迁建），
// 各有独立的登记编号、观测测线与现场照片，复查须择一办理。
const SCENARIO_ROWS: Record<string, EntryRow[]> = {
  control: [
    {
      id: 4,
      status: '已确认',
      pending: false,
      abnormal: false,
      点号: 'A1',
      X坐标: '5012.340',
      Y坐标: '3188.120',
      登记编号: 'CONT-A1',
      负责人: '周外业',
      生效版本: '2024基准',
      附注: '山脊线起点',
    },
    {
      id: 5,
      status: '已确认',
      pending: false,
      abnormal: false,
      点号: 'A2',
      X坐标: '5076.520',
      Y坐标: '3201.870',
      登记编号: 'CONT-A2',
      负责人: '周外业',
      生效版本: '2024基准',
      附注: '山脊线控制点',
    },
  ],
  leveling: [
    {
      id: 4,
      status: '已确认',
      pending: false,
      abnormal: false,
      起点号: 'A1',
      终点号: 'A2',
      高差值: '12.480',
      登记编号: 'LEVE-RL01',
      负责人: '周外业',
      生效版本: '2024校核',
      附注: '测线：山脊线RL-1；原址资料已通过这条线的现场校验',
    },
    {
      id: 5,
      status: '已确认',
      pending: false,
      abnormal: false,
      起点号: 'A1',
      终点号: 'A2',
      高差值: '12.513',
      登记编号: 'LEVE-RL02',
      负责人: '周外业',
      生效版本: '2026迁建',
      附注: '测线：山脊线RL-1；新址送交的迁建测量已核准',
    },
  ],
  photo: [
    {
      id: 4,
      status: '已确认',
      pending: false,
      abnormal: false,
      照片编号: 'PHOT-A2V1-E',
      拍摄对象: '标石MONU-A2V1（A2原址）',
      拍摄方位: '东向',
      登记编号: 'PHOT-A2V1-E',
      负责人: '周外业',
      生效版本: '2024-11-01物证',
      附注: '原址永久标石东向照片',
    },
    {
      id: 5,
      status: '已确认',
      pending: false,
      abnormal: false,
      照片编号: 'PHOT-A2V2-W',
      拍摄对象: '标石MONU-A2V2（A2新址）',
      拍摄方位: '西向',
      登记编号: 'PHOT-A2V2-W',
      负责人: '周外业',
      生效版本: '2026-11-04物证',
      附注: '迁建标石西向照片，接班前收到',
    },
  ],
  monument: [
    {
      id: 4,
      status: '已确认',
      pending: false,
      abnormal: false,
      点号: 'A2',
      标石类型: '永久标石',
      埋设日期: '2024-11-01',
      登记编号: 'MONU-A2V1',
      负责人: '周外业',
      生效版本: 'V1-2024',
      附注: '山脊线原址',
    },
    {
      id: 5,
      status: '已确认',
      pending: false,
      abnormal: false,
      点号: 'A2',
      标石类型: '迁建标石',
      埋设日期: '2026-11-04',
      登记编号: 'MONU-A2V2',
      负责人: '周外业',
      生效版本: 'V2-2026',
      附注: '山脊线新址',
    },
  ],
  recheck: [
    {
      id: 1,
      status: '已确认',
      pending: false,
      abnormal: false,
      复查地点: '山脊线原址',
      标石登记编号: 'MONU-A2V1',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V1-E',
      登记编号: 'REC-0001',
      负责人: '吴控制',
      生效版本: '2024-11-01物证',
      附注: '原址复查已办结，当时照片和地址可查回',
    },
    {
      id: 2,
      status: '待确认',
      pending: true,
      abnormal: false,
      复查地点: '山脊线原址',
      标石登记编号: 'MONU-A2V1',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V1-E',
      登记编号: 'REC-0002',
      负责人: '吴控制',
      生效版本: '2024-11-01物证',
      附注: '原址复查任务已安排，尚未出发',
    },
    {
      id: 3,
      status: '待确认',
      pending: true,
      abnormal: false,
      复查地点: '山脊线新址',
      标石登记编号: 'MONU-A2V2',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V2-W',
      登记编号: 'REC-0003',
      负责人: '吴控制',
      生效版本: '2026-11-04物证',
      附注: '新址一路，未实际出发',
    },
    {
      id: 4,
      status: '草稿',
      pending: true,
      abnormal: false,
      复查地点: '山脊线新址',
      标石登记编号: 'MONU-A2V2',
      测线: '山脊线RL-1',
      采用照片: 'PHOT-A2V2-W',
      登记编号: 'REC-0004',
      负责人: '吴控制',
      生效版本: '2026-11-04物证',
      附注: '接班前收到新址照片后草拟，尚未发起',
    },
  ],
}

export const SEED_ROWS: Record<string, EntryRow[]> = {
  ...Object.fromEntries(Object.keys(GENERIC_FIELD_RULES).map((key) => [key, genericRows(key)])),
}
for (const [key, extra] of Object.entries(SCENARIO_ROWS)) {
  SEED_ROWS[key] = [...(SEED_ROWS[key] ?? []), ...extra]
}
