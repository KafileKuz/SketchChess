import { useEffect, useState } from 'react'
import type { Chess, Move } from 'chess.js'
import type { FxKind } from '../effects/tactics'
import { getEquippedCaptureFx } from '../store/shop'

declare global {
  interface Window {
    PaperSFX?: {
      names: string[]
      readonly enabled: boolean
      readonly volume: number
      unlock: () => unknown
      setEnabled: (v: boolean) => void
      setVolume: (v: number) => void
      play: (name: string) => boolean
    }
  }
}

export type CustomSfxSlot =
  | 'move'
  | 'capture'
  | 'check'
  | 'checkmate'
  | 'finisher'
  | 'castle'
  | 'promote'
  | 'win'
  | 'lose'
  | 'draw'
  | 'brilliant'
  | 'blunder'
  | 'click'

export interface CustomSfxSlotMeta {
  key: CustomSfxSlot
  labelEn: string
  labelTh: string
  descEn: string
  descTh: string
}

export const CUSTOM_SFX_SLOTS: CustomSfxSlotMeta[] = [
  { key: 'move', labelEn: 'Move', labelTh: 'เดินหมาก', descEn: 'Standard piece slide/tap', descTh: 'เสียงเดินหมากปกติ' },
  { key: 'capture', labelEn: 'Capture', labelTh: 'กินหมาก', descEn: 'Piece captured', descTh: 'เสียงกินหมาก' },
  { key: 'check', labelEn: 'Check', labelTh: 'รุก (Check)', descEn: 'King put in check', descTh: 'เสียงเตือนเมื่อโดนรุก' },
  { key: 'checkmate', labelEn: 'Checkmate', labelTh: 'รุกฆาต (Mate)', descEn: 'Checkmate end', descTh: 'เสียงจบเกมเช็คเมท' },
  { key: 'finisher', labelEn: 'Finisher', labelTh: 'ท่าปิดเกม', descEn: 'Piece finisher accent', descTh: 'เสียงท่าปิดเกมเฉพาะหมาก' },
  { key: 'castle', labelEn: 'Castle', labelTh: 'เข้าป้อม (Castle)', descEn: 'King + Rook castling', descTh: 'เสียงเข้าป้อม' },
  { key: 'promote', labelEn: 'Promote', labelTh: 'เลื่อนขั้น (Promote)', descEn: 'Pawn promotion', descTh: 'เสียงโปรโมตเบี้ย' },
  { key: 'win', labelEn: 'Win', labelTh: 'ชนะ (Win)', descEn: 'Victory cue', descTh: 'เสียงเมื่อชนะเกม' },
  { key: 'lose', labelEn: 'Lose', labelTh: 'แพ้ (Lose)', descEn: 'Defeat cue', descTh: 'เสียงเมื่อแพ้เกม' },
  { key: 'draw', labelEn: 'Draw', labelTh: 'เสมอ (Draw)', descEn: 'Draw cue', descTh: 'เสียงเมื่อเสมอ' },
  { key: 'brilliant', labelEn: 'Brilliant', labelTh: 'ตาเดินยอดเยี่ยม (!!)', descEn: 'Brilliant move cue', descTh: 'เสียงป้าย Brilliant' },
  { key: 'blunder', labelEn: 'Blunder', labelTh: 'ตาเดินพลาด (??)', descEn: 'Blunder move cue', descTh: 'เสียงป้าย Blunder' },
  { key: 'click', labelEn: 'UI Click', labelTh: 'คลิกปุ่ม', descEn: 'Navigation & buttons', descTh: 'เสียงคลิกปุ่มทั่วไป' },
]

// Sound settings helpers
let ctx: AudioContext | null = null
export const isSoundEnabled = () => localStorage.getItem('mis.sound') !== 'false' && localStorage.getItem('paper.sound') !== 'false'
export const isUiSoundEnabled = () => isSoundEnabled() && localStorage.getItem('mis.uiSounds') !== 'false'
export const getVolume = (): number => {
  try {
    const raw = localStorage.getItem('mis.volume')
    if (raw != null) {
      const v = JSON.parse(raw)
      if (typeof v === 'number') return Math.max(0, Math.min(1, v))
    }
  } catch { /* ignore */ }
  return window.PaperSFX?.volume ?? 0.75
}

export function setSoundEnabled(v: boolean) {
  localStorage.setItem('mis.sound', JSON.stringify(v))
  localStorage.setItem('paper.sound', JSON.stringify(v))
  window.PaperSFX?.setEnabled(v)
}

export function setVolume(v: number) {
  const clamped = Math.max(0, Math.min(1, v))
  localStorage.setItem('mis.volume', JSON.stringify(clamped))
  window.PaperSFX?.setVolume(clamped)
}

if (typeof window !== 'undefined' && window.PaperSFX) {
  window.PaperSFX.setEnabled(isSoundEnabled())
  window.PaperSFX.setVolume(getVolume())
}

const getCtx = (): AudioContext => {
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => { /* ignore */ })
  }
  return ctx
}

/* ================= Custom Audio Pack (IndexedDB + public/sfx/manifest.json) ================= */
const DB_NAME = 'sketchchess-custom-sfx'
const STORE_NAME = 'clips'

interface StoredClip {
  slot: CustomSfxSlot
  name: string
  type: string
  data: ArrayBuffer
}

const userBuffers = new Map<string, AudioBuffer>()
const userNames = new Map<string, string>()
const staticBuffers = new Map<string, AudioBuffer>()
const staticNames = new Map<string, string>()
const sfxSubs = new Set<() => void>()
let initStarted = false

const notifySfx = () => sfxSubs.forEach((fn) => fn())

function openSfxDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slot' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function decodeBytes(buf: ArrayBuffer): Promise<AudioBuffer> {
  const c = getCtx()
  const copy = buf.slice(0)
  return await c.decodeAudioData(copy)
}

async function loadAllUserClips() {
  if (typeof indexedDB === 'undefined') return
  try {
    const db = await openSfxDb()
    const items = await new Promise<StoredClip[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve((req.result || []) as StoredClip[])
      req.onerror = () => reject(req.error)
    })
    db.close()
    for (const item of items) {
      userNames.set(item.slot, item.name)
      try {
        const decoded = await decodeBytes(item.data)
        userBuffers.set(item.slot, decoded)
      } catch {
        // Keep filename visible even if decoding is deferred until gesture
      }
    }
    if (items.length) notifySfx()
  } catch { /* IndexedDB unavailable */ }
}

async function loadStaticManifest() {
  if (typeof fetch === 'undefined') return
  try {
    const res = await fetch('/sfx/manifest.json', { cache: 'no-cache' })
    if (!res.ok) return
    const manifest = (await res.json()) as Record<string, string>
    if (!manifest || typeof manifest !== 'object') return
    const entries = Object.entries(manifest)
    await Promise.all(entries.map(async ([slot, filename]) => {
      if (typeof filename !== 'string' || !filename.trim()) return
      try {
        const audioRes = await fetch(`/sfx/${filename.replace(/^\/+/, '')}`)
        if (!audioRes.ok) return
        const ab = await audioRes.arrayBuffer()
        const decoded = await decodeBytes(ab)
        staticBuffers.set(slot, decoded)
        staticNames.set(slot, filename)
      } catch { /* skip broken optional file */ }
    }))
    if (entries.length) notifySfx()
  } catch { /* no manifest configured */ }
}

export function ensureCustomSfxLoaded() {
  if (initStarted || typeof window === 'undefined') return
  initStarted = true
  void loadAllUserClips()
  void loadStaticManifest()
}

if (typeof window !== 'undefined') {
  ensureCustomSfxLoaded()
}

function playBuffer(buf: AudioBuffer, gainScale = 1): boolean {
  if (!isSoundEnabled()) return false
  try {
    const c = getCtx()
    const src = c.createBufferSource()
    src.buffer = buf
    const gn = c.createGain()
    gn.gain.value = Math.max(0, Math.min(1, getVolume() * gainScale))
    src.connect(gn).connect(c.destination)
    src.start(0)
    return true
  } catch {
    return false
  }
}

export function playCustomSlot(slot: string, gainScale = 1): boolean {
  if (!isSoundEnabled()) return false
  const uBuf = userBuffers.get(slot)
  if (uBuf) return playBuffer(uBuf, gainScale)
  const sBuf = staticBuffers.get(slot)
  if (sBuf) return playBuffer(sBuf, gainScale)
  return false
}

export async function saveCustomSfx(slot: CustomSfxSlot, file: File): Promise<void> {
  const data = await file.arrayBuffer()
  const decoded = await decodeBytes(data)
  const db = await openSfxDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({ slot, name: file.name, type: file.type, data } satisfies StoredClip)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
  userBuffers.set(slot, decoded)
  userNames.set(slot, file.name)
  notifySfx()
}

export async function removeCustomSfx(slot: CustomSfxSlot): Promise<void> {
  userBuffers.delete(slot)
  userNames.delete(slot)
  if (typeof indexedDB !== 'undefined') {
    const db = await openSfxDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(slot)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  }
  notifySfx()
}

export async function clearAllCustomSfx(): Promise<void> {
  userBuffers.clear()
  userNames.clear()
  if (typeof indexedDB !== 'undefined') {
    const db = await openSfxDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  }
  notifySfx()
}

export function getCustomSfxList(): Record<string, { name: string; source: 'upload' | 'manifest' }> {
  const out: Record<string, { name: string; source: 'upload' | 'manifest' }> = {}
  staticNames.forEach((name, slot) => { out[slot] = { name, source: 'manifest' } })
  userNames.forEach((name, slot) => { out[slot] = { name, source: 'upload' } })
  return out
}

export function useCustomSfx() {
  const [, tick] = useState(0)
  useEffect(() => {
    ensureCustomSfxLoaded()
    const fn = () => tick((n) => n + 1)
    sfxSubs.add(fn)
    return () => { sfxSubs.delete(fn) }
  }, [])
  return {
    list: getCustomSfxList(),
    save: saveCustomSfx,
    remove: removeCustomSfx,
    clearAll: clearAllCustomSfx,
  }
}

/* ================= Clean Warm Acoustic Fallbacks ================= */
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0, endFreq = freq * 0.55) {
  if (!isSoundEnabled()) return
  try {
    const v = vol * getVolume()
    if (v <= 0) return
    const c = getCtx(), t = c.currentTime + delay
    const o = c.createOscillator(), gn = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.linearRampToValueAtTime(Math.max(0.001, v),t+.002)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(gn).connect(c.destination); o.start(t); o.stop(t + dur)
  } catch { /* audio unavailable */ }
}

function noise(dur: number, freqStart: number, freqEnd: number, q = 1.2, vol = 0.16, delay = 0) {
  if (!isSoundEnabled()) return
  try {
    const v = vol * getVolume()
    if (v <= 0) return
    const c = getCtx(), t = c.currentTime + delay
    const len = Math.max(1, Math.floor(c.sampleRate * dur))
    const buf = c.createBuffer(1, len, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1

    const src = c.createBufferSource(); src.buffer = buf
    const filt = c.createBiquadFilter(); filt.type = 'bandpass'; filt.Q.value = q
    filt.frequency.setValueAtTime(freqStart, t)
    filt.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t + dur)

    const gn = c.createGain()
    gn.gain.setValueAtTime(0.0001, t)
    gn.gain.linearRampToValueAtTime(Math.max(0.001, v),t+.002)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)

    src.connect(filt).connect(gn).connect(c.destination)
    src.start(t); src.stop(t + dur)
  } catch { /* audio unavailable */ }
}

function playPaper(name: string, fallback?: () => void) {
  if (!isSoundEnabled()) return
  if (playCustomSlot(name)) return
  if (window.PaperSFX) {
    window.PaperSFX.setEnabled(true)
    window.PaperSFX.setVolume(getVolume())
    if (window.PaperSFX.play(name)) return
  }
  fallback?.()
}

const resonance:Record<string,number>={p:318,n:245,b:270,r:183,q:214,k:160}
export const playMove = (piece='n') => {
  if (playCustomSlot('move')) return
  const hz=(resonance[piece]||225)*(.986+.028*Math.random())
  noise(.053,1750,580,1.3,.046)
  knock(hz,.027,.115)
  tone(hz*.67,.092,'sine',.043,.032,hz*.57)
}

export const playCapture = () => {
  if (playCustomSlot('capture')) return
  noise(.122,3100,490,1.3,.061,.014)
  knock(306,0,.09)
  knock(157,.049,.19)
  noise(.086,1750,480,1,.1)
}

export const playCaptureRip = () => {
  if (playCustomSlot('capture')) return
  playPaper('tear', playCapture)
}

export const playScissors = () => {
  if (playCustomSlot('capture')) return
  playPaper('scissors', playCapture)
}

export const playEraser = () => {
  if (playCustomSlot('capture')) return
  playPaper('eraser', playCapture)
}

export const playStamp = () => {
  if (playCustomSlot('capture')) return
  playPaper('stamp', () => {
    tone(115, 0.11, 'sine', 0.24, 0, 52)
    noise(0.05, 850, 380, 1.0, 0.12, 0)
  })
}

export const playBurn = () => playPaper('burn', () => noise(0.38, 1000, 450, 1.1, 0.14))
export const playCrumple = () => playPaper('crumple', () => noise(0.24, 1400, 3600, 1.3, 0.16))

export const playCastle = () => {
  if (playCustomSlot('castle')) return
  knock(166,0,.13);noise(.12,2100,500,1.2,.07);knock(212,.118,.13)
}

export const playCheck = () => {
  if (playCustomSlot('check')) return
  knock(230,0,.13)
  noise(.092,1120,4300,2.2,.04,.01)
  tone(1172,.26,'sine',.064,.044,1168)
}

export const playPromote = () => {
  if (playCustomSlot('promote')) return
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, 'sine', 0.13, i * 0.06, f * 1.003))
}

function knock(hz:number, t:number, gain:number) {
  tone(hz,.114,'sine',gain,t,hz*.88)
  tone(hz*2.76,.056,'sine',gain*.43,t,hz*2.5)
  noise(.024,2800,950,1.35,gain*.67,t)
}
function metal() {
  tone(1351,.34,'sine',.048,.17,1349)
  tone(2124,.24,'sine',.024,.175,2119)
}
export const playPrismatic = () => {
  if (playCustomSlot('finisher')) return
  knock(190,0,.14); metal()
}
export function playStroke(piece:string,foil=false){
  if (localStorage.getItem('mis.mateSound') === 'paper') { playPaperRip(); return }
  if (!isSoundEnabled() || !getVolume() || playCustomSlot('checkmate') || playCustomSlot('finisher')) return
  // Weight, surface and spacing follow the pen marks. One accent per ending.
  if(piece==='n'){ knock(325,0,.13); knock(193,.115,.18) }
  else if(piece==='r'){ knock(155,0,.21); noise(.18,925,240,1.6,.1,.042); knock(119,.19,.12) }
  else if(piece==='b'){ noise(.27,3200,670,1.4,.15); knock(273,.155,.14) }
  else if(piece==='p'){ knock(354,0,.14); noise(.1,870,2250,2,.09,.077) }
  else { knock(194,0,.18); noise(.22,2350,600,1.7,.088,.05); tone(844,.41,'sine',.059,.12,841) }
  if (foil) metal()
}

export const playFinisherSfx = () => {
  if (playCustomSlot('finisher')) return
  if (playCustomSlot('checkmate')) return
  playPaper('fRadiance', () => {
    [392, 493.88, 587.33, 783.99].forEach((f, i) => tone(f, 0.42, 'sine', 0.11, i * 0.07, f))
  })
}

export const playPaperRip = () => {
  if (playCustomSlot('checkmate')) return
  playPaper('checkmate', () => {
    tone(140, 0.12, 'sine', 0.24, 0, 62)
    ;[392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.45, 'sine', 0.11, 0.08 + i * 0.09, f))
  })
}

export const playSniper = () => {
  if (playCustomSlot('finisher')) return
  // Clean crisp acoustic snap (no sawtooth laser whine)
  tone(220, 0.055, 'sine', 0.22, 0, 88)
  noise(0.08, 1900, 480, 1.1, 0.18, 0.04)
  tone(587.33, 0.24, 'sine', 0.1, 0.16, 587.33)
}

export const playTactic = () => playPaper('great', () => {
  tone(523.25, 0.16, 'sine', 0.13, 0, 523.25)
  tone(783.99, 0.22, 'sine', 0.12, 0.07, 783.99)
})

export const playBrilliant = () => {
  if (playCustomSlot('brilliant')) return
  playPaper('brilliant', () => {
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => tone(f, 0.26, 'sine', 0.12, i * 0.06, f))
  })
}

export const playBlunder = () => {
  if (playCustomSlot('blunder')) return
  tone(220, 0.16, 'triangle', 0.12, 0, 165)
  tone(174.61, 0.22, 'sine', 0.11, 0.1, 130.81)
}

export const playCoin = () => playPaper('coin', () => {
  tone(1046.5, 0.1, 'sine', 0.11, 0, 1046.5)
  tone(1318.5, 0.18, 'sine', 0.11, 0.06, 1318.5)
})

export const playWin = () => { if (!playCustomSlot('win')) playPaper('win', () => playBrilliant()) }
export const playLose = () => { if (!playCustomSlot('lose')) playPaper('lose', () => playBlunder()) }
export const playDraw = () => { if (!playCustomSlot('draw')) playPaper('draw', () => playMove()) }
let lastTap=-100
export const playClick = () => {
  if(!isUiSoundEnabled() || performance.now()-lastTap<70)return
  lastTap=performance.now()
  if(!playCustomSlot('click')){noise(.039,3200,950,1.6,.042);knock(465,.008,.035)}
}
export const playPage = () => { if (isUiSoundEnabled()) playPaper('page') }
export const playEquip = () => playPaper('equip', () => playStamp())
export const playBuy = () => playPaper('buy', () => playCoin())
export const playError = () => playPaper('error', () => playBlunder())
export const playWelcome = () => playPaper('welcome', () => playBrilliant())

const PAPER_SFX_SLOT_ALIAS: Record<string, CustomSfxSlot> = {
  move: 'move',
  moveSoft: 'move',
  capture: 'capture',
  proCapture: 'capture',
  tear: 'capture',
  tearH: 'capture',
  tearDiag: 'capture',
  crumple: 'capture',
  scratchOut: 'capture',
  burn: 'capture',
  scissors: 'capture',
  splat: 'capture',
  eraser: 'capture',
  shatter: 'capture',
  check: 'check',
  checkmate: 'checkmate',
  proMate: 'checkmate',
  matePrism: 'checkmate',
  proFin: 'finisher',
  fSniper: 'finisher',
  fRadiance: 'finisher',
  fSiege: 'finisher',
  fStomp: 'finisher',
  fSlayer: 'finisher',
  fPhantom: 'finisher',
  fCurtain: 'finisher',
  castle: 'castle',
  promote: 'promote',
  win: 'win',
  lose: 'lose',
  draw: 'draw',
  brilliant: 'brilliant',
  blunder: 'blunder',
  click: 'click',
}

export const playByName = (name: string) => {
  const slot = PAPER_SFX_SLOT_ALIAS[name]
  if (slot && playCustomSlot(slot)) return
  playPaper(name)
}

const PAPER_CAP_SFX: Record<string, string> = {
  proLift: 'proCapture',
  proFold: 'proCapture',
  proSlip: 'proCapture',
  proInk: 'proCapture',
  paperTear: 'tear',
  paperTearH: 'tearH',
  paperTearDiag: 'tearDiag',
  paperCrumple: 'crumple',
  scratchOut: 'scratchOut',
  paperBurn: 'burn',
  scissorCut: 'scissors',
  inkSplat: 'splat',
  eraserWipe: 'eraser',
  prismShatter: 'shatter',
}

export function sfx(mv: Move, g: Chess, fxKind?: FxKind, striker?:string, foil=false) {
  if (!isSoundEnabled()) return
  if (g.isCheckmate()) { playStroke(striker ?? mv.promotion ?? mv.piece, foil); return }
  if (fxKind === 'sniper') { playSniper(); return }
  if (fxKind && ['fork', 'royalfork', 'pin', 'skewer', 'doublecheck'].includes(fxKind)) { playTactic(); return }
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) { playCastle(); return }
  if (mv.promotion) { playPromote(); return }
  if (g.inCheck()) { playCheck(); return }
  if (mv.captured) {
    if (playCustomSlot('capture')) return
    const paperCap = window.PaperFX?.loadout?.capture
    if (paperCap && paperCap !== 'none' && PAPER_CAP_SFX[paperCap]) {
      playPaper(PAPER_CAP_SFX[paperCap], playCapture)
      return
    }
    const capFx = getEquippedCaptureFx()
    if (capFx === 'cap_paper_rip') playCaptureRip()
    else if (capFx === 'cap_scissors') playScissors()
    else if (capFx === 'cap_eraser') playEraser()
    else if (capFx === 'cap_stamp_out') playStamp()
    else playCapture()
    return
  }
  playMove(mv.piece)
}

export const ding = (good: boolean) => good
  ? playPaper('best', () => [659.25, 880].forEach((f, i) => tone(f, 0.16, 'sine', 0.12, i * 0.08, f)))
  : playBlunder()
