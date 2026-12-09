<template>
  <div class="evidence-panel" data-testid="evidence-panel">
    <div class="evidence-grid">
      <figure class="evidence-map" data-testid="monument-map">
        <figcaption>标石图 · {{ lineName || '未关联测线' }}</figcaption>
        <svg viewBox="0 0 560 220" role="img" aria-label="标石位置示意图">
          <line x1="40" y1="170" x2="520" y2="170" stroke="#94a3b8" stroke-dasharray="4 4" />
          <polyline :points="linePoints" fill="none" stroke="#175849" stroke-width="2" />
          <g v-for="pt in stations" :key="pt.no">
            <circle :cx="pt.x" :cy="pt.y" r="5" fill="#175849" />
            <text :x="pt.x" :y="pt.y + 20" text-anchor="middle" class="map-label">{{ pt.no }}</text>
          </g>
          <template v-if="isRelocation">
            <circle :cx="monumentX" :cy="monumentY" r="8" fill="none" stroke="#b42318" stroke-width="2" stroke-dasharray="3 3" />
            <text :x="monumentX" :y="monumentY - 14" text-anchor="middle" class="map-label old">原址</text>
            <line :x1="monumentX" :y1="monumentY" :x2="monumentX + 56" :y2="monumentY - 46" stroke="#b42318" stroke-dasharray="4 3" />
            <rect :x="monumentX + 50" :y="monumentY - 58" width="12" height="12" fill="#b42318" />
            <text :x="monumentX + 56" :y="monumentY - 66" text-anchor="middle" class="map-label">新址</text>
          </template>
          <rect v-else :x="monumentX - 6" :y="monumentY - 6" width="12" height="12" fill="#b42318" />
          <text :x="labelX" :y="46" text-anchor="middle" class="map-title">
            {{ evidence?.regNo }}（{{ evidence?.monumentType }} · {{ evidence?.buriedAt }}）
          </text>
        </svg>
      </figure>

      <div class="evidence-photos" data-testid="field-photos">
        <p class="photos-title">现场照片</p>
        <div v-for="photo in evidence?.photos ?? []" :key="String(photo.id)" class="photo-card">
          <div class="photo-frame">
            <span class="photo-arrow">{{ directionArrow(String(photo['拍摄方位'])) }}</span>
          </div>
          <div class="photo-meta">
            <strong>{{ photo['照片编号'] }}</strong>
            <span>{{ photo['拍摄对象'] }}</span>
            <span>方位 {{ photo['拍摄方位'] }} · {{ photo['生效版本'] }}</span>
          </div>
        </div>
        <p v-if="!(evidence?.photos.length)" class="empty-state">该登记名下暂无现场照片</p>
      </div>
    </div>

    <div class="evidence-lines" data-testid="evidence-lines">
      <p class="photos-title">关联观测（测线 {{ lineName || '—' }}）</p>
      <ul>
        <li v-for="line in evidence?.lines ?? []" :key="String(line.id)">
          {{ line['登记编号'] }}：{{ line['起点号'] }} → {{ line['终点号'] }}，高差 {{ line['高差值'] }}m（{{ line['附注'] }}）
        </li>
      </ul>
    </div>

    <div class="evidence-check" data-testid="evidence-check">
      <template v-if="check.problems.length">
        <p class="problem-title">物证核对未通过：</p>
        <ul class="problem-list">
          <li v-for="(problem, i) in check.problems" :key="i">{{ problem }}</li>
        </ul>
      </template>
      <p v-else class="ok-text">物证一致：本次复查仅采用 {{ row['标石登记编号'] }}（{{ row['生效版本'] }}），未混入另一时点资料。</p>
      <p v-if="check.siblings.length > 1" class="conflict-note">
        控制点 {{ evidence?.pointNo }} 另有 {{ check.siblings.length - 1 }} 份有效登记并存，两套物证不得合并确认。
      </p>
      <div v-if="row.status === '待确认'" class="page-actions">
        <button class="btn primary" type="button" :data-testid="`evidence-confirm-${row.id}`" @click="$emit('confirm')">
          确认复查
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { listRows } from '@/data/local-store'
import type { EntryRow } from '@/data/types'
import { checkRecheckEvidence, surveyLineOf } from '@/domain/recheck-evidence'

const props = defineProps<{ row: EntryRow }>()
defineEmits<{ (e: 'confirm'): void }>()

const check = computed(() => checkRecheckEvidence(props.row))
const evidence = computed(() => check.value.evidence)

const lineName = computed(() => {
  const names = (evidence.value?.lines ?? []).map(surveyLineOf).filter(Boolean)
  return [...new Set(names)].join('、')
})

const isRelocation = computed(() => String(evidence.value?.monumentType ?? '').includes('迁建'))

// 标石图坐标：按控制点坐标等比缩放，取不到坐标时用示意位置
const stations = computed(() => {
  const lines = evidence.value?.lines ?? []
  const allControls = listRows('control')
  const ordered: { no: string; x: number; y: number }[] = []
  const seen = new Set<string>()
  for (const line of lines) {
    for (const key of ['起点号', '终点号'] as const) {
      const no = String(line[key] ?? '')
      if (!no || seen.has(no)) continue
      seen.add(no)
      const ctrl = allControls.find((c) => String(c['点号']) === no)
      const x = parseFloat(String(ctrl?.['X坐标'] ?? ''))
      const y = parseFloat(String(ctrl?.['Y坐标'] ?? ''))
      if (!isNaN(x) && !isNaN(y)) ordered.push({ no, x, y })
    }
  }
  if (ordered.length < 2) {
    return [
      { no: String(lines[0]?.['起点号'] ?? '起点'), x: 90, y: 170 },
      { no: String(lines[0]?.['终点号'] ?? evidence.value?.pointNo ?? '终点'), x: 420, y: 110 },
    ]
  }
  const xs = ordered.map((p) => p.x)
  const ys = ordered.map((p) => p.y)
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)]
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)]
  const scaleX = (x: number) => 80 + ((x - minX) / (maxX - minX || 1)) * 360
  const scaleY = (y: number) => 170 - ((y - minY) / (maxY - minY || 1)) * 100
  return ordered.map((p) => ({ no: p.no, x: scaleX(p.x), y: scaleY(p.y) }))
})

const linePoints = computed(() => stations.value.map((s) => `${s.x},${s.y}`).join(' '))

const monumentX = computed(() => stations.value[stations.value.length - 1]?.x ?? 420)
const monumentY = computed(() => stations.value[stations.value.length - 1]?.y ?? 110)
const labelX = 280

function directionArrow(direction: string): string {
  const head = direction.trim().charAt(0)
  return { 东: '→', 西: '←', 南: '↓', 北: '↑' }[head] ?? '◇'
}
</script>

<style scoped>
.evidence-panel {
  padding: 14px 16px;
}
.evidence-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
}
.evidence-map {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  margin: 0;
  padding: 10px;
}
.evidence-map figcaption {
  color: var(--muted);
  font-size: 12px;
  margin-bottom: 6px;
}
.evidence-map svg {
  display: block;
  width: 100%;
  height: auto;
}
.map-label {
  fill: #344e40;
  font-size: 12px;
}
.map-label.old {
  fill: #b42318;
}
.map-title {
  fill: #192e27;
  font-size: 13px;
  font-weight: 600;
}
.photos-title {
  color: var(--muted);
  font-size: 12px;
  margin: 0 0 8px;
}
.photo-card {
  align-items: center;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
  padding: 8px;
}
.photo-frame {
  align-items: center;
  background: linear-gradient(135deg, #dce9cc, #b8d0c2);
  border-radius: 6px;
  display: flex;
  height: 56px;
  justify-content: center;
  width: 72px;
}
.photo-arrow {
  font-size: 26px;
}
.photo-meta {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  gap: 2px;
}
.evidence-lines ul {
  font-size: 12px;
  margin: 0;
  padding-left: 18px;
}
.evidence-check {
  border-top: 1px solid var(--border);
  font-size: 13px;
  margin-top: 10px;
  padding-top: 10px;
}
.problem-title {
  color: #b42318;
  font-weight: 600;
  margin: 0 0 4px;
}
.problem-list {
  color: #b42318;
  font-size: 12px;
  margin: 0 0 8px;
  padding-left: 18px;
}
.ok-text {
  color: #166534;
}
.conflict-note {
  color: #92400e;
  font-size: 12px;
}
@media (max-width: 720px) {
  .evidence-grid {
    grid-template-columns: 1fr;
  }
}
</style>
