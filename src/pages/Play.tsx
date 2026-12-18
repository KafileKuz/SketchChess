import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Move, Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { GameOverModal } from '../components/GameOverModal'
import { CheckmateCutscene } from '../components/CheckmateCutscene'
import { CaptureCutscene } from '../components/CaptureCutscene'
import { KuzAwakenCutscene } from '../components/KuzAwakenCutscene'
import { getEngine, classify, isTrueSacrifice, whiteCp, winPct, type MoveClass } from '../engine/stockfish'
import { matchOpening } from '../engine/openingBook'
import { getFxMode, settings, useBoardGame, type FxMode } from '../game/useBoardGame'
import { addCoins, useShop } from '../store/shop'
import { BOT_ELOS, recordGameResult, useElo } from '../store/elo'
import { useAuth } from '../store/auth'
import { useFounder } from '../store/founder'
import { recordMoveTelemetry } from '../store/anticheat'
import { go } from '../router'
import { useLang } from '../i18n'
import { playCoin, playDraw, playLose, playPrismatic, playWin } from '../game/sound'
import { showToast } from '../components/Toast'
import { BookIcon, BotIcon, ChartIcon, CrownIcon, FlagIcon, SparkIcon, UserIcon } from '../components/Icons'

const LEVELS = [[0, 1], [0, 1], [1, 2], [3, 3], [7, 6], [11, 9], [16, 12], [20, 16]]
const RANDOM_CHANCE = [0.75, 0.45, 0.2, 0, 0, 0, 0, 0]
const BOT_NAMES = ['Inkling', 'Sketchy', 'Crumple', 'Brushstroke', 'India Ink', 'Atelier', 'Grand Sketch', 'Stockfish 19']

const TIME_MODES = [
  { id: 'bullet', label: '1+0 Bullet', sec: 60 },
  { id: 'blitz3', label: '3+0 Blitz', sec: 180 },
  { id: 'blitz5', label: '5+0 Blitz', sec: 300 },
  { id: 'rapid', label: '10+0 Rapid', sec: 600 },
  { id: 'none', label: '∞', sec: 0 },
]

const fmtClock = (s: number) => {
  const sec = Math.max(0, Math.ceil(s))
  const m = Math.floor(sec / 60)
  const r = sec % 60
  return `${m}:${r < 10 ? '0' : ''}${r}`
}

export default function Play({ mode }: { mode: 'bot' | 'local' }) {
  const { t, lang } = useLang()
  const isTh = lang === 'th'
  const G = useBoardGame()
  const { g } = G
  const { finisher, captureFx, moveFx } = useShop()
  const { user } = useAuth()
  const founder = useFounder(user)
  const elo = useElo()

  const [humanColor, setHumanColor] = useState<'w' | 'b'>('w')
  const [level, setLevel] = useState(() => settings.get('level', 2))
  const [orientation, setOrientation] = useState<'w' | 'b'>('w')
  const [timeId, setTimeId] = useState(() => settings.get('timeId', 'blitz5'))
  const baseSec = TIME_MODES.find((x) => x.id === timeId)?.sec ?? 300
  const [clocks, setClocks] = useState<{ w: number; b: number }>({ w: baseSec, b: baseSec })
  const [timedOut, setTimedOut] = useState<'w' | 'b' | null>(null)
  const [resigned, setResigned] = useState<'w' | 'b' | null>(null)
  const [premoveOn, setPremoveOn] = useState(() => settings.get('premove', true))
  const [effects, setEffects] = useState(() => settings.get('effects', true))
  const [sound, setSound] = useState(() => settings.get('sound', true))
  const [animMs, setAnimMs] = useState(() => settings.get('anim', 220))
  const [fxMode, setFxMode] = useState<FxMode>(() => getFxMode())
  const [zen, setZen] = useState(false)
  const [premove, setPremove] = useState<[Square, Square] | null>(null)
  const premoveRef = useRef<[Square, Square] | null>(null)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [openingName, setOpeningName] = useState<string | null>(null)
  const [evalCp, setEvalCp] = useState(20)
  const [classes, setClasses] = useState<(MoveClass | undefined)[]>([])
  const classesRef = useRef<(MoveClass | undefined)[]>([])
  const [cutscene, setCutscene] = useState<{ winner: 'w' | 'b'; piece: string } | null>(null)
  const [kuzCutscene, setKuzCutscene] = useState(false)
  const [gameOverInfo, setGameOverInfo] = useState<{
    title: string; reason: string; coins: number; rating: number; provisional: boolean; gamesPlayed: number; delta: number; kuzSlayer?: boolean
  } | null>(null)
  const lastEval = useRef<{ fen: string; cp: number; best: string; second: number | null }>({ fen: '', cp: 20, best: '', second: null })
  const evalQueue = useRef(Promise.resolve())
  const clockPausedUntil = useRef(0)
  const moveStartAt = useRef(performance.now())
  const engine = getEngine()

  useEffect(() => {
    settings.set('level', level); settings.set('timeId', timeId)
    settings.set('premove', premoveOn); settings.set('effects', effects)
    settings.set('sound', sound); settings.set('anim', animMs); settings.set('fxMode', fxMode)
  }, [level, timeId, premoveOn, effects, sound, animMs, fxMode])

  const cycleFxMode = () => {
    const order: FxMode[] = ['crisp', 'cinema', 'minimal', 'off']
    const next = order[(order.indexOf(fxMode) + 1) % order.length]
    setFxMode(next)
    if (next !== 'off' && !effects) setEffects(true)
    settings.set('fxMode', next)
  }
  const fxLabels: Record<FxMode, string> = {
    crisp: isTh ? 'VFX: คมไว' : 'VFX: Crisp',
    cinema: isTh ? 'VFX: จัดเต็ม' : 'VFX: Cinema',
    minimal: isTh ? 'VFX: เบา' : 'VFX: Minimal',
    off: isTh ? 'VFX: ปิด' : 'VFX: Off',
  }

  useEffect(() => { evaluate(null) }, [])

  // Live countdown clock for Bullet / Blitz / Rapid (pauses during piece animations & cutscenes!)
  useEffect(() => {
    if (baseSec === 0 || g.isGameOver() || timedOut || resigned || kuzCutscene || g.history().length === 0) return
    const id = setInterval(() => {
      if (performance.now() < clockPausedUntil.current) return
      const turn = g.turn()
      setClocks((prev) => ({ ...prev, [turn]: Math.max(0, prev[turn] - 0.25) }))
    }, 250)
    return () => clearInterval(id)
  }, [baseSec, G.fen, timedOut, resigned, kuzCutscene])

  const triggerUnleashKuz = () => {
    if (!founder.verified || founder.kuzActive) return
    playPrismatic()
    setKuzCutscene(true)
    founder.activateKuzBoss()
    clockPausedUntil.current = performance.now() + 2000
    // Reset board 1 time and give opponent White while Founder enters on Black as DEV Kuz
    const s = TIME_MODES.find((x) => x.id === timeId)?.sec ?? 300
    G.load(); setClasses([]); classesRef.current = []; setPm(null); setEvalCp(20); setGameOverInfo(null)
    setCutscene(null); setTimedOut(null); setResigned(null); setOpeningName(null); setClocks({ w: s, b: s })
    lastEval.current = { fen: '', cp: 20, best: '', second: null }
    setHumanColor('b'); setOrientation('b')
    showToast(isTh ? 'Kuz ตื่นขึ้นแล้ว! อีกฝ่ายได้เดินขาว (Prismatic VFX Active)' : 'KUZ UNLEASHED! Opponent plays White · Prismatic VFX Active!')
    setTimeout(() => { setKuzCutscene(false); evaluate(null) }, 1850)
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

  const finalizeOutcome = (result: 'win' | 'loss' | 'draw', title: string, reason: string, coins: number, isCheckmate = false) => {
    settings.set('lastGame', g.pgn())
    const mult = founder.lifetimePremium ? 2 : 1
    addCoins(coins * mult)

    // Kuz Slayer is awarded ONLY to a challenger defeating Kuz in PvP (local 2P challenger), never when the Founder loses to a bot!
    let kuzSlayer = false
    if (mode === 'local' && founder.kuzActive && result === 'loss') {
      founder.grantKuzSlayerReward()
      kuzSlayer = true
    }

    const hist = g.history({ verbose: true }) as Move[]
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
        totalPlayerMoves,
      })
      nextRating = res.nextState.rating
      provisional = res.nextState.provisional
      gamesPlayed = res.nextState.gamesPlayed
      delta = res.delta
    }

    const delay = isCheckmate ? 1750 : 650
    setTimeout(() => {
      playCoin()
      if (result === 'win') playWin()
      else if (result === 'draw') playDraw()
      else playLose()
      setGameOverInfo({ title, reason, coins: coins * mult, rating: nextRating, provisional, gamesPlayed, delta, kuzSlayer })
    }, delay)
  }

  useEffect(() => {
    if (baseSec === 0 || g.isGameOver() || timedOut || resigned) return
    const turn = g.turn()
    if (clocks[turn] > 0) return
    setTimedOut(turn)
    const winner: 'w' | 'b' = turn === 'w' ? 'b' : 'w'
    const result: 'win' | 'loss' = mode === 'local' || winner === humanColor ? 'win' : 'loss'
    const title = mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : winner === humanColor ? t('win_title') : t('loss_title')
    const coins = result === 'win' ? 50 : 10
    finalizeOutcome(result, title, t('timeout_title'), coins, false)
  }, [clocks, baseSec, timedOut, resigned, mode, humanColor])

  const evaluate = (mv: Move | null, historySnapshot?: string[]) => {
    const run = async () => {
      const before = lastEval.current
      const fenNow = g.fen()
      if (g.isGameOver()) {
        const cp = g.isCheckmate() ? (g.turn() === 'w' ? -10000 : 10000) : 0
        setEvalCp(cp); if (mv) finishClass(mv, before, cp, historySnapshot); return
      }
      const r = await engine.analyse(fenNow, { depth: 12, multipv: 2 })
      if (g.fen() !== fenNow) return
      const cp = whiteCp(r, g.turn())
      setEvalCp(cp)
      if (mv) finishClass(mv, before, cp, historySnapshot)
      lastEval.current = { fen: fenNow, cp, best: r.bestmove, second: r.lines[1] ? whiteCp(r.lines[1], g.turn()) : null }
    }
    evalQueue.current = evalQueue.current.then(run).catch(() => {})
    return evalQueue.current
  }

  // Silent background classification for Elo accuracy & Game Over summary — NEVER displayed during active play
  const finishClass = (mv: Move, before: typeof lastEval.current, cp: number, historySnapshot?: string[]) => {
    const histSans = historySnapshot ?? g.history()
    const book = matchOpening(histSans)
    if (book.name) setOpeningName(book.name)
    if (!book.isBook && before.fen !== mv.before) return
    const isBest = before.best === mv.from + mv.to + (mv.promotion ?? '')
    const sacrifice = isTrueSacrifice(g, mv)
    const s = mv.color === 'w' ? 1 : -1
    const secondGap = before.second != null ? winPct(s * before.cp) - winPct(s * before.second) : 0
    const onlyMove = secondGap > 20
    const moveNumber = Math.ceil(histSans.length / 2)
    const cls = classify({ before: before.cp, after: cp, mover: mv.color, isBest, sacrifice, onlyMove, secondGap, moveNumber, isBook: book.isBook })
    setClasses((c) => {
      const n = [...c]
      n[histSans.length - 1] = cls
      classesRef.current = n
      return n
    })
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
      if (g.isCheckmate() && winner && settings.get('cutscenes', true)) {
        setCutscene({ winner, piece: mv.piece })
        setTimeout(() => setCutscene(null), 1650)
      }
      finalizeOutcome(result, title, reason, coins, g.isCheckmate())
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
    const isTop = lastEval.current.best === uci
    const mv = G.play({ from, to, promotion }, { isLocalPlayer: true, prismatic: founder.kuzActive })
    if (mv) {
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
      if (pm) setTimeout(() => { if (G.dests(pm[0]).includes(pm[1])) doMove(pm[0], pm[1]) }, 80)
    }

    // True beginner levels play human-like random legal moves most of the time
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

    engine.analyse(f, { skill, depth }).then((r) => {
      if (cancelled || g.fen() !== f) return
      setTimeout(() => {
        playBotMove({ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), promotion: r.bestmove[4] || undefined })
      }, Math.max(0, 400 - (performance.now() - t0)))
    })
    return () => { cancelled = true }
  }, [G.fen, mode, humanColor, level, timedOut, resigned])

  const reset = (color = humanColor, nextTimeId = timeId) => {
    founder.deactivateKuzBoss()
    const s = TIME_MODES.find((x) => x.id === nextTimeId)?.sec ?? 300
    G.load(); setClasses([]); classesRef.current = []; setPm(null); setEvalCp(20); setGameOverInfo(null)
    setCutscene(null); setKuzCutscene(false); setTimedOut(null); setResigned(null); setOpeningName(null); setClocks({ w: s, b: s })
    lastEval.current = { fen: '', cp: 20, best: '', second: null }
    setHumanColor(color); setOrientation(color)
    setTimeout(() => evaluate(null))
  }

  const undo = () => {
    if (timedOut || resigned) return
    g.undo(); if (mode === 'bot' && g.turn() !== humanColor) g.undo()
    G.sync(); setClasses((c) => { const n = c.slice(0, g.history().length); classesRef.current = n; return n }); setPm(null)
    lastEval.current = { fen: '', cp: 0, best: '', second: null }; evaluate(null)
  }

  // Resign shows the GameOverModal first instead of jumping directly to Game Review
  const resign = () => {
    if (g.isGameOver() || timedOut || resigned) return
    if (settings.get('confirmResign', false) && !window.confirm(isTh ? 'ยืนยันการยอมแพ้เกมนี้?' : 'Resign this game?')) return
    const whoResigned = mode === 'local' ? g.turn() : humanColor
    setResigned(whoResigned)
    const winner: 'w' | 'b' = whoResigned === 'w' ? 'b' : 'w'
    const title = mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : t('loss_title')
    finalizeOutcome('loss', title, t('resign'), 10, false)
  }

  const status = resigned ? t('resign')
    : timedOut ? t('timeout_title')
    : g.isCheckmate() ? (g.turn() === 'w' ? t('checkmate_b') : t('checkmate_w'))
    : g.isStalemate() ? t('stalemate') : g.isThreefoldRepetition() ? t('draw_rep') : g.isInsufficientMaterial() ? t('draw_insuf') : g.isDraw() ? t('draw_50')
    : (g.turn() === 'w' ? t('white_to_move') : t('black_to_move')) + (g.inCheck() ? t('in_check') : '')

  const evalPct = Math.max(3, Math.min(97, winPct(evalCp)))
  const sans = g.history()
  const gameDone = g.isGameOver() || !!timedOut || !!resigned
  const movable = mode === 'local' ? g.turn() : humanColor
  const topCol = orientation === 'w' ? 'b' : 'w'
  const botCol = orientation
  const showLiveEval = settings.get('liveEval', false)

  return (
    <main className={`arena ${zen ? 'zen' : ''}`}>
      {zen && (
        <button type="button" className="zen-exit" onClick={() => setZen(false)}>
          {isTh ? 'แสดงแผงควบคุม' : 'Show Sidebar'}
        </button>
      )}
      {showLiveEval && (
        <div className="evalbar" title={(evalCp / 100).toFixed(1)}>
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
              <><UserIcon size={16} /> <b>{topCol === 'w' ? 'White' : 'Black'}</b></>
            )}
          </div>
          {baseSec > 0 && <div className={`clock ${g.turn() === topCol && !gameDone ? 'active' : ''} ${clocks[topCol] < 15 ? 'low' : ''}`}>{fmtClock(clocks[topCol])}</div>}
        </div>
        <Board
          pieces={G.pieces} orientation={orientation}
          movableColor={gameDone || kuzCutscene ? null : movable} sideToMove={g.turn()}
          dests={G.dests} onMove={(f, t) => doMove(f, t)}
          onPremove={premoveOn && mode === 'bot' ? (f, t) => setPm([f, t]) : undefined}
          premove={premove} lastMove={G.last ? [G.last.from, G.last.to] : null}
          checkSq={G.checkSq} badge={null} fx={G.fx} fxKey={G.fxKey}
          finisher={finisher} captureFx={captureFx} moveFx={moveFx}
          prismatic={founder.kuzActive}
          moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent} paperMoveEvent={G.paperMoveEvent} animMs={animMs}
        />
        <div className="player-bar">
          <div className="player">
            <span className={`turn-dot ${g.turn() === botCol && !gameDone ? 'on' : ''}`} />
            <UserIcon size={16} /> <b>{mode === 'bot' ? t('you') : (botCol === 'w' ? 'White' : 'Black')}</b>{' '}
            {mode === 'bot' && (
              <span className={`rank-badge mini ${elo.tier.isHighElo ? 'high-elo-glow' : ''}`} style={{ color: elo.tier.color, background: elo.tier.bg, borderColor: elo.tier.color }}>
                {elo.formatted} {elo.provisional ? `(${elo.gamesPlayed}/10)` : elo.tier.code}
              </span>
            )}
            {zen && (
              <button type="button" className="mini-chip" onClick={cycleFxMode}>
                <SparkIcon size={12} /> {fxLabels[fxMode]}
              </button>
            )}
          </div>
          {baseSec > 0 && <div className={`clock ${g.turn() === botCol && !gameDone ? 'active' : ''} ${clocks[botCol] < 15 ? 'low' : ''}`}>{fmtClock(clocks[botCol])}</div>}
        </div>
      </div>
      <aside className="panel">
        <div className="arena-head">
          <div className="status">{status}</div>
          <div className="arena-pills">
            <button type="button" className="mini-chip" onClick={cycleFxMode} title={isTh ? 'สลับความเข้มข้นเอฟเฟกต์' : 'Cycle VFX Intensity'}>
              <SparkIcon size={12} /> {fxLabels[fxMode]}
            </button>
            <button type="button" className="mini-chip" onClick={() => setZen(true)} title="Zen Focus Mode">
              {isTh ? 'โฟกัส' : 'Zen'}
            </button>
          </div>
        </div>
        {openingName && <div className="opening-tag"><BookIcon size={14} /> {openingName}</div>}

        {gameDone && (
          <button className="on big go-review-btn" onClick={() => { settings.set('lastGame', g.pgn()); go('analysis') }}>
            <ChartIcon size={16} /> {t('analyze_game')}
          </button>
        )}

        <div className="row">
          <button onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>⇅ {t('flip')}</button>
          <button onClick={undo}>↶ {t('undo')}</button>
          <button onClick={() => reset()}>{t('new_game')}</button>
          {!gameDone && sans.length > 0 && <button onClick={resign}><FlagIcon size={14} /> {t('resign')}</button>}
        </div>

        <ol className="moves">
          {sans.length === 0 ? (
            <li className="moves-empty">{isTh ? 'เดินหมากแรกเพื่อเริ่มบันทึกตาเดิน' : 'Make the first move to record notation.'}</li>
          ) : (
            sans.reduce<ReactNode[]>((acc, m, i) => {
              if (i % 2 === 0) acc.push(<li key={i}><span>{m}</span><span>{sans[i + 1]}</span></li>)
              return acc
            }, [])
          )}
        </ol>

        <details open={sans.length === 0}>
          <summary>{isTh ? 'เวลา & ระดับบอท' : 'Time Control & Match Setup'}</summary>
          <div className="row">
            {TIME_MODES.map((tm) => (
              <button key={tm.id} className={timeId === tm.id ? 'on' : ''} style={{ padding: '4px 6px', fontSize: '.78rem' }}
                onClick={() => { setTimeId(tm.id); reset(humanColor, tm.id) }}>{tm.label}</button>
            ))}
          </div>
          {mode === 'bot' && (
            <>
              <div className="row" title={isTh ? 'เลือกระดับอย่างรวดเร็ว (รวมโหมด High Elo 1850+)' : 'Quick Tier Presets'}>
                <button className={level <= 1 ? 'on' : ''} style={{ fontSize: '.76rem', padding: '4px 6px' }} onClick={() => setLevel(0)}>
                  {isTh ? 'มือใหม่ (400)' : 'Beginner'}
                </button>
                <button className={level >= 2 && level <= 4 ? 'on' : ''} style={{ fontSize: '.76rem', padding: '4px 6px' }} onClick={() => setLevel(3)}>
                  {isTh ? 'ระดับคลับ (1250)' : 'Club'}
                </button>
                <button className={level >= 5 ? 'on' : ''} style={{ fontSize: '.76rem', padding: '4px 6px' }} onClick={() => setLevel(6)}>
                  {isTh ? 'โปร High Elo (2150)' : 'Master 1850+'}
                </button>
              </div>
              <label>{t('bot_level')}: {level + 1} — {BOT_NAMES[level]} ({BOT_ELOS[level]} Elo)
                <input type="range" min={0} max={7} value={level} onChange={(e) => setLevel(+e.target.value)} />
              </label>
              <div className="row">
                <button onClick={() => reset('w')}>{t('play_white')}</button>
                <button onClick={() => reset('b')}>{t('play_black')}</button>
              </div>
            </>
          )}
        </details>

        {founder.verified && !founder.kuzActive && (
          <button className="prismatic-btn" onClick={triggerUnleashKuz} title="Ctrl+Shift+K">
            <CrownIcon size={14} /> {isTh ? 'เปิดใช้งานร่าง Kuz (Prismatic + ยกขาวให้อีกฝ่าย)' : 'Unleash Kuz (Reset · Play Black · Prismatic)'}
          </button>
        )}
        <details>
          <summary>{t('settings')}</summary>
          <label><input type="checkbox" checked={premoveOn} onChange={(e) => { setPremoveOn(e.target.checked); setPm(null) }} /> {t('set_premove')}</label>
          <label><input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> {t('set_fx')}</label>
          <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t('set_sound')}</label>
          <label>{t('set_anim')}: {animMs}ms
            <input type="range" min={80} max={600} step={20} value={animMs} onChange={(e) => setAnimMs(+e.target.value)} />
          </label>
        </details>
        <p className="hint">{t('hint_controls')}</p>
      </aside>
      {promo && <PromotionPicker color={g.turn()} onCancel={() => { setPromo(null); G.sync() }} onPick={(p) => { const [f, t] = promo; setPromo(null); doMove(f, t, p) }} />}
      {kuzCutscene && <KuzAwakenCutscene />}
      {cutscene && <CheckmateCutscene winner={cutscene.winner} piece={cutscene.piece} finisher={finisher} prismatic={founder.kuzActive} />}
      <CaptureCutscene event={G.specialCapture} prismatic={founder.kuzActive} />
      {gameOverInfo && (
        <GameOverModal
          title={gameOverInfo.title}
          reason={gameOverInfo.reason}
          coinsEarned={gameOverInfo.coins}
          rating={gameOverInfo.rating}
          provisional={gameOverInfo.provisional}
          gamesPlayed={gameOverInfo.gamesPlayed}
          ratingDelta={gameOverInfo.delta}
          kuzSlayerBanner={gameOverInfo.kuzSlayer}
          classes={classes}
          onAnalyze={() => { setGameOverInfo(null); settings.set('lastGame', g.pgn()); go('analysis') }}
          onRematch={() => reset()}
          onNewGame={() => reset(mode === 'bot' ? (humanColor === 'w' ? 'b' : 'w') : 'w')}
          onClose={() => setGameOverInfo(null)}
        />
      )}
    </main>
  )
}
