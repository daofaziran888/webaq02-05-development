<template>
  <section class="page" data-module="recheck">
    <header class="page-head">
      <div>
        <h2>标石复查</h2>
        <p class="page-desc">从实际标石登记发起实地复查，控制点人员据此办理现场可用性确认。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-testid="reload" type="button" @click="reload">刷新</button>
      </div>
    </header>

    <div class="stat-row">
      <article class="stat-card">
        <span class="stat-label">复查事项数</span>
        <strong class="stat-value">{{ rows.length }}</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">待办复查</span>
        <strong class="stat-value">{{ rows.filter((r) => r.status === '待确认').length }}</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">已办结复查</span>
        <strong class="stat-value">{{ rows.filter((r) => r.status === '已确认').length }}</strong>
      </article>
    </div>

    <section class="recheck-section" data-testid="registrations">
      <h3>实际标石登记（仍被准用）</h3>
      <p v-for="[pointNo, group] in conflicts" :key="pointNo" class="conflict-banner" :data-testid="`conflict-${pointNo}`">
        控制点 {{ pointNo }} 同时存在 {{ group.length }} 份有效标石登记（{{ group.map((g) => `${g.regNo} ${g.buriedAt}`).join('、') }}），
        两套物证并存，本次复查须择一办理，不能把两时点资料合成一次可用性确认。
      </p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>登记编号</th>
              <th>点号</th>
              <th>标石类型</th>
              <th>埋设日期</th>
              <th>物证照片</th>
              <th>测线</th>
              <th>可执行动作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ev in registrations" :key="ev.regNo" :data-testid="`registration-${ev.regNo}`">
              <td>{{ ev.regNo }}</td>
              <td>{{ ev.pointNo }}</td>
              <td>{{ ev.monumentType }}</td>
              <td>{{ ev.buriedAt }}</td>
              <td>{{ ev.photos.map((p) => `${p['照片编号']}(${p['拍摄方位']})`).join('、') || '—' }}</td>
              <td>{{ lineNames(ev) || '—' }}</td>
              <td class="row-actions">
                <button
                  class="link"
                  type="button"
                  :data-testid="`initiate-${ev.regNo}`"
                  :disabled="!canInitiate(ev)"
                  :title="canInitiate(ev) ? '据此登记发起实地复查' : '该登记缺少关联照片或测线，不能发起可追溯复查'"
                  @click="initiate(ev)"
                >
                  发起复查
                </button>
              </td>
            </tr>
            <tr v-if="!registrations.length">
              <td colspan="7" class="empty-state">暂无仍被准用的实际标石登记</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="recheck-section" data-testid="recheck-list">
      <h3>复查事项</h3>
      <form class="filter-bar" @submit.prevent>
        <label class="filter-item">
          <span>当前状态</span>
          <select v-model="statusFilter" data-testid="filter-status">
            <option value="">全部</option>
            <option v-for="s in statuses" :key="s" :value="s">{{ s }}</option>
          </select>
        </label>
      </form>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>登记编号</th>
              <th>复查地点</th>
              <th>标石登记编号</th>
              <th>测线</th>
              <th>采用照片</th>
              <th>物证时代</th>
              <th>当前状态</th>
              <th>可执行动作</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="row in filteredRows" :key="String(row.id)">
              <tr :data-testid="`row-${row.id}`" :data-status="String(row.status)">
                <td>{{ row['登记编号'] }}</td>
                <td>{{ row['复查地点'] }}</td>
                <td>{{ row['标石登记编号'] }}</td>
                <td>{{ row['测线'] }}</td>
                <td>{{ row['采用照片'] }}</td>
                <td>{{ row['生效版本'] }}</td>
                <td>
                  {{ row.status }}
                  <span v-if="row.status === '待确认'" class="todo-badge">待办</span>
                </td>
                <td class="row-actions">
                  <button
                    v-if="row.status === '草稿'"
                    class="link"
                    type="button"
                    :data-testid="`action-${row.id}-发起复查`"
                    @click="submit(row)"
                  >
                    发起复查
                  </button>
                  <button
                    v-if="row.status === '待确认'"
                    class="link"
                    type="button"
                    :data-testid="`action-${row.id}-确认复查`"
                    @click="beginConfirm(row)"
                  >
                    确认复查
                  </button>
                  <button
                    v-if="row.status === '草稿' || row.status === '待确认'"
                    class="link"
                    type="button"
                    :data-testid="`action-${row.id}-改办`"
                    @click="beginReassign(row)"
                  >
                    改办
                  </button>
                  <button
                    v-if="row.status === '草稿' || row.status === '待确认'"
                    class="link"
                    type="button"
                    :data-testid="`action-${row.id}-撤回记录`"
                    @click="withdraw(row)"
                  >
                    撤回记录
                  </button>
                  <button
                    class="link"
                    type="button"
                    :data-testid="`action-${row.id}-物证`"
                    @click="toggleEvidence(row)"
                  >
                    {{ expandedId === Number(row.id) ? '收起物证' : '查看物证' }}
                  </button>
                </td>
              </tr>
              <tr v-if="confirmingId === Number(row.id)" :data-testid="`confirm-panel-${row.id}`">
                <td colspan="8" class="confirm-panel">
                  <p>
                    现场可用性确认：测线 <strong>{{ row['测线'] }}</strong> 可继续，采用
                    <strong>{{ row['生效版本'] }}</strong>（标石登记 {{ row['标石登记编号'] }}，照片 {{ row['采用照片'] }}）。
                  </p>
                  <p v-if="siblingNote(row)" class="conflict-note">{{ siblingNote(row) }}</p>
                  <div class="page-actions">
                    <button class="btn ghost" type="button" @click="confirmingId = 0">取消</button>
                    <button class="btn primary" type="button" :data-testid="`confirm-submit-${row.id}`" @click="confirm(row)">
                      确认办理
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="reassigningId === Number(row.id)" :data-testid="`reassign-panel-${row.id}`">
                <td colspan="8" class="confirm-panel">
                  <label class="filter-item">
                    <span>改办到另一份有效标石登记（同一点号）</span>
                    <select v-model="reassignTarget" data-testid="reassign-target">
                      <option v-for="alt in reassignOptions(row)" :key="alt.regNo" :value="alt.regNo">
                        {{ alt.regNo }}（{{ alt.buriedAt }} {{ alt.monumentType }}，{{ alt.site }}）
                      </option>
                    </select>
                  </label>
                  <div class="page-actions">
                    <button class="btn ghost" type="button" @click="reassigningId = 0">取消</button>
                    <button class="btn primary" type="button" :data-testid="`reassign-submit-${row.id}`" @click="reassign(row)">
                      确认改办
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="expandedId === Number(row.id)" :data-testid="`evidence-panel-${row.id}`">
                <td colspan="8" class="evidence-cell">
                  <RecheckEvidence :row="row" @confirm="beginConfirm(row)" />
                </td>
              </tr>
            </template>
            <tr v-if="!filteredRows.length">
              <td colspan="8" class="empty-state">暂无复查事项，可先从实际标石登记发起复查</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <footer class="page-foot">
      <span>共 {{ rows.length }} 条标石复查记录</span>
      <span v-if="message" class="ok-text" data-testid="recheck-message">{{ message }}</span>
      <span v-if="errorMessage" class="error-text" data-testid="recheck-error">{{ errorMessage }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'

import { createEntry, runAction, updateEntry } from '@/api/local-service'
import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import {
  actualMonumentEvidence,
  checkRecheckEvidence,
  conflictGroups,
  nextRecheckNo,
  surveyLineOf,
  type MonumentEvidence,
} from '@/domain/recheck-evidence'

// 标石图与现场照片面板按需加载：未展开物证时不进入首屏传输。
const RecheckEvidence = defineAsyncComponent(() => import('@/views/RecheckEvidence.vue'))

const statuses = ['草稿', '待确认', '已确认', '已撤回']
const rows = ref<EntryRow[]>([])
const registrations = ref<MonumentEvidence[]>([])
const conflicts = ref<Map<string, MonumentEvidence[]>>(new Map())
const statusFilter = ref('')
const message = ref('')
const errorMessage = ref('')
const confirmingId = ref(0)
const reassigningId = ref(0)
const reassignTarget = ref('')
const expandedId = ref(0)

const filteredRows = computed(() =>
  statusFilter.value ? rows.value.filter((row) => row.status === statusFilter.value) : rows.value,
)

function lineNames(ev: MonumentEvidence): string {
  return [...new Set(ev.lines.map(surveyLineOf).filter(Boolean))].join('、')
}

function canInitiate(ev: MonumentEvidence): boolean {
  return ev.photos.length > 0 && ev.lines.length > 0
}

function reload() {
  rows.value = [...listRows('recheck')]
  registrations.value = actualMonumentEvidence()
  conflicts.value = conflictGroups()
}

function siblingNote(row: EntryRow): string {
  const check = checkRecheckEvidence(row)
  if (check.siblings.length < 2) return ''
  const others = check.siblings.filter((s) => s.regNo !== String(row['标石登记编号']))
  if (!others.length) return ''
  return `同一点号另有有效登记 ${others.map((o) => `${o.regNo}（${o.buriedAt}）`).join('、')}，本次不采用其物证。`
}

async function initiate(ev: MonumentEvidence) {
  message.value = ''
  errorMessage.value = ''
  const values: Record<string, string> = {
    复查地点: ev.site,
    标石登记编号: ev.regNo,
    测线: lineNames(ev),
    采用照片: String(ev.photos[0]?.['照片编号'] ?? ''),
    登记编号: nextRecheckNo(),
    负责人: String(ev.monument['负责人'] ?? ''),
    生效版本: `${ev.buriedAt}物证`,
    附注: `由实际标石登记 ${ev.regNo} 发起`,
  }
  const created = await createEntry('recheck', values)
  if (!created.ok) {
    errorMessage.value = created.message
    return
  }
  const row = listRows('recheck').find((r) => String(r['登记编号']) === values['登记编号'])
  if (row) {
    const submitted = await runAction('recheck', Number(row.id), '发起复查')
    if (!submitted.ok) {
      errorMessage.value = submitted.message
      return
    }
  }
  message.value = `已按 ${ev.regNo}（${ev.buriedAt} 物证）发起复查 ${values['登记编号']}`
  reload()
}

async function submit(row: EntryRow) {
  message.value = ''
  errorMessage.value = ''
  const result = await runAction('recheck', Number(row.id), '发起复查')
  if (!result.ok) errorMessage.value = result.message
  else message.value = result.message
  reload()
}

function beginConfirm(row: EntryRow) {
  reassigningId.value = 0
  confirmingId.value = Number(row.id)
}

async function confirm(row: EntryRow) {
  message.value = ''
  errorMessage.value = ''
  const result = await runAction('recheck', Number(row.id), '确认复查')
  confirmingId.value = 0
  if (!result.ok) errorMessage.value = result.message
  else message.value = `${result.message}，采用 ${row['标石登记编号']}（${row['生效版本']}）`
  reload()
}

function beginReassign(row: EntryRow) {
  confirmingId.value = 0
  reassigningId.value = Number(row.id)
  const options = reassignOptions(row)
  reassignTarget.value = options[0]?.regNo ?? ''
}

function reassignOptions(row: EntryRow): MonumentEvidence[] {
  const check = checkRecheckEvidence(row)
  const pool = check.evidence
    ? check.siblings
    : registrations.value
  return pool.filter((ev) => ev.regNo !== String(row['标石登记编号']))
}

async function reassign(row: EntryRow) {
  message.value = ''
  errorMessage.value = ''
  const target = registrations.value.find((ev) => ev.regNo === reassignTarget.value)
  if (!target) {
    errorMessage.value = '请选择要改办到的标石登记'
    return
  }
  const result = await updateEntry('recheck', Number(row.id), {
    复查地点: target.site,
    标石登记编号: target.regNo,
    测线: lineNames(target),
    采用照片: String(target.photos[0]?.['照片编号'] ?? ''),
    生效版本: `${target.buriedAt}物证`,
    附注: `由 ${row['标石登记编号']} 改办到 ${target.regNo}，改用 ${target.buriedAt} 物证`,
  })
  reassigningId.value = 0
  if (!result.ok) errorMessage.value = result.message
  else message.value = `${result.message}：${row['登记编号']} 改用 ${target.regNo}（${target.buriedAt} 物证）`
  reload()
}

async function withdraw(row: EntryRow) {
  message.value = ''
  errorMessage.value = ''
  const result = await runAction('recheck', Number(row.id), '撤回记录')
  if (!result.ok) errorMessage.value = result.message
  else message.value = result.message
  reload()
}

function toggleEvidence(row: EntryRow) {
  expandedId.value = expandedId.value === Number(row.id) ? 0 : Number(row.id)
}

onMounted(reload)
</script>

<style scoped>
.recheck-section {
  margin-bottom: 18px;
}
.recheck-section h3 {
  font-size: 15px;
  margin: 14px 0 8px;
}
.conflict-banner {
  background: #fef3c7;
  border: 1px solid #f59e0b;
  border-radius: 8px;
  color: #92400e;
  font-size: 12px;
  padding: 8px 12px;
}
.todo-badge {
  background: #fef3c7;
  border-radius: 999px;
  color: #92400e;
  font-size: 11px;
  margin-left: 6px;
  padding: 1px 8px;
}
.confirm-panel {
  background: #f0f7ff;
  font-size: 13px;
}
.conflict-note {
  color: #92400e;
  font-size: 12px;
}
.evidence-cell {
  background: #fafcf9;
  padding: 0;
}
.ok-text {
  color: #166534;
}
.filter-item select {
  border: 1px solid #9eafa4;
  border-radius: 6px;
  font: inherit;
  padding: 6px 10px;
}
.link:disabled {
  color: var(--muted);
  cursor: not-allowed;
}
</style>
