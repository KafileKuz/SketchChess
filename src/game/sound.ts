import type { Chess, Move } from 'chess.js'
import type { FxKind } from '../effects/tactics'
import { getEquippedCaptureFx } from '../store/shop'

// Synthesised Web Audio API sound engine — paper, wood, tearing, sniper crack, and chimes.
let ctx: AudioContext | null = null
const enabled = () => localStorage.getItem('mis.sound') !== 'false' && localStorage.getItem('paper.sound') !== 'false'
const getCtx = () => (ctx ??= new AudioContext())

function tone(freq: number, dur: number, type: OscillatorType = 'triangle', vol = 0.25, delay = 0, endFreq = freq * 0.5) {
  if (!enabled()) return
  try {
    const c = getCtx(), t = c.currentTime + delay
    const o = c.createOscillator(), gn = c.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur)
    gn.gain.setValueAtTime(vol, t)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)
    o.connect(gn).connect(c.destination); o.start(t); o.stop(t + dur)
  } catch { /* audio unavailable */ }
}

function noise(dur: number, freqStart: number, freqEnd: number, q = 1.5, vol = 0.25, delay = 0) {
  if (!enabled()) return
  try {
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
    gn.gain.setValueAtTime(vol, t)
    gn.gain.exponentialRampToValueAtTime(0.001, t + dur)

    src.connect(filt).connect(gn).connect(c.destination)
    src.start(t); src.stop(t + dur)
  } catch { /* audio unavailable */ }
}

export const playMove = () => {
  tone(310, 0.065, 'triangle', 0.28, 0, 140)
  noise(0.045, 1800, 900, 1.2, 0.08)
}

export const playCapture = () => {
  tone(200, 0.1, 'square', 0.16, 0, 80)
  tone(135, 0.15, 'triangle', 0.26, 0.015, 65)
  noise(0.11, 2400, 600, 1.4, 0.22)
}

export const playCaptureRip = () => {
  // Crisp short paper-tear sound on captures
  noise(0.14, 1100, 2600, 2.0, 0.28, 0)
  tone(150, 0.14, 'triangle', 0.24, 0.01, 70)
}

export const playScissors = () => {
  noise(0.06, 3200, 4800, 2.6, 0.22, 0)
  noise(0.06, 3400, 5000, 2.6, 0.22, 0.07)
}

export const playEraser = () => {
  noise(0.09, 600, 1100, 1.1, 0.2, 0)
  noise(0.09, 700, 1200, 1.1, 0.18, 0.08)
}

export const playStamp = () => {
  tone(110, 0.12, 'triangle', 0.34, 0, 50)
  noise(0.06, 900, 400, 1.0, 0.2, 0)
}

export const playCastle = () => {
  playMove()
  setTimeout(playMove, 95)
}

export const playCheck = () => {
  tone(880, 0.12, 'square', 0.11, 0, 620)
  tone(660, 0.2, 'triangle', 0.22, 0.04, 330)
}

export const playPromote = () => {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'sine', 0.2, i * 0.065, f * 0.98))
}

export const playPaperRip = () => {
  // Jagged bursts of filtered noise sweeping upward like tearing thick sketch paper + bass thud
  noise(0.18, 900, 2200, 2.2, 0.34, 0)
  noise(0.18, 1200, 2800, 2.0, 0.32, 0.14)
  noise(0.16, 1500, 3200, 1.8, 0.24, 0.28)
  tone(130, 0.42, 'triangle', 0.32, 0.05, 42)
}

export const playSniper = () => {
  // Scope lock chirp followed by crisp rifle crack
  tone(1450, 0.08, 'sine', 0.12, 0, 1900)
  noise(0.14, 3000, 350, 0.9, 0.32, 0.16)
  tone(180, 0.16, 'sawtooth', 0.14, 0.16, 55)
}

export const playTactic = () => {
  tone(523, 0.16, 'triangle', 0.2, 0, 520)
  tone(784, 0.22, 'sine', 0.18, 0.07, 780)
}

export const playBrilliant = () => {
  [659, 830, 988, 1318].forEach((f, i) => tone(f, 0.24, 'sine', 0.17, i * 0.06, f * 1.01))
}

export const playBlunder = () => {
  tone(260, 0.16, 'sawtooth', 0.11, 0, 190)
  tone(185, 0.28, 'sawtooth', 0.12, 0.12, 110)
}

export const playCoin = () => {
  tone(1318, 0.09, 'sine', 0.16, 0, 1318)
  tone(1760, 0.2, 'sine', 0.16, 0.07, 1760)
}

export function sfx(mv: Move, g: Chess, fxKind?: FxKind) {
  if (!enabled()) return
  if (g.isCheckmate()) { playPaperRip(); return }
  if (fxKind === 'sniper') { playSniper(); return }
  if (fxKind && ['fork', 'royalfork', 'pin', 'skewer', 'doublecheck'].includes(fxKind)) { playTactic(); return }
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) { playCastle(); return }
  if (mv.promotion) { playPromote(); return }
  if (g.inCheck()) { playCheck(); return }
  if (mv.captured) {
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
  ? [659, 880].forEach((f, i) => tone(f, 0.18, 'sine', 0.18, i * 0.08, f))
  : playBlunder()
