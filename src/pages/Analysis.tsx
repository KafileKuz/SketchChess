import { useEffect, useMemo, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import { Board } from '../components/Board'
import { BADGE } from '../components/badges'
import { getEngine, whiteCp, winPct, classify, moveAccuracy, type MoveClass } from '../engine/stockfish'
import { extractPuzzlesFromAnalysis } from '../engine/puzzleMiner'
import { matchOpening } from '../engine/openingBook'
import { settings } from '../game/useBoardGame'
import type { PieceCode } from '../chess/pieces'
import { useLang } from '../i18n'

type Row = { mv: Move; cls: MoveClass; cpAfter: number; best: string; bestSan: string; pv: string; pvUci: string[]; acc: number }
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

const uciToSan = (fen: string, uci: string) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san } catch { return uci } }
const pvSan = (fen: string, pv: string[]) => { const c = new Chess(fen); const out: string[] = []; for (const u of pv.slice(0, 6)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san) } catch { break } } return out.join(' ') }

export default function Analysis() {
  const { t, lang } = useLang()
  const [pgn, setPgn] = useState(settings.get('lastGame', ''))
  const [moves, setMoves] = useState<Move[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [evals, setEvals] = useState<number[]>([])
  const [ply, setPly] = useState(0)
  const [progress, setProgress] = useState(0)
  const [minedCount, setMinedCount] = useState(0)
  const [err, setErr] = useState('')

  const run = async (text: string) => {
    const c = new Chess()
    try { c.loadPgn(text) } catch { setErr(lang === 'th' ? 'PGN ไม่ถูกต้อง' : 'Invalid PGN'); return }
    setErr(''); setMinedCount(0)
    const mv = c.history({ verbose: true }) as Move[]
    setMoves(mv); setRows([]); setPly(mv.length); setProgress(0)
    const E = getEngine()
    const fens = [mv[0]?.before ?? c.fen(), ...mv.map((m) => m.after)]
    const ev: { cp: number; best: string; second: number | null; pv: string[] }[] = []
    for (let i = 0; i < fens.length; i++) {
      const tPos = new Chess(fens[i])
      if (tPos.isCheckmate()) ev.push({ cp: tPos.turn() === 'w' ? -10000 : 10000, best: '', second: null, pv: [] })
      else if (tPos.isGameOver()) ev.push({ cp: 0, best: '', second: null, pv: [] })
      else {
        const r = await E.analyse(fens[i], { depth: 13, multipv: 2 })
        ev.push({ cp: whiteCp(r, tPos.turn()), best: r.bestmove, second: r.lines[1] ? whiteCp(r.lines[1], tPos.turn()) : null, pv: r.pv })
      }
      setProgress((i + 1) / fens.length)
      setEvals(ev.map((e) => e.cp))
    }
    const out: Row[] = mv.map((m, i) => {
      const b = ev[i], a = ev[i + 1], s = m.color === 'w' ? 1 : -1
      const after = new Chess(m.after)
      const attackers = after.attackers(m.to, after.turn())
      const sacrifice = attackers.length > 0 && (attackers.some((q) => VAL[after.get(q)!.type] < VAL[m.piece]) || after.attackers(m.to, m.color).length === 0) && VAL[m.piece] > (m.captured ? VAL[m.captured] : 0) + 1
      const isBest = b.best === m.from + m.to + (m.promotion ?? '')
      const onlyMove = b.second != null && winPct(s * b.cp) - winPct(s * b.second) > 20
      const isBook = matchOpening(mv.slice(0, i + 1).map((x) => x.san)).isBook
      return {
        mv: m, cls: classify({ before: b.cp, after: a.cp, mover: m.color, isBest, sacrifice, onlyMove, isBook }), cpAfter: a.cp,
        best: b.best, bestSan: b.best ? uciToSan(m.before, b.best) : '', pv: pvSan(m.before, b.pv), pvUci: b.pv,
        acc: moveAccuracy(winPct(s * b.cp), winPct(s * a.cp)),
      }
    })
    setRows(out)
    const mined = extractPuzzlesFromAnalysis(out.map((r, i) => ({ mv: r.mv, cls: r.cls, best: ev[i + 1].best, pv: ev[i + 1].pv })))
    if (mined.length) setMinedCount(mined.length)
  }
  useEffect(() => { if (pgn) run(pgn) }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1)); if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1)) }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [moves.length])

  const fen = ply === 0 ? (moves[0]?.before ?? new Chess().fen()) : moves[ply - 1].after
  const pieces = useMemo(() => {
    const out: { sq: Square; code: PieceCode }[] = []
    for (const row of new Chess(fen).board()) for (const c of row) if (c) out.push({ sq: c.square, code: (c.color + c.type) as PieceCode })
    return out
  }, [fen])
  const cur = rows[ply - 1]
  const summary = (c: 'w' | 'b') => {
    const r = rows.filter((x) => x.mv.color === c)
    const acc = r.length ? r.reduce((a, x) => a + x.acc, 0) / r.length : 0
    const count = (k: MoveClass) => r.filter((x) => x.cls === k).length
    return { acc, count }
  }

  const W = 320, H = 90
  const pts = evals.map((e, i) => `${(i / Math.max(1, moves.length)) * W},${H - (winPct(e) / 100) * H}`).join(' ')

  return (
    <main>
      <div className="board-col">
        <Board pieces={pieces} orientation="w" movableColor={null} sideToMove={new Chess(fen).turn()} dests={() => []} onMove={() => false}
          lastMove={cur ? [cur.mv.from, cur.mv.to] : null} badge={cur ? { sq: cur.mv.to, cls: cur.cls } : null}
          extraArrows={cur && cur.best && cur.best !== cur.mv.from + cur.mv.to + (cur.mv.promotion ?? '') ? [{ from: cur.best.slice(0, 2) as Square, to: cur.best.slice(2, 4) as Square, color: '#3f7d4e' }] : []} />
        <div className="row navbtns">
          <button onClick={() => setPly(0)}>⏮</button><button onClick={() => setPly((p) => Math.max(0, p - 1))}>◀</button>
          <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))}>▶</button><button onClick={() => setPly(moves.length)}>⏭</button>
        </div>
      </div>
      <aside className="panel wide">
        <div className="status">{t('an_title')}</div>
        {progress > 0 && progress < 1 && <div className="progress"><div style={{ width: `${progress * 100}%` }} /></div>}
        {minedCount > 0 && (
          <div className="coachline" style={{ borderColor: '#5f9a3a' }}>
            {lang === 'th' ? `บันทึก ${minedCount} ตาพลาดเข้าคลังโจทย์ Puzzle แล้ว!` : `Saved ${minedCount} blunder(s) to your Puzzle bank!`}
          </div>
        )}
        {moves.length > 0 && (
          <svg className="graph" viewBox={`0 0 ${W} ${H}`} onClick={(e) => { const r = (e.target as SVGElement).closest('svg')!.getBoundingClientRect(); setPly(Math.round(((e.clientX - r.left) / r.width) * moves.length)) }}>
            <rect width={W} height={H} fill="#2f2925" />
            <polygon points={`0,${H} ${pts} ${((evals.length - 1) / Math.max(1, moves.length)) * W},${H}`} fill="#fbf6ea" />
            <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#b8452f" strokeDasharray="3 3" opacity=".5" />
            {rows.map((r, i) => ['blunder', 'mistake', 'brilliant', 'great'].includes(r.cls) && <circle key={i} cx={((i + 1) / moves.length) * W} cy={H - (winPct(r.cpAfter) / 100) * H} r="3.5" fill={BADGE[r.cls].color} stroke="#fff" />)}
            <line x1={(ply / Math.max(1, moves.length)) * W} x2={(ply / Math.max(1, moves.length)) * W} y1="0" y2={H} stroke="#b8452f" strokeWidth="2" />
          </svg>
        )}
        {rows.length > 0 && (
          <table className="summary"><thead><tr><th></th><th>{t('an_white')}</th><th>{t('an_black')}</th></tr></thead><tbody>
            <tr><td>{t('an_accuracy')}</td><td><b>{summary('w').acc.toFixed(1)}%</b></td><td><b>{summary('b').acc.toFixed(1)}%</b></td></tr>
            {(Object.keys(BADGE) as MoveClass[]).map((k) => <tr key={k}><td><span className="pill" style={{ background: BADGE[k].color }}>{BADGE[k].glyph}</span> {BADGE[k].label.split(' — ')[0]}</td><td>{summary('w').count(k)}</td><td>{summary('b').count(k)}</td></tr>)}
          </tbody></table>
        )}
        {cur && (
          <div className="coachline" style={{ borderColor: BADGE[cur.cls].color, flexDirection: 'column', alignItems: 'flex-start' }}>
            <div><b style={{ background: BADGE[cur.cls].color, display: 'inline-grid' }}>{BADGE[cur.cls].glyph}</b> {cur.mv.san} — {BADGE[cur.cls].label}</div>
            {cur.bestSan && cur.bestSan !== cur.mv.san && <div>{t('an_best')}: <b>{cur.bestSan}</b></div>}
            {cur.pv && <div className="pv">{t('an_line')}: {cur.pv}</div>}
            <div>{(cur.cpAfter / 100).toFixed(2)} · {cur.acc.toFixed(0)}%</div>
          </div>
        )}
        <ol className="moves">
          {moves.map((_, i) => i % 2 === 0 && (
            <li key={i}>{[i, i + 1].filter((j) => moves[j]).map((j) => (
              <span key={j} className={ply === j + 1 ? 'cur' : ''} onClick={() => setPly(j + 1)}>{moves[j].san}{rows[j] && <i style={{ color: BADGE[rows[j].cls].color }}>{BADGE[rows[j].cls].glyph}</i>}</span>
            ))}</li>
          ))}
        </ol>
        <details open={!moves.length}>
          <summary>{t('an_paste')}</summary>
          <textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={4} placeholder="1. e4 e5 2. Nf3 ..." />
          <button onClick={() => run(pgn)}>{t('an_btn')}</button>
          {err && <p style={{ color: '#c8321e' }}>{err}</p>}
        </details>
      </aside>
    </main>
  )
}
