import { useEffect, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Board } from '../components/Board'
import { useBoardGame, settings } from '../game/useBoardGame'
import { getEngine, whiteCp, winPct } from '../engine/stockfish'
import { detectFx } from '../effects/tactics'
import { ding } from '../game/sound'
import { addCoins } from '../store/shop'
import { useLang } from '../i18n'
import { BotIcon, BulbIcon, FlameIcon, SparkIcon } from '../components/Icons'
import { getPlayerPuzzles, type SavedPuzzle } from '../engine/puzzleMiner'

const sideCp = (cp: number, c: 'w' | 'b') => (c === 'w' ? cp : -cp)

// Chess.com-style curated puzzles: `fen` is BEFORE opponent's `setupMove`,
// which plays automatically on load so you see the opponent's mistake highlighted!
const STARTER_PUZZLES: SavedPuzzle[] = [
  {
    id: 'c1',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    setupMove: 'g8f6',
    line: ['h5f7'],
    theme: "Scholar's Mate",
    start: 4,
    source: 'curated',
  },
  {
    id: 'c2',
    fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5',
    setupMove: 'g4d1',
    line: ['c4f7', 'e8e7', 'c3d5'],
    theme: "Légal's Mate",
    start: 6,
    source: 'curated',
  },
  {
    id: 'c3',
    fen: '4kb1r/p2n1ppp/3q4/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15',
    setupMove: 'd6e6',
    line: ['b3b8', 'd7b8', 'd1d8'],
    theme: 'Opera Mate',
    start: 16,
    source: 'curated',
  },
  {
    id: 'c4',
    fen: 'r4r1k/6pp/8/6N1/8/8/5PPP/3R2K1 b - - 0 27',
    setupMove: 'f8g8',
    line: ['g5f7'],
    theme: 'Smothered Mate',
    start: 28,
    source: 'curated',
  },
  {
    id: 'c5',
    fen: '4q1k1/5ppp/p7/8/8/5Q2/5PPP/4R1K1 b - - 0 24',
    setupMove: 'e8d8',
    line: ['f3a8', 'd8a8', 'e1e8'],
    theme: 'Back-Rank Deflection',
    start: 25,
    source: 'curated',
  },
  {
    id: 'c6',
    fen: '3r2k1/5ppp/p7/1p6/8/1P3P2/P4PPP/1R4K1 w - - 0 25',
    setupMove: 'b1d1',
    line: ['d8d1'],
    theme: 'Back-Rank Mate',
    start: 25,
    source: 'curated',
  },
  {
    id: 'c7',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4N3/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',
    setupMove: 'f8c5',
    line: ['e5f7', 'd8e7', 'f7h8'],
    theme: 'Knight Fork (Q & R)',
    start: 5,
    source: 'curated',
  },
  {
    id: 'c8',
    fen: '2kr3r/ppp2ppp/2n1bn2/8/3q4/2N2N2/PP2BPPP/R2Q1RK1 b - - 0 10',
    setupMove: 'd4d5',
    line: ['c3d5'],
    theme: 'Queen Capture',
    start: 11,
    source: 'curated',
  },
]

async function craftPuzzle(onProgress: (s: string) => void, wantHard: boolean): Promise<SavedPuzzle> {
  const E = getEngine()
  for (let attempt = 0; attempt < 20; attempt++) {
    const g = new Chess()
    const maxPly = 18 + Math.floor(Math.random() * 40)
    for (let ply = 0; ply < maxPly && !g.isGameOver(); ply++) {
      onProgress(`${ply + 1}`)
      const fast = await E.analyse(g.fen(), { depth: 5, multipv: 3, skill: 20 })
      const pool = fast.lines.filter((l) => l.pv[0])
      const pick = pool[Math.random() < 0.65 ? 0 : Math.floor(Math.random() * pool.length)]
      const beforeFen = g.fen()
      const u = pick.pv[0]
      const setupMv = g.move(u.length > 4 ? { from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] } : { from: u.slice(0, 2), to: u.slice(2, 4) })
      if (ply < 12 || g.isGameOver()) continue
      const r = await E.analyse(g.fen(), { depth: wantHard ? 14 : 11, multipv: 2 })
      if (r.lines.length < 2) continue
      const me = g.turn()
      const b = winPct(sideCp(whiteCp(r.lines[0], me), me))
      const s2 = winPct(sideCp(whiteCp(r.lines[1], me), me))
      if (b - s2 >= 22 && b >= 62 && r.lines[0].pv.length >= 1) {
        const line = r.lines[0].pv.slice(0, wantHard ? 5 : 3)
        if (line.length % 2 === 0) line.pop()
        const t = new Chess(g.fen()); const mv = t.move({ from: line[0].slice(0, 2), to: line[0].slice(2, 4), promotion: line[0][4] })
        const fx = detectFx(t, mv)[0]
        const theme = t.isCheckmate() ? 'Mate in 1' : r.lines[0].mate && r.lines[0].mate > 0 ? `Mate in ${r.lines[0].mate}` : fx?.title ?? (mv.captured ? 'Winning Capture' : 'Best Move')
        return {
          id: 'bot-' + Date.now(),
          fen: beforeFen,
          setupMove: setupMv.from + setupMv.to + (setupMv.promotion ?? ''),
          line,
          theme,
          start: g.moveNumber(),
          source: 'bot',
        }
      }
    }
  }
  throw new Error('no puzzle')
}

export default function Puzzle() {
  const { t, lang } = useLang()
  const G = useBoardGame()
  const { g } = G
  const [source, setSource] = useState<'curated' | 'bot' | 'player'>('curated')
  const idx = useRef(0)
  const [pz, setPz] = useState<SavedPuzzle | null>(null)
  const [busy, setBusy] = useState('')
  const [replaying, setReplaying] = useState(false)
  const [step, setStep] = useState(0)
  const [state, setState] = useState<'play' | 'ok' | 'fail' | 'done'>('play')
  const [failedOnce, setFailedOnce] = useState(false)
  const [hint, setHint] = useState<Square | null>(null)
  const [rating, setRating] = useState(settings.get('pzRating', 1200))
  const [streak, setStreak] = useState(settings.get('pzStreak', 0))
  const [best, setBest] = useState(settings.get('pzBest', 0))
  const [hard, setHard] = useState(false)
  const color = useRef<'w' | 'b'>('w')
  const playerBank = getPlayerPuzzles()

  const loadPuzzle = (p: SavedPuzzle) => {
    G.load(p.fen)
    setPz(p); setState('play'); setStep(0); setFailedOnce(false); setHint(null); setBusy('')
    if (p.setupMove) {
      const c = new Chess(p.fen)
      c.move({ from: p.setupMove.slice(0, 2), to: p.setupMove.slice(2, 4), promotion: p.setupMove[4] })
      color.current = c.turn()
      setReplaying(true)
      setTimeout(() => {
        if (G.g.fen() !== p.fen) return
        G.play({ from: p.setupMove!.slice(0, 2), to: p.setupMove!.slice(2, 4), promotion: p.setupMove![4] })
        setReplaying(false)
      }, 420)
    } else {
      color.current = g.turn()
      setReplaying(false)
    }
  }

  const next = async (modeOverride = source) => {
    if (modeOverride === 'curated') {
      idx.current = (idx.current + 1) % STARTER_PUZZLES.length
      loadPuzzle(STARTER_PUZZLES[idx.current])
      return
    }
    if (modeOverride === 'player') {
      const bank = getPlayerPuzzles()
      if (!bank.length) { loadPuzzle(STARTER_PUZZLES[0]); setSource('curated'); return }
      idx.current = (idx.current + 1) % bank.length
      loadPuzzle(bank[idx.current])
      return
    }
    setBusy(lang === 'th' ? 'กำลังสร้างโจทย์…' : 'Generating puzzle…')
    setState('play'); setStep(0); setFailedOnce(false); setHint(null)
    try {
      const p = await craftPuzzle((ply) => setBusy(lang === 'th' ? `บอทกำลังเล่นเกม… ตาที่ ${ply}` : `Bot playing game… move ${ply}`), hard)
      loadPuzzle(p)
    } catch { setBusy(lang === 'th' ? 'หาโจทย์ไม่เจอ ลองอีกครั้ง' : 'Could not craft puzzle, retry') }
  }

  useEffect(() => { loadPuzzle(STARTER_PUZZLES[0]) }, [])

  const finish = (ok: boolean) => {
    const nr = Math.max(400, rating + (ok ? (failedOnce ? 4 : 14) : -12))
    const ns = ok && !failedOnce ? streak + 1 : 0
    if (ok && !failedOnce) addCoins(15)
    setRating(nr); setStreak(ns); settings.set('pzRating', nr); settings.set('pzStreak', ns)
    if (ns > best) { setBest(ns); settings.set('pzBest', ns) }
  }

  const onMove = (from: Square, to: Square) => {
    if (!pz || state === 'done' || busy || replaying) return false
    const want = pz.line[step]
    const uci = from + to
    const promo = G.needsPromo(from, to) ? (want?.slice(0, 4) === uci && want[4]) || 'q' : undefined
    const before = g.fen()
    const mv = G.play({ from, to, promotion: promo })
    if (!mv) return false
    setHint(null)
    const accept = async () => {
      if (uci + (promo ?? '') === want || g.isCheckmate()) return true
      const [a, b] = await Promise.all([getEngine().analyse(before, { depth: 12 }), getEngine().analyse(g.fen(), { depth: 12 })])
      const me = color.current
      const wb = winPct(me === 'w' ? whiteCp(a, me) : -whiteCp(a, me))
      const wa = winPct(me === 'w' ? whiteCp(b, g.turn()) : -whiteCp(b, g.turn()))
      return wa >= wb - 4
    }
    accept().then((ok) => {
      if (!ok) {
        ding(false); setState('fail'); setFailedOnce(true)
        setTimeout(() => { g.undo(); G.sync(); setState('play') }, 900)
        return
      }
      ding(true); setState('ok')
      const reply = uci + (promo ?? '') === want ? pz.line[step + 1] : null
      if (g.isGameOver() || step + 1 >= pz.line.length) { setState('done'); finish(true); return }
      setTimeout(async () => {
        const r = reply ?? (await getEngine().analyse(g.fen(), { depth: 12 })).bestmove
        G.play({ from: r.slice(0, 2), to: r.slice(2, 4), promotion: r[4] })
        setStep((s) => s + 2); setState('play')
        if (!reply) { const nx = await getEngine().analyse(g.fen(), { depth: 12 }); pz.line[step + 2] = nx.bestmove; if (step + 2 >= pz.line.length) pz.line.push(nx.bestmove) }
      }, 450)
    })
    return true
  }

  const showSolution = () => {
    if (!pz || replaying) return
    setFailedOnce(true)
    const m = pz.line[step]
    G.play({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] })
    setState('done'); finish(false)
  }

  return (
    <main>
      <div className="board-col">
        <Board pieces={G.pieces} orientation={color.current} movableColor={state === 'done' || busy || replaying ? null : color.current} sideToMove={g.turn()}
          dests={G.dests} onMove={onMove} lastMove={G.last ? [G.last.from, G.last.to] : null} checkSq={G.checkSq}
          fx={G.fx} fxKey={G.fxKey} moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent} badge={hint ? { sq: hint, cls: 'best' } : null} />
      </div>
      <aside className="panel">
        <div className="status">Puzzle Bot</div>
        <div className="row">
          <button className={source === 'curated' ? 'on' : ''} onClick={() => { setSource('curated'); idx.current = -1; next('curated') }}>
            <SparkIcon size={15} /> {t('pz_curated')}
          </button>
          <button className={source === 'bot' ? 'on' : ''} onClick={() => { setSource('bot'); next('bot') }}>
            <BotIcon size={15} /> {t('pz_bot')}
          </button>
        </div>
        {playerBank.length > 0 && (
          <button className={source === 'player' ? 'on' : ''} onClick={() => { setSource('player'); idx.current = -1; next('player') }}>
            {t('pz_player_bank')} ({playerBank.length})
          </button>
        )}
        <div className="stats">
          <div><b>{rating}</b>{t('pz_rating')}</div>
          <div><b><FlameIcon size={18} /> {streak}</b>{t('pz_streak')}</div>
          <div><b>{best}</b>{t('pz_best')}</div>
        </div>
        {busy ? <div className="crafting"><span className="spinner" />{busy}</div> : pz && (
          <>
            <div className={`pz-state ${state}`}>
              {replaying ? t('pz_opp_blunder')
                : state === 'play' ? (color.current === 'w' ? t('pz_find_w') : t('pz_find_b'))
                : state === 'ok' ? t('pz_ok')
                : state === 'fail' ? t('pz_fail')
                : failedOnce ? t('pz_done_help') : t('pz_done')}
            </div>
            {state === 'done' && <div className="theme">{t('pz_theme')}: <b>{pz.theme}</b></div>}
            <div className="row">
              {state !== 'done' && <button onClick={() => { setHint(pz.line[step].slice(0, 2) as Square); setFailedOnce(true) }}><BulbIcon size={15} /> {t('pz_hint')}</button>}
              {state !== 'done' && <button onClick={showSolution}>{t('pz_solution')}</button>}
              <button className={state === 'done' ? 'on' : ''} onClick={() => next()}>{t('pz_next')} →</button>
            </div>
          </>
        )}
        {source === 'bot' && <label><input type="checkbox" checked={hard} onChange={(e) => setHard(e.target.checked)} /> {t('pz_hard')}</label>}
        <p className="hint">{t('pz_note')}</p>
      </aside>
    </main>
  )
}
