import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Move, Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { GameOverModal } from '../components/GameOverModal'
import { CheckmateCutscene } from '../components/CheckmateCutscene'
import { getEngine, classify, whiteCp, winPct, type MoveClass } from '../engine/stockfish'
import { matchOpening } from '../engine/openingBook'
import { BADGE } from '../components/badges'
import { useBoardGame, settings } from '../game/useBoardGame'
import { addCoins } from '../store/shop'
import { go } from '../router'
import { useLang } from '../i18n'
import { playBlunder, playBrilliant, playCoin } from '../game/sound'
import { BookIcon, BotIcon, ChartIcon, FlagIcon, UserIcon } from '../components/Icons'

const LEVELS = [[0, 1], [3, 2], [6, 4], [9, 6], [12, 8], [15, 10], [18, 13], [20, 18]]
const BOT_NAMES = ['Inkling', 'Sketchy', 'Crumple', 'Brushstroke', 'India Ink', 'Atelier', 'Grand Sketch', 'Stockfish 19']
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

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
  const { t } = useLang()
  const G = useBoardGame()
  const { g } = G
  const [humanColor, setHumanColor] = useState<'w' | 'b'>('w')
  const [level, setLevel] = useState(settings.get('level', 3))
  const [orientation, setOrientation] = useState<'w' | 'b'>('w')
  const [timeId, setTimeId] = useState(settings.get('timeId', 'blitz5'))
  const baseSec = TIME_MODES.find((x) => x.id === timeId)?.sec ?? 300
  const [clocks, setClocks] = useState<{ w: number; b: number }>({ w: baseSec, b: baseSec })
  const [timedOut, setTimedOut] = useState<'w' | 'b' | null>(null)
  const [premoveOn, setPremoveOn] = useState(settings.get('premove', true))
  const [coach, setCoach] = useState(settings.get('coach', true))
  const [effects, setEffects] = useState(settings.get('effects', true))
  const [sound, setSound] = useState(settings.get('sound', true))
  const [animMs, setAnimMs] = useState(settings.get('anim', 220))
  const [premove, setPremove] = useState<[Square, Square] | null>(null)
  const premoveRef = useRef<[Square, Square] | null>(null)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [badge, setBadge] = useState<{ sq: Square; cls: MoveClass } | null>(null)
  const [openingName, setOpeningName] = useState<string | null>(null)
  const [evalCp, setEvalCp] = useState(20)
  const [classes, setClasses] = useState<(MoveClass | undefined)[]>([])
  const [cutscene, setCutscene] = useState<{ winner: 'w' | 'b'; piece: string } | null>(null)
  const [gameOverInfo, setGameOverInfo] = useState<{ title: string; reason: string; coins: number; rating: number; delta: number } | null>(null)
  const [rating, setRating] = useState(() => settings.get('rating', 1200))
  const lastEval = useRef<{ fen: string; cp: number; best: string; second: number | null }>({ fen: '', cp: 20, best: '', second: null })
  const evalQueue = useRef(Promise.resolve())
  const engine = getEngine()

  useEffect(() => {
    settings.set('level', level); settings.set('timeId', timeId)
    settings.set('premove', premoveOn); settings.set('coach', coach)
    settings.set('effects', effects); settings.set('sound', sound); settings.set('anim', animMs)
  }, [level, timeId, premoveOn, coach, effects, sound, animMs])

  useEffect(() => { evaluate(null) }, [])

  // Live countdown clock for Bullet / Blitz / Rapid
  useEffect(() => {
    if (baseSec === 0 || g.isGameOver() || timedOut || g.history().length === 0) return
    const id = setInterval(() => {
      const turn = g.turn()
      setClocks((prev) => ({ ...prev, [turn]: Math.max(0, prev[turn] - 0.25) }))
    }, 250)
    return () => clearInterval(id)
  }, [baseSec, G.fen, timedOut])

  useEffect(() => {
    if (baseSec === 0 || g.isGameOver() || timedOut) return
    const turn = g.turn()
    if (clocks[turn] > 0) return
    setTimedOut(turn)
    const winner: 'w' | 'b' = turn === 'w' ? 'b' : 'w'
    const title = mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : winner === humanColor ? t('win_title') : t('loss_title')
    const coins = mode === 'local' || winner === humanColor ? 50 : 10
    const delta = mode === 'local' || winner === humanColor ? 12 : -8
    const nextRating = Math.max(400, rating + delta)
    setRating(nextRating); settings.set('rating', nextRating); addCoins(coins); playCoin()
    settings.set('lastGame', g.pgn())
    setGameOverInfo({ title, reason: t('timeout_title'), coins, rating: nextRating, delta })
  }, [clocks, baseSec, timedOut, mode, humanColor])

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

  const finishClass = (mv: Move, before: typeof lastEval.current, cp: number, historySnapshot?: string[]) => {
    const histSans = historySnapshot ?? g.history()
    const book = matchOpening(histSans)
    if (book.name) setOpeningName(book.name)
    if (!book.isBook && before.fen !== mv.before) return
    const isBest = before.best === mv.from + mv.to + (mv.promotion ?? '')
    const attackers = g.attackers(mv.to, g.turn())
    const cheaper = attackers.some((a) => VAL[g.get(a)!.type] < VAL[mv.piece])
    const defended = g.attackers(mv.to, mv.color).length > 0
    const sacrifice = attackers.length > 0 && (cheaper || !defended) && VAL[mv.piece] > (mv.captured ? VAL[mv.captured] : 0) + 1
    const s = mv.color === 'w' ? 1 : -1
    const onlyMove = before.second != null && winPct(s * before.cp) - winPct(s * before.second) > 20
    const cls = classify({ before: before.cp, after: cp, mover: mv.color, isBest, sacrifice, onlyMove, isBook: book.isBook })
    if (coach) setBadge({ sq: mv.to, cls })
    if (mode === 'local' || mv.color === humanColor) {
      if (cls === 'brilliant') { addCoins(15); playBrilliant() }
      else if (cls === 'great') { addCoins(5); playBrilliant() }
      else if (cls === 'blunder') playBlunder()
    }
    setClasses((c) => { const n = [...c]; n[histSans.length - 1] = cls; return n })
  }

  const afterMove = (mv: Move) => {
    setBadge(null)
    const snap = g.history()
    const book = matchOpening(snap)
    if (book.name) setOpeningName(book.name)
    evaluate(mv, snap)
    if (g.isGameOver()) {
      settings.set('lastGame', g.pgn())
      const winner = g.isCheckmate() ? (g.turn() === 'w' ? 'b' : 'w') : null
      const title = winner == null ? t('draw_title') : mode === 'local' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : winner === humanColor ? t('win_title') : t('loss_title')
      const reason = g.isCheckmate() ? 'Checkmate' : g.isStalemate() ? t('stalemate') : g.isThreefoldRepetition() ? t('draw_rep') : g.isInsufficientMaterial() ? t('draw_insuf') : t('draw_50')
      const coins = winner == null ? 20 : (mode === 'local' || winner === humanColor ? 50 : 10)
      const delta = winner == null ? 2 : (mode === 'local' || winner === humanColor ? 12 : -8)
      const nextRating = Math.max(400, rating + delta)
      setRating(nextRating); settings.set('rating', nextRating)
      addCoins(coins)
      if (g.isCheckmate() && winner) {
        setCutscene({ winner, piece: mv.piece })
        setTimeout(() => setCutscene(null), 1650)
      }
      setTimeout(() => { playCoin(); setGameOverInfo({ title, reason, coins, rating: nextRating, delta }) }, g.isCheckmate() ? 1750 : 900)
    }
  }
  const doMove = (from: Square, to: Square, promotion?: string) => {
    if (timedOut) return false
    if (!promotion && G.needsPromo(from, to)) { setPromo([from, to]); return true }
    const mv = G.play({ from, to, promotion })
    if (mv) afterMove(mv)
    return !!mv
  }
  const setPm = (pm: [Square, Square] | null) => { premoveRef.current = pm; setPremove(pm) }

  useEffect(() => {
    if (mode !== 'bot' || g.isGameOver() || timedOut || g.turn() === humanColor) return
    const [skill, depth] = LEVELS[level]
    const f = g.fen()
    let cancelled = false
    const t0 = performance.now()
    engine.analyse(f, { skill, depth }).then((r) => {
      if (cancelled || g.fen() !== f) return
      setTimeout(() => {
        if (g.fen() !== f) return
        const mv = G.play({ from: r.bestmove.slice(0, 2), to: r.bestmove.slice(2, 4), promotion: r.bestmove[4] || undefined })
        if (!mv) return
        afterMove(mv)
        const pm = premoveRef.current
        setPm(null)
        if (pm) setTimeout(() => { if (G.dests(pm[0]).includes(pm[1])) doMove(pm[0], pm[1]) }, 80)
      }, Math.max(0, 400 - (performance.now() - t0)))
    })
    return () => { cancelled = true }
  }, [G.fen, mode, humanColor, level, timedOut])

  const reset = (color = humanColor, nextTimeId = timeId) => {
    const s = TIME_MODES.find((x) => x.id === nextTimeId)?.sec ?? 300
    G.load(); setClasses([]); setBadge(null); setPm(null); setEvalCp(20); setGameOverInfo(null)
    setCutscene(null); setTimedOut(null); setOpeningName(null); setClocks({ w: s, b: s })
    lastEval.current = { fen: '', cp: 20, best: '', second: null }
    setHumanColor(color); setOrientation(color)
    setTimeout(() => evaluate(null))
  }
  const undo = () => {
    if (timedOut) return
    g.undo(); if (mode === 'bot' && g.turn() !== humanColor) g.undo()
    G.sync(); setClasses((c) => c.slice(0, g.history().length)); setBadge(null); setPm(null)
    lastEval.current = { fen: '', cp: 0, best: '', second: null }; evaluate(null)
  }
  const resign = () => { settings.set('lastGame', g.pgn()); go('analysis') }

  const status = timedOut ? t('timeout_title')
    : g.isCheckmate() ? (g.turn() === 'w' ? t('checkmate_b') : t('checkmate_w'))
    : g.isStalemate() ? t('stalemate') : g.isThreefoldRepetition() ? t('draw_rep') : g.isInsufficientMaterial() ? t('draw_insuf') : g.isDraw() ? t('draw_50')
    : (g.turn() === 'w' ? t('white_to_move') : t('black_to_move')) + (g.inCheck() ? t('in_check') : '')
  const evalPct = Math.max(3, Math.min(97, winPct(evalCp)))
  const sans = g.history()
  const tag = (i: number) => classes[i] ? <i style={{ color: BADGE[classes[i]!].color }}>{BADGE[classes[i]!].glyph}</i> : null
  const gameDone = g.isGameOver() || !!timedOut
  const movable = mode === 'local' ? g.turn() : humanColor
  const topCol = orientation === 'w' ? 'b' : 'w'
  const botCol = orientation

  return (
    <main>
      <div className="evalbar" title={(evalCp / 100).toFixed(1)}>
        <div style={{ height: `${orientation === 'w' ? 100 - evalPct : evalPct}%` }} />
      </div>
      <div className="board-col">
        <div className="player-bar">
          <div className="player">
            {mode === 'bot' ? <><BotIcon size={16} /> {BOT_NAMES[level]} <small>Lv.{level + 1}</small></> : <><UserIcon size={16} /> {topCol === 'w' ? 'White' : 'Black'}</>}
          </div>
          {baseSec > 0 && <div className={`clock ${g.turn() === topCol && !gameDone ? 'active' : ''} ${clocks[topCol] < 15 ? 'low' : ''}`}>{fmtClock(clocks[topCol])}</div>}
        </div>
        <Board
          pieces={G.pieces} orientation={orientation}
          movableColor={gameDone ? null : movable} sideToMove={g.turn()}
          dests={G.dests} onMove={(f, t) => doMove(f, t)}
          onPremove={premoveOn && mode === 'bot' ? (f, t) => setPm([f, t]) : undefined}
          premove={premove} lastMove={G.last ? [G.last.from, G.last.to] : null}
          checkSq={G.checkSq} badge={badge} fx={G.fx} fxKey={G.fxKey} moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent} animMs={animMs}
        />
        <div className="player-bar">
          <div className="player">
            <UserIcon size={16} /> {mode === 'bot' ? t('you') : (botCol === 'w' ? 'White' : 'Black')}
          </div>
          {baseSec > 0 && <div className={`clock ${g.turn() === botCol && !gameDone ? 'active' : ''} ${clocks[botCol] < 15 ? 'low' : ''}`}>{fmtClock(clocks[botCol])}</div>}
        </div>
      </div>
      <aside className="panel">
        <div className="status">{status}</div>
        {openingName && <div className="opening-tag"><BookIcon size={14} /> {openingName}</div>}
        {badge && <div className="coachline" style={{ borderColor: BADGE[badge.cls].color }}><b style={{ background: BADGE[badge.cls].color }}>{BADGE[badge.cls].glyph}</b>{BADGE[badge.cls].label}</div>}
        {gameDone && <button className="on big" onClick={() => go('analysis')}><ChartIcon size={16} /> {t('analyze_game')}</button>}

        <div className="row">
          {TIME_MODES.map((tm) => (
            <button key={tm.id} className={timeId === tm.id ? 'on' : ''} style={{ padding: '4px 6px', fontSize: '.78rem' }}
              onClick={() => { setTimeId(tm.id); reset(humanColor, tm.id) }}>{tm.label}</button>
          ))}
        </div>

        {mode === 'bot' && (
          <>
            <label>{t('bot_level')}: {level + 1} — {BOT_NAMES[level]}
              <input type="range" min={0} max={7} value={level} onChange={(e) => setLevel(+e.target.value)} />
            </label>
            <div className="row">
              <button onClick={() => reset('w')}>{t('play_white')}</button>
              <button onClick={() => reset('b')}>{t('play_black')}</button>
            </div>
          </>
        )}
        <div className="row">
          <button onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>⇅ {t('flip')}</button>
          <button onClick={undo}>↶ {t('undo')}</button>
          <button onClick={() => reset()}>{t('new_game')}</button>
          {!gameDone && sans.length > 0 && <button onClick={resign}><FlagIcon size={14} /> {t('resign')}</button>}
        </div>
        <details>
          <summary>{t('settings')}</summary>
          <label><input type="checkbox" checked={premoveOn} onChange={(e) => { setPremoveOn(e.target.checked); setPm(null) }} /> {t('set_premove')}</label>
          <label><input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} /> {t('set_coach')}</label>
          <label><input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> {t('set_fx')}</label>
          <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t('set_sound')}</label>
          <label>{t('set_anim')}: {animMs}ms
            <input type="range" min={80} max={600} step={20} value={animMs} onChange={(e) => setAnimMs(+e.target.value)} />
          </label>
        </details>
        <ol className="moves">
          {sans.reduce<ReactNode[]>((acc, m, i) => {
            if (i % 2 === 0) acc.push(<li key={i}><span>{m}{tag(i)}</span><span>{sans[i + 1]}{tag(i + 1)}</span></li>)
            return acc
          }, [])}
        </ol>
        <p className="hint">{t('hint_controls')}</p>
      </aside>
      {promo && <PromotionPicker color={g.turn()} onCancel={() => { setPromo(null); G.sync() }} onPick={(p) => { const [f, t] = promo; setPromo(null); doMove(f, t, p) }} />}
      {cutscene && <CheckmateCutscene winner={cutscene.winner} piece={cutscene.piece} />}
      {gameOverInfo && (
        <GameOverModal
          title={gameOverInfo.title}
          reason={gameOverInfo.reason}
          coinsEarned={gameOverInfo.coins}
          rating={gameOverInfo.rating}
          ratingDelta={gameOverInfo.delta}
          classes={classes}
          onAnalyze={() => { setGameOverInfo(null); go('analysis') }}
          onRematch={() => reset()}
          onNewGame={() => reset(mode === 'bot' ? (humanColor === 'w' ? 'b' : 'w') : 'w')}
          onClose={() => setGameOverInfo(null)}
        />
      )}
    </main>
  )
}
