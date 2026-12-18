import { useEffect, useState } from 'react'
import type { Square } from 'chess.js'
import { spendCoins } from '../store/shop'

export type PaperSlot = 'trail' | 'land' | 'capture' | 'mate'
export type PaperRarity = 'common' | 'rare' | 'epic' | 'legendary'
export type VfxEngineChoice = 'studio' | 'paper'

export interface VfxSourcePrefs {
  move: VfxEngineChoice
  capture: VfxEngineChoice
  mate: VfxEngineChoice
}

const SRC_KEY = 'sketch.vfxSource'
export function getVfxSource(): VfxSourcePrefs {
  try {
    const raw = localStorage.getItem(SRC_KEY)
    if (!raw) return { move: 'studio', capture: 'studio', mate: 'studio' }
    return { move: 'studio', capture: 'studio', mate: 'studio', ...JSON.parse(raw) }
  } catch {
    return { move: 'studio', capture: 'studio', mate: 'studio' }
  }
}

export function setVfxSource(slot: keyof VfxSourcePrefs, engine: VfxEngineChoice) {
  const next = { ...getVfxSource(), [slot]: engine }
  localStorage.setItem(SRC_KEY, JSON.stringify(next))
  notify()
}

export interface PaperFxMeta {
  id: string
  label: string
  cat: string
  rarity: PaperRarity
  price: number
  dur: number
}

export interface PaperMovePayload {
  from: Square
  to: Square
  color: 'w' | 'b'
  piece: string
  captured?: string
  capturedColor?: 'w' | 'b'
  check?: boolean
  king?: Square | null
  mate?: boolean
  winner?: 'w' | 'b'
  castle?: { rook: { from: Square; to: Square } }
  promotion?: boolean
  sprite?: HTMLCanvasElement
  prismatic?: boolean
  loadoutOverride?: Partial<Record<PaperSlot, string>>
  key: number
}

export interface PaperFxInstance {
  play: (id: string, op?: Record<string, unknown>) => unknown
  burst: (id: string, op?: Record<string, unknown>) => unknown
  move: (info: Omit<PaperMovePayload, 'key'>) => void
  gameOver: (tone: 'win' | 'lose' | 'draw', op?: Record<string, unknown>) => void
  setFlipped: (v: boolean) => void
  clear: () => void
  destroy: () => void
  relayout: () => void
}

export interface PaperFXGlobal {
  attach: (el: HTMLElement, opts?: { flipped?: boolean; sound?: boolean; speed?: number; color?: string }) => PaperFxInstance
  list: (cat?: string) => PaperFxMeta[]
  get: (id: string) => PaperFxMeta & { sfx?: string }
  loadout: Record<PaperSlot, string>
  equip: (slot: PaperSlot, id: string) => void
  setLang: (l: string) => void
  allow: ((id: string) => boolean) | null
  registry: Record<string, PaperFxMeta & { sfx?: string }>
}

declare global {
  interface Window {
    PaperFX?: PaperFXGlobal
  }
}

const OWNED_KEY = 'sketch.paperOwned'
const STARTER_PAPER = ['inkLine', 'inkTrail', 'inkRing', 'outlineSquare', 'paperTear', 'mateRip']

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

export function getPaperFX(): PaperFXGlobal | null {
  return typeof window !== 'undefined' && window.PaperFX ? window.PaperFX : null
}

export function getPaperOwned(): string[] {
  const fx = getPaperFX()
  const freeIds = fx ? fx.list().filter((x) => x.price === 0).map((x) => x.id) : []
  let saved: string[] = []
  try {
    const raw = localStorage.getItem(OWNED_KEY)
    if (raw) saved = JSON.parse(raw)
  } catch { /* ignore */ }
  return Array.from(new Set([...STARTER_PAPER, ...freeIds, ...saved]))
}

export function isPaperOwned(id: string): boolean {
  if (id === 'random' || id === 'none') return true
  return getPaperOwned().includes(id)
}

export function syncPaperAllow() {
  const fx = getPaperFX()
  if (fx) fx.allow = (id: string) => isPaperOwned(id)
}

syncPaperAllow()

export function equipPaperFx(slot: PaperSlot, id: string) {
  const fx = getPaperFX()
  if (!fx) return
  if (!isPaperOwned(id)) return
  fx.equip(slot, id)
  if (id !== 'none') {
    if (slot === 'trail' || slot === 'land') setVfxSource('move', 'paper')
    else if (slot === 'capture') setVfxSource('capture', 'paper')
    else if (slot === 'mate') setVfxSource('mate', 'paper')
  }
  notify()
}

export function buyPaperFx(id: string, price: number): boolean {
  const owned = getPaperOwned()
  if (owned.includes(id)) return true
  if (!spendCoins(price)) return false
  try {
    const raw = localStorage.getItem(OWNED_KEY)
    const saved: string[] = raw ? JSON.parse(raw) : []
    localStorage.setItem(OWNED_KEY, JSON.stringify(Array.from(new Set([...saved, id]))))
  } catch { /* ignore */ }
  const fx = getPaperFX()
  const meta = fx?.get(id)
  if (fx && meta && (meta.cat === 'trail' || meta.cat === 'land' || meta.cat === 'capture' || meta.cat === 'mate')) {
    fx.equip(meta.cat as PaperSlot, id)
  }
  syncPaperAllow()
  notify()
  return true
}

export function getPaperLoadout(): Record<PaperSlot, string> {
  const fx = getPaperFX()
  if (fx) return { ...fx.loadout }
  return { trail: 'inkTrail', land: 'outlineSquare', capture: 'paperTear', mate: 'mateRip' }
}

export function usePaperShop() {
  const [, tick] = useState(0)
  useEffect(() => {
    syncPaperAllow()
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    fxAvailable: !!getPaperFX(),
    loadout: getPaperLoadout(),
    vfxSource: getVfxSource(),
    setVfxSource,
    owned: getPaperOwned(),
    list: (cat?: string) => getPaperFX()?.list(cat) ?? [],
    equip: equipPaperFx,
    buy: buyPaperFx,
  }
}
