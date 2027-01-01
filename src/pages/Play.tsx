import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { GameOverModal } from '../components/GameOverModal'
import { archive } from '../game/records'
import { CaptureCutscene } from '../components/CaptureCutscene'
import { KuzAwakenCutscene } from '../components/KuzAwakenCutscene'
import { positionOf, moveAccuracy, getEngine, classify, isTrueSacrifice, whiteCp, winPct, type MoveClass } from '../engine/stockfish'
import { matchOpening } from '../engine/openingBook'
import { getFxMode, settings, useBoardGame, type FxMode } from '../game/useBoardGame'
import { addCoins, useShop } from '../store/shop'
import { BOT_ELOS, recordGameResult, useElo } from '../store/elo'
import { useAuth } from '../store/auth'
import { useFounder } from '../store/founder'
import { recordMoveTelemetry } from '../store/anticheat'
import { go } from '../router'
import { useLang } from '../i18n'
import { setSoundEnabled, playDraw, playLose, playPrismatic, playWin } from '../game/sound'
import {
  BookIcon,
  BotIcon,
  ChartIcon,
  CrownIcon,
  FlagIcon,
  FlipIcon,
  FocusIcon,
  MuteIcon,
  RefreshIcon,
  ShuffleIcon,
  UndoIcon,
  UserIcon,
  VolumeIcon,
} from '../components/Icons'

const LEVELS = [[0, 1], [0, 1], [1, 2], [3, 3], [7, 6], [12, 10], [18, 15], [20, 20]]
const RANDOM_CHANCE = [0.75, 0.45, 0.2, 0, 0, 0, 0, 0]
const BOT_NAMES = ['Inkling', 'Sketchy', 'Crumple', 'Brushstroke', 'India Ink', 'Atelier', 'Grand Sketch', 'Stockfish 19']

const TIME_MODES = [
  { id: 'bullet', short: '1+0', tag: 'Bullet', sec: 60 },
  { id: 'blitz3', short: '3+0', tag: 'Blitz', sec: 180 },
  { id: 'blitz5', short: '5+0', tag: 'Blitz', sec: 300 },
  { id: 'rapid', short: '10+0', tag: 'Rapid', sec: 600 },
  { id: 'none', short: '∞', tag: 'Free', sec: 0 },
]

const fmtClock = (s: number) => {
  const sec = Math.max(0, Math.ceil(s))
  const m = Math.floor(sec / 60)
  const r = sec % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

type SideChoice = 'w' | 'r' | 'b'

export default function Play({ mode }: { mode: 'bot' | 'local' }) {
  const { t, lang } = useLang()
  const isTh = lang === 'th'
  const l = (th: string, en: string) => (isTh ? th : en)
  const G = useBoardGame()
  const { g } = G
  const { finisher, captureFx, moveFx } = useShop()
  const { user } = useAuth()
  const founder = useFounder(user)
  const elo = useElo()

  const [humanColor, setHumanColor] = useState<'w' | 'b'>('w')
  const [sideChoice, setSideChoice] = useState<SideChoice>('w')
  const [level, setLevel] = useState(() => settings.get('level', 2))
  const [orientation, setOrientation] = useState<'w' | 'b'>('w')
  const [timeId, setTimeId] = useState(() => settings.get('timeId', 'blitz5'))

  // Staged setup settings when user opens setup mid-game (prevents accidental board wipe)
  const [draftTimeId, setDraftTimeId] = useState(() => settings.get('timeId', 'blitz5'))
  const [draftLevel, setDraftLevel] = useState(() => settings.get('level', 2))
  const [draftSide, setDraftSide] = useState<SideChoice>('w')
  const [setupOpen, setSetupOpen] = useState(true)
  const [confirmAction, setConfirmAction] = useState<'new' | 'resign' | null>(null)

  const baseSec = TIME_MODES.find((x) => x.id === timeId)?.sec ?? 300
  const [clocks, setClocks] = useState<{ w: number; b: number }>({ w: baseSec, b: baseSec })
  const [timedOut, setTimedOut] = useState<'w' | 'b' | null>(null)
  const [resigned, setResigned] = useState<'w' | 'b' | null>(null)
  const [premoveOn, setPremoveOn] = useState(() => settings.get('premove', true))
  const [effects, setEffects] = useState(() => settings.get('extras', false))
  const [sound, setSound] = useState(() => settings.get('sound', true))
  const [showLiveEval, setShowLiveEval] = useState(() => settings.get('liveEval', false))
  const [animMs] = useState(() => settings.get('anim', 220))
  const [travel, setTravel] = useState(() => settings.get<string>('travel', 'spring'))
  const [fxMode] = useState<FxMode>(() => getFxMode())
  const [zen, setZen] = useState(false)
  const [premove, setPremove] = useState<[Square, Square] | null>(null)
  const premoveRef = useRef<[Square, Square] | null>(null)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [openingName, setOpeningName] = useState<string | null>(null)
  const [evalCp, setEvalCp] = useState(20)
  const [classes, setClasses] = useState<(MoveClass | undefined)[]>([])
  const classesRef = useRef<(MoveClass | undefined)[]>([])
  const endTimer = useRef<number>(0)
  const sceneTimer = useRef<number>(0)
  const movesRef = useRef<HTMLOListElement>(null)
  const cancelEnding = () => { clearTimeout(endTimer.current); clearTimeout(sceneTimer.current) }
  useEffect(() => cancelEnding, [])
  const [kuzCutscene, setKuzCutscene] = useState(false)
  const [summaryClosed, hideSummary] = useState(false)
  const [gameOverInfo, setGameOverInfo] = useState<{
    title: string; reason: string; coins: number; rating: number; provisional: boolean; gamesPlayed: number; delta: number; kuzSlayer?: boolean; reopened?: boolean
  } | null>(null)
  const lastEval = useRef<{ fen: string; cp: number; best: string; second: number | null }>({ fen: '', cp: 20, best: '', second: null })
  const accuracyRef = useRef<number[]>([])
  const generation = useRef(0)
  const [engineError, setEngineError] = useState(false)
  const evalQueue = useRef(Promise.resolve())
  const clockPausedUntil = useRef(0)
  const moveStartAt = useRef(performance.now())
  const engine = getEngine()

  const sans = G.hist.map((m) => m.san)
  const gameDone = useMemo(() => g.isGameOver(), [G.fen, g]) || !!timedOut || !!resigned
  const isActiveGame = sans.length > 0 && !gameDone

  useEffect(() => {
    settings.set('level', level)
    settings.set('timeId', timeId)
    settings.set('premove', premoveOn)
    settings.set('extras', effects)
    settings.set('liveEval', showLiveEval)
    settings.set('travel', travel)
    setSoundEnabled(sound)
    settings.set('sound', sound)
    settings.set('anim', animMs)
    settings.set('fxMode', fxMode)
  }, [level, timeId, premoveOn, effects, showLiveEval, travel, sound, animMs, fxMode])

  // Auto-collapse setup right after the first move so moves & action bar get focus
  useEffect(() => {
    if (sans.length === 1 && !gameDone) setSetupOpen(false)
    if (sans.length === 0) setSetupOpen(true)
  }, [sans.length, gameDone])

  // Auto-scroll move history to latest move
  useEffect(() => {
    if (movesRef.current) movesRef.current.scrollTop = movesRef.current.scrollHeight
  }, [sans.length])

  useEffect(() => {
    evaluate(null)
    return () => { generation.current++ }
  }, [])

  // Live countdown clock
  useEffect(() => {
    if (baseSec === 0 || g.isGameOver() || timedOut || resigned || kuzCutscene || g.history().length === 0) return
    const turn = g.turn()
    let last = Math.max(performance.now(), clockPausedUntil.current)
    const id = setInterval(() => {
      const now = performance.now()
      if (now <= last || g.turn() !== turn) return
      const elapsed = (now - last) / 1000
      last = now
      setClocks((prev) => ({ ...prev, [turn]: Math.max(0, prev[turn] - elapsed) }))
    }, 100)
    return () => clearInterval(id)
  }, [baseSec, G.fen, timedOut, resigned, kuzCutscene])

  const triggerUnleashKuz = () => {
    if (!founder.verified || founder.kuzActive) return
    playPrismatic()
    cancelEnding()
    setKuzCutscene(effects && fxMode !== 'off' && fxMode !== 'minimal')
    founder.activateKuzBoss()
    clockPausedUntil.current = performance.now() + 900
    const s = TIME_MODES.find((x) => x.id === timeId)?.sec ?? 300
    generation.current++; accuracyRef.current = []; setEngineError(false)
    G.load(); setClasses([]); classesRef.current = []; setPm(null); setEvalCp(20); setGameOverInfo(null)
    setTimedOut(null); setResigned(null); setOpeningName(null); setConfirmAction(null); setClocks({ w: s, b: s })
    lastEval.current = { fen: '', cp: 20, best: '', second: null }
    setHumanColor('b'); setSideChoice('b'); setOrientation('b')
    sceneTimer.current = window.setTimeout(() => { setKuzCutscene(false); evaluate(null) }, 880)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'k' && founder.verified && !founder.kuzActive) {
        e.preventDefault()
        triggerUnleashKuz()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [founder.verified, founder.kuzActive, timeId])

  const finalizeOutcome = (
    result: 'win' | 'loss' | 'draw',
    title: string,
    reason: string,
    coins: number,
    isCheckmate = false,
    winner: 'w' | 'b' | null = null,
  ) => {
    archive(g, mode, winner)
    const mult = founder.lifetimePremium ? 2 : 1
    addCoins(coins * mult)

    let kuzSlayer = false
    if (mode === 'local' && founder.kuzActive && winner && winner !== humanColor) {
      founder.grantKuzSlayerReward()
      kuzSlayer = true
    }

    const hist = g.history({ verbose: true }) as Move[]
    const finalGeneration = generation.current
    void Promise.race([evalQueue.current, new Promise<void>((resolve) => setTimeout(resolve, 3500))]).then(() => {
      if (finalGeneration !== generation.current) return
      const playerClasses = classesRef.current.filter((_, idx) => mode === 'local' || hist[idx]?.color === humanColor)
      const totalPlayerMoves = mode === 'local'
        ? Math.max(1, hist.length)
        : Math.max(1, hist.filter((m) => m.color === humanColor).length)

      let nextRating = elo.rating
      let provisional = elo.provisional
      let gamesPlayed = elo.gamesPlayed
      let delta = 0

      if (mode === 'bot') {
        const res = recordGameResult({
          result,
          opponentElo: BOT_ELOS[level],
          classes: playerClasses,
          scores: accuracyRef.current.filter((_, i) => hist[i]?.color === humanColor),
          totalPlayerMoves,
        })
        nextRating = res.nextState.rating
        provisional = res.nextState.provisional
        gamesPlayed = res.nextState.gamesPlayed
        delta = res.delta
      }

      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const delay = !isCheckmate ? 480 : !effects || fxMode === 'off' ? 220 : reduced || fxMode === 'minimal' ? 610 : fxMode === 'cinema' ? (settings.get('cutscenes', true) ? 620 : 1750) : 1320
      endTimer.current = window.setTimeout(() => {
        if (!isCheckmate) {
          if (result === 'win') playWin()
          else if (result === 'draw') playDraw()
          else playLose()
        }
        hideSummary(false)
        setGameOverInfo({ title, reason, coins: coins * mult, rating: nextRating, provisional, gamesPlayed, delta, kuzSlayer })
      }, delay)
    })
  }

  useEffect(() => {
    if (baseSec === 0 || timedOut || resigned) return
    const turn = g.turn()
    if (clocks[turn] > 0 || g.isGameOver()) return
    setTimedOut(turn)
    const winner: 'w' | 'b' = turn === 'w' ? 'b' : 'w'
    const result: 'win' | 'loss' = mode === 'local' || winner === humanColor ? 'win' : 'loss'
    const title = mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : winner === humanColor ? t('win_title') : t('loss_title')
    const coins = result === 'win' ? 50 : 10
    finalizeOutcome(result, title, t('timeout_title'), coins, false, winner)
  }, [clocks, baseSec, timedOut, resigned, mode, humanColor])

  const evaluate = (mv: Move | null, historySnapshot?: string[]) => {
    const key = generation.current
    const fenNow = g.fen()
    const side = g.turn()
    const done = g.isGameOver()
    const mate = g.isCheckmate()
    const position = positionOf(g.history({ verbose: true }), fenNow)
    const run = async () => {
      if (key !== generation.current) return
      const before = lastEval.current
      const r = done ? null : await engine.analyse(fenNow, { depth: matchMedia('(pointer:coarse)').matches ? 9 : 11, multipv: 2, position })
      if (key !== generation.current) return
      const cp = r ? whiteCp(r, side) : mate ? (side === 'w' ? -10000 : 10000) : 0
      if (g.fen() === fenNow) setEvalCp(cp)
      if (mv) finishClass(mv, before, cp, historySnapshot)
      lastEval.current = { fen: fenNow, cp, best: r?.bestmove || '', second: r?.lines[1] ? whiteCp(r.lines[1], side) : null }
    }
    evalQueue.current = evalQueue.current.then(run).catch(() => { if (key === generation.current) setEngineError(true) })
    return evalQueue.current
  }

  const finishClass = (mv: Move, before: typeof lastEval.current, cp: number, historySnapshot?: string[]) => {
    const histSans = historySnapshot ?? g.history()
    const book = matchOpening(histSans)
    if (book.name) setOpeningName(book.name)
    if (before.fen !== mv.before) return
    const isBest = before.best === mv.from + mv.to + (mv.promotion ?? '')
    const sacrifice = isTrueSacrifice(new Chess(mv.after), mv)
    const s = mv.color === 'w' ? 1 : -1
    const secondGap = before.second != null ? winPct(s * before.cp) - winPct(s * before.second) : 0
    const onlyMove = secondGap > 20
    const moveNumber = Math.ceil(histSans.length / 2)
    const cls = classify({ before: before.cp, after: cp, mover: mv.color, isBest, sacrifice, onlyMove, secondGap, moveNumber, isBook: book.isBook })
    const n = [...classesRef.current]
    n[histSans.length - 1] = cls
    accuracyRef.current[histSans.length - 1] = isBest ? 100 : moveAccuracy(winPct(s * before.cp), winPct(s * cp))
    classesRef.current = n
    setClasses(n)
  }

  const afterMove = (mv: Move) => {
    clockPausedUntil.current = performance.now() + animMs + 60
    moveStartAt.current = performance.now()
    const snap = g.history()
    const book = matchOpening(snap)
    if (book.name) setOpeningName(book.name)
    else if (snap.length <= 4) setOpeningName(null)
    evaluate(mv, snap)
    if (g.isGameOver()) {
      const winner = g.isCheckmate() ? (g.turn() === 'w' ? 'b' : 'w') : null
      const result: 'win' | 'loss' | 'draw' = winner == null ? 'draw' : (mode === 'local' || winner === humanColor ? 'win' : 'loss')
      const title = winner == null ? t('draw_title') : mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : winner === humanColor ? t('win_title') : t('loss_title')
      const reason = g.isCheckmate() ? 'Checkmate' : g.isStalemate() ? t('stalemate') : g.isThreefoldRepetition() ? t('draw_rep') : g.isInsufficientMaterial() ? t('draw_insuf') : t('draw_50')
      const coins = winner == null ? 20 : (mode === 'local' || winner === humanColor ? 50 : 10)
      finalizeOutcome(result, title, reason, coins, g.isCheckmate(), winner)
    }
  }

  const doMove = (from: Square, to: Square, promotion?: string) => {
    if (timedOut || resigned || kuzCutscene) return false
    if (!promotion && G.needsPromo(from, to)) {
      if (settings.get('autoQueen', false)) promotion = 'q'
      else { setPromo([from, to]); return true }
    }
    const elapsed = performance.now() - moveStartAt.current
    const uci = from + to + (promotion ?? '')
    const isTop = lastEval.current.fen === g.fen() && lastEval.current.best === uci
    const mv = G.play({ from, to, promotion }, { isLocalPlayer: true, prismatic: founder.kuzActive && (mode !== 'local' || g.turn() === humanColor) })
    if (mv) {
      setConfirmAction(null)
      recordMoveTelemetry(elapsed, isTop, document.hidden)
      afterMove(mv)
    }
    return !!mv
  }
  const setPm = (pm: [Square, Square] | null) => { premoveRef.current = pm; setPremove(pm) }

  useEffect(() => {
    if (mode !== 'bot' || g.isGameOver() || timedOut || resigned || g.turn() === humanColor) return
    const [skill, depth] = LEVELS[level]
    const f = g.fen()
    let cancelled = false
    const t0 = performance.now()

    const playBotMove = (mvSpec: { from: string; to: string; promotion?: string }) => {
      if (cancelled || g.fen() !== f) return
      const mv = G.play(mvSpec, { isLocalPlayer: false })
      if (!mv) return
      afterMove(mv)
      const pm = premoveRef.current
      setPm(null)
      if (pm && !g.isGameOver() && g.turn() === humanColor && G.dests(pm[0]).includes(pm[1])) {
        doMove(pm[0], pm[1], G.needsPromo(pm[0], pm[1]) ? 'q' : undefined)
      }
    }

    if (Math.random() < RANDOM_CHANCE[level]) {
      const legal = g.moves({ verbose: true })
      if (legal.length) {
        const nonMate = legal.filter((m) => !m.san.endsWith('#'))
        const pool = level === 0 && nonMate.length ? nonMate : legal
        const pick = pool[Math.floor(Math.random() * pool.length)]
        const tm = setTimeout(() => playBotMove({ from: pick.from, to: pick.to, promotion: pick.promotion }), 360)
        return () => { cancelled = true; clearTimeout(tm) }
      }
    }

    engine.analyse(f, {
      skill,
      depth,
      position: positionOf(g.history({ verbose: true }), f),
      movetime: level >= 6 ? (baseSec ? Math.min(3200, Math.max(100, Math.floor(clocks[g.turn()] * 40))) : 5000) : undefined,
    }).then((r) => {
      if (cancelled || g.fen() !== f) return
      setTimeout(() => {
        playBotMove({ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), promotion: r.bestmove[4] || undefined })
      }, Math.max(0, 400 - (performance.now() - t0)))
    }).catch(() => { if (!cancelled) setEngineError(true) })
    return () => { cancelled = true }
  }, [G.fen, mode, humanColor, level, timedOut, resigned])

  const resolveSide = (choice: SideChoice): 'w' | 'b' => (choice === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : choice)

  const reset = (color = humanColor, nextTimeId = timeId, nextLevel = level, nextSideChoice = sideChoice) => {
    cancelEnding()
    founder.deactivateKuzBoss()
    const s = TIME_MODES.find((x) => x.id === nextTimeId)?.sec ?? 300
    generation.current++; accuracyRef.current = []; setEngineError(false)
    G.load(); setClasses([]); classesRef.current = []; setPm(null); setEvalCp(20); setGameOverInfo(null)
    setKuzCutscene(false); setTimedOut(null); setResigned(null); setOpeningName(null); setConfirmAction(null)
    setClocks({ w: s, b: s })
    setTimeId(nextTimeId); setDraftTimeId(nextTimeId)
    setLevel(nextLevel); setDraftLevel(nextLevel)
    setSideChoice(nextSideChoice); setDraftSide(nextSideChoice)
    lastEval.current = { fen: '', cp: 20, best: '', second: null }
    setHumanColor(color); setOrientation(color)
    setTimeout(() => evaluate(null))
  }

  const applySetup = () => {
    const color = mode === 'bot' ? resolveSide(draftSide) : 'w'
    reset(color, draftTimeId, draftLevel, draftSide)
    setSetupOpen(false)
  }

  const handleTimePick = (id: string) => {
    if (isActiveGame) setDraftTimeId(id)
    else {
      setDraftTimeId(id)
      reset(humanColor, id, level, sideChoice)
    }
  }

  const handleLevelPick = (lv: number) => {
    if (isActiveGame) setDraftLevel(lv)
    else {
      setDraftLevel(lv)
      setLevel(lv)
    }
  }

  const handleSidePick = (choice: SideChoice) => {
    if (isActiveGame) setDraftSide(choice)
    else {
      const resolved = resolveSide(choice)
      setDraftSide(choice)
      reset(resolved, timeId, level, choice)
    }
  }

  const undo = () => {
    if (timedOut || resigned || g.isGameOver()) return
    setConfirmAction(null)
    generation.current++
    g.undo()
    if (mode === 'bot' && g.turn() !== humanColor) g.undo()
    accuracyRef.current.length = g.history().length
    G.sync()
    setClasses((c) => { const n = c.slice(0, g.history().length); classesRef.current = n; return n })
    setPm(null)
    lastEval.current = { fen: '', cp: 0, best: '', second: null }
    evaluate(null)
  }

  const performResign = () => {
    if (g.isGameOver() || timedOut || resigned) return
    setConfirmAction(null)
    const whoResigned = mode === 'local' ? g.turn() : humanColor
    setResigned(whoResigned)
    const winner: 'w' | 'b' = whoResigned === 'w' ? 'b' : 'w'
    const title = mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : t('loss_title')
    finalizeOutcome('loss', title, t('resign'), 10, false, winner)
  }

  const status = resigned ? t('resign')
    : timedOut ? t('timeout_title')
    : g.isCheckmate() ? (g.turn() === 'w' ? t('checkmate_b') : t('checkmate_w'))
    : g.isStalemate() ? t('stalemate') : g.isThreefoldRepetition() ? t('draw_rep') : g.isInsufficientMaterial() ? t('draw_insuf') : g.isDraw() ? t('draw_50')
    : (g.turn() === 'w' ? t('white_to_move') : t('black_to_move')) + (g.inCheck() ? t('in_check') : '')

  const evalPct = Math.max(3, Math.min(97, winPct(evalCp)))
  const movable = mode === 'local' ? g.turn() : humanColor
  const topCol = orientation === 'w' ? 'b' : 'w'
  const botCol = orientation
  const activeTimeSpec = TIME_MODES.find((x) => x.id === timeId) ?? TIME_MODES[2]
  const shownTimeId = isActiveGame ? draftTimeId : timeId
  const shownLevel = isActiveGame ? draftLevel : level
  const shownSide = isActiveGame ? draftSide : sideChoice
  const hasDraftChange = isActiveGame && (draftTimeId !== timeId || draftLevel !== level || draftSide !== sideChoice)

  return (
    <main className={`arena ${zen ? 'zen' : ''}`}>
      {zen && (
        <button type="button" className="zen-exit" onClick={() => setZen(false)}>
          <FocusIcon size={14} /> {l('แสดงแผงควบคุม', 'Exit Focus')}
        </button>
      )}
      {showLiveEval && (
        <div className="evalbar" title={`${(evalCp / 100).toFixed(1)}`}>
          <div style={{ height: `${orientation === 'w' ? 100 - evalPct : evalPct}%` }} />
        </div>
      )}

      <div className="board-col">
        <div className="player-bar">
          <div className="player">
            <span className={`turn-dot ${g.turn() === topCol && !gameDone ? 'on' : ''}`} />
            {mode === 'bot' ? (
              <><BotIcon size={16} /> <b>{BOT_NAMES[level]}</b> <small>Lv.{level + 1} · {BOT_ELOS[level]}</small></>
            ) : (
              <><UserIcon size={16} /> <b>{topCol === 'w' ? l('ผู้เล่นขาว', 'White') : l('ผู้เล่นดำ', 'Black')}</b></>
            )}
          </div>
          {baseSec > 0 && (
            <div className={`clock ${g.turn() === topCol && !gameDone ? 'active' : ''} ${clocks[topCol] < 15 ? 'low' : ''}`}>
              {fmtClock(clocks[topCol])}
            </div>
          )}
        </div>

        <Board
          pieces={G.pieces}
          orientation={orientation}
          movableColor={gameDone || kuzCutscene ? null : movable}
          sideToMove={g.turn()}
          dests={G.dests}
          onMove={(f, to) => doMove(f, to)}
          onPremove={premoveOn && mode === 'bot' ? (f, to) => setPm([f, to]) : undefined}
          onCancelPremove={() => setPm(null)}
          premove={gameDone ? null : premove}
          lastMove={G.last ? [G.last.from, G.last.to] : null}
          checkSq={G.checkSq}
          badge={null}
          fx={G.specialCapture ? null : G.fx}
          fxKey={G.fxKey}
          finisher={finisher}
          captureFx={captureFx}
          moveFx={moveFx}
          prismatic={founder.kuzActive}
          moveFxEvent={G.moveFxEvent}
          capFxEvent={G.capFxEvent}
          paperMoveEvent={G.paperMoveEvent}
          animMs={animMs}
        />

        <div className="player-bar">
          <div className="player">
            <span className={`turn-dot ${g.turn() === botCol && !gameDone ? 'on' : ''}`} />
            <UserIcon size={16} /> <b>{mode === 'bot' ? t('you') : (botCol === 'w' ? l('ผู้เล่นขาว', 'White') : l('ผู้เล่นดำ', 'Black'))}</b>
            {mode === 'bot' && (
              <span className="rank-badge">
                {elo.formatted} {elo.provisional ? `(${elo.gamesPlayed}/10)` : elo.tier.code}
              </span>
            )}
          </div>
          {baseSec > 0 && (
            <div className={`clock ${g.turn() === botCol && !gameDone ? 'active' : ''} ${clocks[botCol] < 15 ? 'low' : ''}`}>
              {fmtClock(clocks[botCol])}
            </div>
          )}
        </div>
      </div>

      <aside className="panel play-panel">
        {premove && !gameDone && (
          <button type="button" className="cancel-queue" onClick={() => setPm(null)}>
            {premove.join(' → ')} · {l('ยกเลิก Premove', 'Cancel premove')} ×
          </button>
        )}

        <div className="arena-head">
          <div className="arena-status-wrap">
            <span className={`turn-dot ${!gameDone ? 'on' : ''}`} />
            <div className="status" role="status">{status}</div>
          </div>
          <div className="arena-pills">
            <button
              type="button"
              className={`mini-chip ${showLiveEval ? 'on' : ''}`}
              aria-pressed={showLiveEval}
              onClick={() => setShowLiveEval((v) => !v)}
              title={l('เปิด/ปิดแถบประเมินพลัง', 'Toggle Eval Bar')}
            >
              <ChartIcon size={12} /> {l('กราฟ', 'Eval')}
            </button>
            <button
              type="button"
              className={`mini-chip ${!sound ? 'on' : ''}`}
              aria-pressed={!sound}
              onClick={() => setSound((v) => !v)}
              title={sound ? l('ปิดเสียง', 'Mute') : l('เปิดเสียง', 'Unmute')}
              aria-label={sound ? l('ปิดเสียง', 'Mute') : l('เปิดเสียง', 'Unmute')}
            >
              {sound ? <VolumeIcon size={12} /> : <MuteIcon size={12} />}
            </button>
            <button
              type="button"
              className="mini-chip"
              onClick={() => setZen(true)}
              title={l('โหมดโฟกัสกระดาน', 'Focus Mode')}
            >
              <FocusIcon size={12} /> {l('โฟกัส', 'Focus')}
            </button>
          </div>
        </div>

        {openingName && <div className="opening-tag"><BookIcon size={13} /> {openingName}</div>}

        {engineError && (
          <p role="alert" style={{ margin: 0, fontSize: '.82rem', color: 'var(--danger)' }}>
            {l('Stockfish ไม่พร้อม ผลประเมินอาจไม่ครบ ลองเริ่มเกมใหม่', 'Stockfish unavailable. Try starting a new game.')}
          </p>
        )}

        {gameDone && (
          <div className="postgame-bar">
            {!gameOverInfo && <p role="status" style={{ margin: 0, fontSize: '.83rem', color: 'var(--ink-soft)' }}>{l('กำลังสรุปผลเกม…', 'Preparing match summary…')}</p>}
            <button type="button" className="big go-review-btn" onClick={() => go('analysis')}>
              <ChartIcon size={16} /> {t('analyze_game')}
            </button>
            <div className="row" style={{ gap: 6 }}>
              {gameOverInfo && summaryClosed && (
                <button type="button" onClick={() => hideSummary(false)}>
                  {l('ดูสรุปผล', 'Scorecard')}
                </button>
              )}
              <button type="button" className="on" onClick={() => reset()}>
                <RefreshIcon size={14} /> {t('rematch')}
              </button>
            </div>
          </div>
        )}

        <div className="match-setup-card">
          <button
            type="button"
            className="setup-summary-bar"
            aria-expanded={setupOpen}
            onClick={() => {
              if (!setupOpen) {
                setDraftTimeId(timeId)
                setDraftLevel(level)
                setDraftSide(sideChoice)
              }
              setSetupOpen((v) => !v)
            }}
          >
            <span className="setup-summary-text">
              <span>{activeTimeSpec.short} {activeTimeSpec.tag}</span>
              <span>·</span>
              <span>{mode === 'bot' ? `Lv.${level + 1} ${BOT_NAMES[level]} (${BOT_ELOS[level]})` : l('เล่นสองคน', 'Pass & Play')}</span>
            </span>
            <span className="setup-toggle-label">
              {l('ตั้งค่า', 'Setup')} {setupOpen ? '▴' : '▾'}
            </span>
          </button>

          {setupOpen && (
            <>
              <div className="setup-section">
                <span className="setup-lbl">{l('เวลาต่อฝ่าย', 'Time Control')}</span>
                <div className="time-grid">
                  {TIME_MODES.map((tm) => (
                    <button
                      key={tm.id}
                      type="button"
                      className={shownTimeId === tm.id ? 'on' : ''}
                      aria-pressed={shownTimeId === tm.id}
                      onClick={() => handleTimePick(tm.id)}
                    >
                      <b>{tm.short}</b>
                      <span>{tm.tag}</span>
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'bot' && (
                <>
                  <div className="setup-section">
                    <span className="setup-lbl">{l('ระดับความเก่งบอท', 'Bot Strength')}</span>
                    <div className="seg-control" role="group" aria-label={l('ระดับด่วน', 'Quick tiers')}>
                      <button type="button" aria-pressed={shownLevel <= 1} onClick={() => handleLevelPick(0)}>
                        {l('มือใหม่', 'Beginner')}
                      </button>
                      <button type="button" aria-pressed={shownLevel >= 2 && shownLevel <= 4} onClick={() => handleLevelPick(3)}>
                        {l('คลับ', 'Club')}
                      </button>
                      <button type="button" aria-pressed={shownLevel >= 5} onClick={() => handleLevelPick(6)}>
                        {l('โปร', 'Master')}
                      </button>
                    </div>
                    <div className="bot-grid">
                      {BOT_NAMES.map((name, idx) => (
                        <button
                          key={name}
                          type="button"
                          className={`bot-chip ${shownLevel === idx ? 'on' : ''}`}
                          aria-pressed={shownLevel === idx}
                          onClick={() => handleLevelPick(idx)}
                        >
                          <span className="bot-lv">Lv.{idx + 1}</span>
                          <span className="bot-name">{name}</span>
                          <span className="bot-elo">{BOT_ELOS[idx]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="setup-section">
                    <span className="setup-lbl">{l('เลือกฝั่งหมาก', 'Play As')}</span>
                    <div className="seg-control" role="group" aria-label={l('เลือกฝั่ง', 'Choose side')}>
                      <button type="button" aria-pressed={shownSide === 'w'} onClick={() => handleSidePick('w')}>
                        {l('ขาว', 'White')}
                      </button>
                      <button type="button" aria-pressed={shownSide === 'r'} onClick={() => handleSidePick('r')}>
                        <ShuffleIcon size={12} /> {l('สุ่ม', 'Random')}
                      </button>
                      <button type="button" aria-pressed={shownSide === 'b'} onClick={() => handleSidePick('b')}>
                        {l('ดำ', 'Black')}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {isActiveGame && (
                <button type="button" className={hasDraftChange ? 'btn-accent' : 'on'} onClick={applySetup}>
                  <RefreshIcon size={14} /> {l('เริ่มเกมใหม่ด้วยตั้งค่านี้', 'Start New Match')}
                </button>
              )}
            </>
          )}
        </div>

        <ol className="moves" ref={movesRef}>
          {sans.length === 0 ? (
            <li className="moves-empty">{l('เดินหมากแรกเพื่อเริ่มบันทึกตาเดิน', 'Make the first move to record notation.')}</li>
          ) : (
            sans.reduce<ReactNode[]>((acc, m, i) => {
              if (i % 2 === 0) acc.push(<li key={i}><span>{m}</span><span>{sans[i + 1]}</span></li>)
              return acc
            }, [])
          )}
        </ol>

        {confirmAction === 'new' && (
          <div className="inline-confirm" role="alertdialog" aria-label={l('ยืนยันเริ่มเกมใหม่', 'Confirm new game')}>
            <span>{l('เริ่มเกมใหม่ตอนนี้?', 'Restart this match?')}</span>
            <div className="row">
              <button type="button" className="btn-accent" onClick={() => reset()}>{l('ยืนยัน', 'Restart')}</button>
              <button type="button" onClick={() => setConfirmAction(null)}>{l('ยกเลิก', 'Cancel')}</button>
            </div>
          </div>
        )}

        {confirmAction === 'resign' && (
          <div className="inline-confirm" role="alertdialog" aria-label={l('ยืนยันยอมแพ้', 'Confirm resign')}>
            <span>{l('ยืนยันการยอมแพ้เกมนี้?', 'Resign this game?')}</span>
            <div className="row">
              <button type="button" className="btn-accent" onClick={performResign}>{l('ยอมแพ้', 'Resign')}</button>
              <button type="button" onClick={() => setConfirmAction(null)}>{l('ยกเลิก', 'Cancel')}</button>
            </div>
          </div>
        )}

        <div className={`action-toolbar ${!gameDone && sans.length > 0 ? 'has-resign' : ''}`}>
          <button type="button" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>
            <FlipIcon size={13} /> {t('flip')}
          </button>
          <button type="button" disabled={gameDone || !sans.length} onClick={undo}>
            <UndoIcon size={13} /> {t('undo')}
          </button>
          <button type="button" onClick={() => (isActiveGame ? setConfirmAction('new') : reset())}>
            <RefreshIcon size={13} /> {l('เริ่มใหม่', 'New')}
          </button>
          {!gameDone && sans.length > 0 && (
            <button type="button" className="danger-outline" onClick={() => setConfirmAction('resign')}>
              <FlagIcon size={13} /> {t('resign')}
            </button>
          )}
        </div>

        <div className="quick-prefs-bar">
          <div className="quick-prefs-row">
            <div className="seg-control" role="group" aria-label={l('รูปแบบการเดินหมาก', 'Piece motion')}>
              {(['spring', 'glide', 'instant'] as const).map((k) => (
                <button key={k} type="button" aria-pressed={travel === k} onClick={() => setTravel(k)}>
                  {k === 'spring' ? l('นุ่มนวล', 'Spring') : k === 'glide' ? l('ลื่น', 'Glide') : l('ทันที', 'Instant')}
                </button>
              ))}
            </div>
            <div className="pref-chips">
              <button
                type="button"
                className={`mini-chip ${premoveOn ? 'on' : ''}`}
                aria-pressed={premoveOn}
                onClick={() => { setPremoveOn((v) => !v); setPm(null) }}
              >
                Premove
              </button>
              <button
                type="button"
                className={`mini-chip ${effects ? 'on' : ''}`}
                aria-pressed={effects}
                onClick={() => setEffects((v) => !v)}
              >
                VFX
              </button>
            </div>
          </div>
        </div>

        {founder.verified && !founder.kuzActive && (
          <button type="button" className="prismatic-btn" onClick={triggerUnleashKuz} title="Ctrl+Shift+K">
            <CrownIcon size={14} /> {l('ใช้ตรา Kuz · เริ่มใหม่เป็นฝ่ายดำ', 'Kuz Seal · Restart as Black')}
          </button>
        )}

        <p className="hint">{t('hint_controls')}</p>
      </aside>

      {promo && <PromotionPicker color={g.turn()} onCancel={() => { setPromo(null); G.sync() }} onPick={(p) => { const [f, to] = promo; setPromo(null); doMove(f, to, p) }} />}
      {kuzCutscene && <KuzAwakenCutscene />}
      <CaptureCutscene event={G.specialCapture} prismatic={founder.kuzActive} />
      {gameOverInfo && !summaryClosed && (
        <GameOverModal
          human={mode === 'bot' ? humanColor : undefined}
          bot={BOT_NAMES[level]}
          autoFilm={effects && !summaryClosed && !gameOverInfo.reopened}
          game={g}
          unrated={mode === 'local'}
          foil={founder.kuzActive && g.turn() !== humanColor}
          title={gameOverInfo.title}
          reason={gameOverInfo.reason}
          coinsEarned={gameOverInfo.coins}
          rating={gameOverInfo.rating}
          provisional={gameOverInfo.provisional}
          gamesPlayed={gameOverInfo.gamesPlayed}
          ratingDelta={gameOverInfo.delta}
          kuzSlayerBanner={gameOverInfo.kuzSlayer}
          classes={classes}
          onAnalyze={() => { setGameOverInfo(null); go('analysis') }}
          onRematch={() => reset()}
          onNewGame={() => reset(mode === 'bot' ? (humanColor === 'w' ? 'b' : 'w') : 'w')}
          onClose={() => { hideSummary(true); setGameOverInfo({ ...gameOverInfo, reopened: true }) }}
        />
      )}
    </main>
  )
}
