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

// Synthesised Web Audio API sound engine powered by PaperSFX v1 + custom sniper crack fallback.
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
  window.PaperSFX?.setEnabled(v)
}

export function setVolume(v: number) {
  const clamped = Math.max(0, Math.min(1, v))
  localStorage.setItem('mis.volume', JSON.stringify(clamped))
  window.PaperSFX?.setVolume(clamped)
}

// Sync initial state on module load
if (typeof window !== 'undefined' && window.PaperSFX) {
  window.PaperSFX.setEnabled(isSoundEnabled())
  window.PaperSFX.setVolume(getVolume())
}

const getCtx = () => (ctx ??= new AudioContext())

function tone(freq: number, dur: number, type: OscillatorType = 'triangle', vol = 0.25, delay = 0, endFreq = freq * 0.5) {
  if (!isSoundEnabled()) return
  try {
    const v = vol * getVolume()
    const c = getCtx(), t = c.currentTime + delay
    const o = c.createOscillator(), gn = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
    gn.gain.setValueAtTime(Math.max(0.001, v), t)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(gn).connect(c.destination); o.start(t); o.stop(t + dur)
  } catch { /* audio unavailable */ }
}

function noise(dur: number, freqStart: number, freqEnd: number, q = 1.5, vol = 0.25, delay = 0) {
  if (!isSoundEnabled()) return
  try {
    const v = vol * getVolume()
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
    gn.gain.setValueAtTime(Math.max(0.001, v), t)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)

    src.connect(filt).connect(gn).connect(c.destination)
    src.start(t); src.stop(t + dur)
  } catch { /* audio unavailable */ }
}

function playPaper(name: string, fallback?: () => void) {
  if (!isSoundEnabled()) return
  if (window.PaperSFX) {
    window.PaperSFX.setEnabled(true)
    window.PaperSFX.setVolume(getVolume())
    if (window.PaperSFX.play(name)) return
  }
  fallback?.()
}

// Acoustic physical-modeled wood & paper audio engine — warm resonance, crisp felt taps, paper tears & chimes.
export const playMove = () => {
  tone(165, 0.048, 'sine', 0.28, 0, 88)
  tone(330, 0.024, 'triangle', 0.09, 0, 190)
  noise(0.022, 950, 480, 0.9, 0.05)
}

export const playCapture = () => {
  tone(140, 0.085, 'triangle', 0.3, 0, 58)
  tone(280, 0.04, 'sine', 0.14, 0, 120)
  noise(0.075, 1300, 420, 1.0, 0.15)
}

export const playCaptureRip = () => playPaper('tear', () => {
  noise(0.14, 1100, 2600, 2.0, 0.28, 0)
  tone(150, 0.14, 'triangle', 0.24, 0.01, 70)
})

export const playScissors = () => playPaper('scissors', () => {
  noise(0.06, 3200, 4800, 2.6, 0.22, 0)
  noise(0.06, 3400, 5000, 2.6, 0.22, 0.07)
})

export const playEraser = () => playPaper('eraser', () => {
  noise(0.09, 600, 1100, 1.1, 0.2, 0)
  noise(0.09, 700, 1200, 1.1, 0.18, 0.08)
})

export const playStamp = () => playPaper('stamp', () => {
  tone(110, 0.12, 'triangle', 0.34, 0, 50)
  noise(0.06, 900, 400, 1.0, 0.2, 0)
})

export const playBurn = () => playPaper('burn', () => noise(0.45, 900, 2400, 1.2, 0.2))
export const playCrumple = () => playPaper('crumple', () => noise(0.28, 1500, 4500, 1.6, 0.24))

export const playCastle = () => playPaper('castle', () => {
  playMove()
  setTimeout(playMove, 95)
})

export const playCheck = () => {
  tone(587, 0.11, 'sine', 0.18, 0, 440)
  tone(880, 0.18, 'triangle', 0.15, 0.045, 784)
}

export const playPromote = () => {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.22, 'sine', 0.18, i * 0.06, f * 1.005))
}

export const playPrismatic = () => {
  [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
    tone(f, 0.42, 'sine', 0.16, i * 0.055, f * 1.01)
    tone(f * 1.5, 0.28, 'triangle', 0.07, i * 0.055 + 0.02, f * 1.49)
  })
}

export const playPaperRip = () => playPaper('checkmate', () => {
  noise(0.18, 900, 2200, 2.2, 0.34, 0)
  noise(0.18, 1200, 2800, 2.0, 0.32, 0.14)
  noise(0.16, 1500, 3200, 1.8, 0.24, 0.28)
  tone(130, 0.42, 'triangle', 0.32, 0.05, 42)
})

export const playSniper = () => {
  tone(1450, 0.08, 'sine', 0.12, 0, 1900)
  noise(0.14, 3000, 350, 0.9, 0.32, 0.16)
  tone(180, 0.16, 'sawtooth', 0.14, 0.16, 55)
}

export const playTactic = () => playPaper('great', () => {
  tone(523, 0.16, 'triangle', 0.2, 0, 520)
  tone(784, 0.22, 'sine', 0.18, 0.07, 780)
})

export const playBrilliant = () => playPaper('brilliant', () => {
  [659, 830, 988, 1318].forEach((f, i) => tone(f, 0.24, 'sine', 0.17, i * 0.06, f * 1.01))
})

export const playBlunder = () => {
  tone(220, 0.14, 'triangle', 0.17, 0, 165)
  tone(165, 0.22, 'sine', 0.16, 0.11, 110)
}

export const playCoin = () => playPaper('coin', () => {
  tone(1318, 0.09, 'sine', 0.16, 0, 1318)
  tone(1760, 0.2, 'sine', 0.16, 0.07, 1760)
})

export const playWin = () => playPaper('win', () => playBrilliant())
export const playLose = () => playPaper('lose', () => playBlunder())
export const playDraw = () => playPaper('draw', () => playMove())
export const playClick = () => { if (isUiSoundEnabled()) playPaper('click') }
export const playPage = () => { if (isUiSoundEnabled()) playPaper('page') }
export const playEquip = () => playPaper('equip', () => playStamp())
export const playBuy = () => playPaper('buy', () => playCoin())
export const playError = () => playPaper('error', () => playBlunder())
export const playWelcome = () => playPaper('welcome', () => playBrilliant())
export const playByName = (name: string) => playPaper(name)

const PAPER_CAP_SFX: Record<string, string> = {
  paperTear: 'tear',
  paperTearH: 'tearH',
  paperTearDiag: 'tearDiag',
  paperCrumple: 'crumple',
  scratchOut: 'scratchOut',
  paperBurn: 'burn',
  scissorCut: 'scissors',
  inkSplat: 'splat',
  eraserWipe: 'eraser',
}

export function sfx(mv: Move, g: Chess, fxKind?: FxKind) {
  if (!isSoundEnabled()) return
  if (g.isCheckmate()) { playPaperRip(); return }
  if (fxKind === 'sniper') { playSniper(); return }
  if (fxKind && ['fork', 'royalfork', 'pin', 'skewer', 'doublecheck'].includes(fxKind)) { playTactic(); return }
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) { playCastle(); return }
  if (mv.promotion) { playPromote(); return }
  if (g.inCheck()) { playCheck(); return }
  if (mv.captured) {
    const paperCap = window.PaperFX?.loadout?.capture
    if (paperCap && paperCap !== 'none' && PAPER_CAP_SFX[paperCap]) {
      playPaper(PAPER_CAP_SFX[paperCap], playCaptureRip)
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
  playMove()
}

export const ding = (good: boolean) => good
  ? playPaper('best', () => [659, 880].forEach((f, i) => tone(f, 0.18, 'sine', 0.18, i * 0.08, f)))
  : playBlunder()
