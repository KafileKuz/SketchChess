import { useEffect, useState } from 'react'
import { refundElo } from './elo'

export type ReportReason = 'engine' | 'sandbagging' | 'chat'

export interface ReportRecord {
  id: string
  targetName: string
  reason: ReportReason
  details: string
  ts: number
  status: 'reviewing' | 'confirmed_ban' | 'cleared'
  suspicionScore: number
  refundElo: number
}

export interface RefundNotice {
  id: string
  cheaterName: string
  points: number
  ts: number
}

interface TelemetrySample {
  ms: number
  isTopMove: boolean
  blurred: boolean
}

const KEY = 'sketch.anticheat'
const SUSPECT_NAMES = new Set(['engineghost_x', 'stockbot9999', 'bot_cheater'])

interface PersistedAC {
  reports: ReportRecord[]
  bannedNames: string[]
  pendingRefunds: RefundNotice[]
}

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const readAC = (): PersistedAC => {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { reports: [], bannedNames: [], pendingRefunds: [] }
    const p = JSON.parse(raw) as Partial<PersistedAC>
    return {
      reports: Array.isArray(p.reports) ? p.reports : [],
      bannedNames: Array.isArray(p.bannedNames) ? p.bannedNames : [],
      pendingRefunds: Array.isArray(p.pendingRefunds) ? p.pendingRefunds : [],
    }
  } catch {
    return { reports: [], bannedNames: [], pendingRefunds: [] }
  }
}

const saveAC = (st: PersistedAC) => {
  localStorage.setItem(KEY, JSON.stringify(st))
  notify()
}

// Live in-memory session move telemetry for cheat detection
const samples: TelemetrySample[] = []

export function recordMoveTelemetry(msElapsed: number, isTopEngineMove: boolean, tabBlurred = false) {
  samples.push({ ms: Math.max(80, msElapsed), isTopMove: isTopEngineMove, blurred: tabBlurred })
  if (samples.length > 40) samples.shift()
}

export function computeTelemetrySuspicion(list: TelemetrySample[] = samples): number {
  if (list.length < 4) return 12
  const times = list.map((s) => s.ms)
  const mean = times.reduce((a, b) => a + b, 0) / times.length
  const variance = times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length
  const std = Math.sqrt(variance)
  const topRate = list.filter((s) => s.isTopMove).length / list.length
  const blurRate = list.filter((s) => s.blurred).length / list.length

  let score = 0
  if (topRate > 0.85) score += 45
  else if (topRate > 0.72) score += 25
  // Robotic uniform move timing
  if (mean > 700 && std < 260) score += 32
  if (blurRate > 0.25) score += 28
  return Math.min(99, Math.round(score))
}

export function submitReport(targetName: string, reason: ReportReason, details = ''): ReportRecord {
  const cur = readAC()
  const norm = targetName.trim().toLowerCase()
  const priorReports = cur.reports.filter((r) => r.targetName.toLowerCase() === norm).length
  const telemetry = computeTelemetrySuspicion()

  let suspicionScore = telemetry
  if (SUSPECT_NAMES.has(norm) || norm.includes('engineghost') || norm.includes('cheat')) {
    suspicionScore = 96
  } else if (reason === 'engine') {
    suspicionScore = Math.min(95, 42 + priorReports * 28 + Math.round(telemetry * 0.4))
  } else if (reason === 'sandbagging') {
    suspicionScore = Math.min(92, 48 + priorReports * 24)
  } else {
    suspicionScore = 35 + priorReports * 25
  }

  const confirmedCheat = suspicionScore >= 75 && !cur.bannedNames.some((n) => n.toLowerCase() === norm)
  const refundPoints = confirmedCheat ? 12 : 0

  const rec: ReportRecord = {
    id: 'rep-' + Date.now(),
    targetName: targetName.trim(),
    reason,
    details,
    ts: Date.now(),
    status: confirmedCheat ? 'confirmed_ban' : cur.bannedNames.some((n) => n.toLowerCase() === norm) ? 'confirmed_ban' : 'reviewing',
    suspicionScore,
    refundElo: refundPoints,
  }

  const nextBanned = confirmedCheat ? Array.from(new Set([...cur.bannedNames, targetName.trim()])) : cur.bannedNames
  const nextRefunds = confirmedCheat
    ? [...cur.pendingRefunds, { id: 'ref-' + Date.now(), cheaterName: targetName.trim(), points: refundPoints, ts: Date.now() }]
    : cur.pendingRefunds

  if (confirmedCheat && refundPoints > 0) {
    refundElo(refundPoints)
  }

  saveAC({
    reports: [rec, ...cur.reports.slice(0, 29)],
    bannedNames: nextBanned,
    pendingRefunds: nextRefunds,
  })
  return rec
}

export function dismissRefund(id: string) {
  const cur = readAC()
  saveAC({ ...cur, pendingRefunds: cur.pendingRefunds.filter((r) => r.id !== id) })
}

export function useAntiCheat() {
  const [st, setSt] = useState<PersistedAC>(() => readAC())
  useEffect(() => {
    const f = () => setSt(readAC())
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    ...st,
    submitReport,
    dismissRefund,
    isBanned: (name: string) => st.bannedNames.some((b) => b.toLowerCase() === name.toLowerCase()),
  }
}
