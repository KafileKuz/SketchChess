import { useEffect, useState } from 'react'
import type { MoveClass } from '../engine/stockfish'

export interface EloGameRecord {
  ts: number
  rating: number
  delta: number
  result: 'win' | 'loss' | 'draw'
  opponentElo: number
  accuracy: number
  blunders: number
  moves: number
}

export interface EloState {
  rating: number
  gamesPlayed: number
  provisional: boolean
  peakRating: number
  wins: number
  losses: number
  draws: number
  history: EloGameRecord[]
}

export interface RankTier {
  code: string
  nameEn: string
  nameTh: string
  color: string
  bg: string
  minElo: number
  isHighElo: boolean
}

export const BOT_ELOS = [200, 450, 750, 1050, 1350, 1650, 2000, 2500] as const

const KEY = 'sketch.elo'
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const defaultElo = (): EloState => ({
  rating: 1000,
  gamesPlayed: 0,
  provisional: true,
  peakRating: 1000,
  wins: 0,
  losses: 0,
  draws: 0,
  history: [],
})

export function getEloState(): EloState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultElo()
    const parsed = JSON.parse(raw) as Partial<EloState>
    if (typeof parsed.rating !== 'number') return defaultElo()
    return {
      rating: Math.max(100, Math.min(3000, Math.round(parsed.rating))),
      gamesPlayed: parsed.gamesPlayed ?? 0,
      provisional: parsed.provisional ?? (parsed.gamesPlayed ?? 0) < 10,
      peakRating: parsed.peakRating ?? parsed.rating,
      wins: parsed.wins ?? 0,
      losses: parsed.losses ?? 0,
      draws: parsed.draws ?? 0,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    }
  } catch {
    return defaultElo()
  }
}

function saveEloState(st: EloState) {
  localStorage.setItem(KEY, JSON.stringify(st))
  localStorage.setItem('mis.rating', JSON.stringify(st.rating))
  notify()
}

export function formatElo(st: Pick<EloState, 'rating' | 'provisional'>): string {
  return `${st.rating}${st.provisional ? '?' : ''}`
}

export function getRankTier(rating: number, provisional = false): RankTier {
  if (provisional && rating === 1000) {
    return { code: 'CAL', nameEn: 'Placement (10 Games)', nameTh: 'กำลังวัดระดับ (10 เกม)', color: '#5b5650', bg: '#efe5cf', minElo: 100, isHighElo: false }
  }
  if (rating < 800) return { code: 'E', nameEn: 'Class E', nameTh: 'Class E (เริ่มต้น)', color: '#6e655c', bg: '#ebe4d6', minElo: 100, isHighElo: false }
  if (rating < 1000) return { code: 'D', nameEn: 'Class D', nameTh: 'Class D', color: '#5a7d4f', bg: '#e3edd9', minElo: 800, isHighElo: false }
  if (rating < 1200) return { code: 'C', nameEn: 'Class C', nameTh: 'Class C', color: '#3f7d4e', bg: '#dff0e4', minElo: 1000, isHighElo: false }
  if (rating < 1400) return { code: 'B', nameEn: 'Class B', nameTh: 'Class B', color: '#2f8f8a', bg: '#dff3f1', minElo: 1200, isHighElo: false }
  if (rating < 1600) return { code: 'A', nameEn: 'Class A', nameTh: 'Class A', color: '#2f5d9a', bg: '#dce7f5', minElo: 1400, isHighElo: false }
  if (rating < 1800) return { code: 'EXP', nameEn: 'Expert', nameTh: 'Expert (ผู้เชี่ยวชาญ)', color: '#4e4c9a', bg: '#e5e5f6', minElo: 1600, isHighElo: false }
  if (rating < 2000) return { code: 'CM', nameEn: 'Candidate Master', nameTh: 'Candidate Master (CM)', color: '#7a3380', bg: '#f2e0f5', minElo: 1800, isHighElo: true }
  if (rating < 2200) return { code: 'NM', nameEn: 'National Master', nameTh: 'National Master (NM)', color: '#a85f10', bg: '#faeccf', minElo: 2000, isHighElo: true }
  if (rating < 2300) return { code: 'FM', nameEn: 'FIDE Master', nameTh: 'FIDE Master (FM)', color: '#c45d12', bg: '#fdebd9', minElo: 2200, isHighElo: true }
  if (rating < 2400) return { code: 'IM', nameEn: 'International Master', nameTh: 'International Master (IM)', color: '#c0452f', bg: '#fae0db', minElo: 2300, isHighElo: true }
  return { code: 'GM', nameEn: 'Grandmaster', nameTh: 'Grandmaster (GM)', color: '#9c7008', bg: '#fdf2c5', minElo: 2400, isHighElo: true }
}

const GOOD_SET = new Set<MoveClass>(['brilliant', 'great', 'best', 'good', 'book'])

export function recordGameResult(params: {
  result: 'win' | 'loss' | 'draw'
  opponentElo: number
  classes: (MoveClass | undefined)[]
  totalPlayerMoves: number
}): { nextState: EloState; delta: number; accuracy: number; blunders: number } {
  const cur = getEloState()
  const evaluated = params.classes.filter((c): c is MoveClass => !!c)
  const blunders = evaluated.filter((c) => c === 'blunder').length
  const mistakes = evaluated.filter((c) => c === 'mistake').length
  const inaccuracies = evaluated.filter((c) => c === 'inaccuracy').length
  const good = evaluated.filter((c) => GOOD_SET.has(c)).length

  const denom = Math.max(1, evaluated.length)
  const accuracy = evaluated.length
    ? Math.max(5, Math.min(100, Math.round(((good + inaccuracies * 0.55 + mistakes * 0.2) / denom) * 100)))
    : (params.result === 'win' ? 78 : params.result === 'draw' ? 62 : 42)

  const moveDenom = Math.max(1, params.totalPlayerMoves, evaluated.length)
  const blunderRatio = (blunders + mistakes * 0.5) / moveDenom

  const expected = 1 / (1 + Math.pow(10, (params.opponentElo - cur.rating) / 400))
  const score = params.result === 'win' ? 1 : params.result === 'draw' ? 0.5 : 0

  let delta: number
  if (cur.gamesPlayed < 10) {
    // High-K 10-game placement calibration
    const k = 180 - cur.gamesPlayed * 10
    delta = Math.round(k * (score - expected))

    // Strong play bonus climbs quickly toward real high Elo
    if (params.result === 'win' && accuracy >= 78) {
      delta += Math.round((accuracy - 70) * 3)
    }
    // Severe blunder penalty during placement can push beginners all the way toward 100
    if (params.result === 'loss' && blunderRatio >= 0.45) {
      delta -= Math.round(blunderRatio * 340)
    } else if (params.result === 'loss' && blunders >= 4) {
      delta -= blunders * 25
    }
  } else {
    // Settled Elo: ~ +/- 8-10 points for even matches
    delta = Math.round(18 * (score - expected))
    if (params.result === 'win' && accuracy >= 85) delta = Math.max(delta, 9) + 1
    else if (params.result === 'loss' && accuracy >= 85) delta = Math.min(-4, delta + 2)
    else if (params.result === 'win' && delta < 4) delta = 4
    else if (params.result === 'loss' && delta > -4) delta = -4
  }

  const nextRating = Math.max(100, Math.min(3000, cur.rating + delta))
  const actualDelta = nextRating - cur.rating
  const nextGames = cur.gamesPlayed + 1

  const rec: EloGameRecord = {
    ts: Date.now(),
    rating: nextRating,
    delta: actualDelta,
    result: params.result,
    opponentElo: params.opponentElo,
    accuracy,
    blunders,
    moves: params.totalPlayerMoves,
  }

  const nextState: EloState = {
    rating: nextRating,
    gamesPlayed: nextGames,
    provisional: nextGames < 10,
    peakRating: Math.max(cur.peakRating, nextRating),
    wins: cur.wins + (params.result === 'win' ? 1 : 0),
    losses: cur.losses + (params.result === 'loss' ? 1 : 0),
    draws: cur.draws + (params.result === 'draw' ? 1 : 0),
    history: [...cur.history.slice(-29), rec],
  }

  saveEloState(nextState)
  return { nextState, delta: actualDelta, accuracy, blunders }
}

export function refundElo(points: number): EloState {
  const cur = getEloState()
  const add = Math.max(1, Math.round(points))
  const nextRating = Math.min(3000, cur.rating + add)
  const nextState: EloState = {
    ...cur,
    rating: nextRating,
    peakRating: Math.max(cur.peakRating, nextRating),
    history: [
      ...cur.history.slice(-29),
      { ts: Date.now(), rating: nextRating, delta: add, result: 'win', opponentElo: cur.rating, accuracy: 100, blunders: 0, moves: 0 },
    ],
  }
  saveEloState(nextState)
  return nextState
}

export function resetCalibration() {
  saveEloState(defaultElo())
}

export function useElo() {
  const [state, setState] = useState<EloState>(() => getEloState())
  useEffect(() => {
    const f = () => setState(getEloState())
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    ...state,
    formatted: formatElo(state),
    tier: getRankTier(state.rating, state.provisional),
    recordGameResult,
    resetCalibration,
  }
}
