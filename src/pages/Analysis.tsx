import {records,exportScore} from '../game/records'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Move, type Square } from 'chess.js'
import { Board } from '../components/Board'
import { BADGE } from '../components/badges'
import { positionOf, getEngine, whiteCp, winPct, classify, isTrueSacrifice, moveAccuracy, type MoveClass } from '../engine/stockfish'
import { extractPuzzlesFromAnalysis } from '../engine/puzzleMiner'
import { matchOpening } from '../engine/openingBook'
import { settings } from '../game/useBoardGame'
import { getUser } from '../store/auth'
import type { PieceCode } from '../chess/pieces'
import { useLang } from '../i18n'

type Row = { mv: Move; cls: MoveClass; cpAfter: number; best: string; bestSan: string; pv: string; reply:string; nextLine:string; pvUci: string[]; acc: number }

const uciToSan = (fen: string, uci: string) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san } catch { return uci } }
const pvSan = (fen: string, pv: string[]) => { const c = new Chess(fen); const out: string[] = []; for (const u of pv.slice(0, 10)) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san) } catch { break } } return out.join(' ') }

export default function Analysis() {
  const { t, lang } = useLang()
  const [history]=useState(records)
  const [pgn, setPgn] = useState(history.find(r=>r.id===new URLSearchParams(location.hash.split('?')[1]).get('id'))?.pgn || history[0]?.pgn || (getUser()?'':settings.get<string>('lastGame', '')))
  const [moves, setMoves] = useState<Move[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [evals, setEvals] = useState<number[]>([])
  const [ply, setPly] = useState(0)
  const [playing,play]=useState(false)
  useEffect(()=>{
    if(!playing)return
    if(ply>=moves.length){play(false);return}
    const tm=setTimeout(()=>setPly(x=>Math.min(moves.length,x+1)),950)
    return ()=>clearTimeout(tm)
  },[ply,playing,moves.length])
  const [progress, setProgress] = useState(0)
  const [minedCount, setMinedCount] = useState(0)
  const [err, setErr] = useState('')

  const revision=useRef(0)
  const [depth,setDepth]=useState(()=>matchMedia('(pointer:coarse)').matches?12:16)
  const controller=useRef<AbortController|null>(null)
  const run = async (text: string) => {
    controller.current?.abort()
    const job=controller.current=new AbortController()
    setEvals([]);setMoves([]);setPly(0);setRows([]);setProgress(0);setMinedCount(0)
    play(false)
    const id=++revision.current
    const c = new Chess()
    try { c.loadPgn(text) } catch { setErr(lang === 'th' ? 'PGN ไม่ถูกต้อง' : 'Invalid PGN'); return }
    setErr(''); setMinedCount(0)
    const mv = c.history({ verbose: true }) as Move[]
    setMoves(mv); setRows([]); setPly(mv.length); setProgress(0)
    if(!mv.length){setErr(lang==='th'?'ไม่พบตาเดินใน PGN':'No moves in PGN');return}
    const replay=new Chess(mv[0].before)
    const E = getEngine()
    const fens = [mv[0]?.before ?? c.fen(), ...mv.map((m) => m.after)]
    const played:number[]=[]
    const ev: { cp: number; best: string; second: number | null; pv: string[] }[] = []
    for (let i = 0; i < fens.length; i++) {
      if(i)replay.move(mv[i-1].lan)
      const tPos = replay
      if (tPos.isCheckmate()) ev.push({ cp: tPos.turn() === 'w' ? -10000 : 10000, best: '', second: null, pv: [] })
      else if (tPos.isGameOver()) ev.push({ cp: 0, best: '', second: null, pv: [] })
      else {
        const r = await E.analyse(fens[i], { depth, multipv: 2, position:positionOf(mv.slice(0,i),fens[i]),signal:job.signal }).catch(()=>null)
        if(!r){
          if(id===revision.current){setProgress(0);setErr(lang==='th'?'วิเคราะห์ไม่สำเร็จ ลองลดความลึกแล้วเริ่มใหม่':'Engine unavailable. Retry with a lower depth.')}
          return
        }
        const move=mv[i]
        if(move){
          const root=r.lines.find(line=>line.pv[0]===move.lan)
          const focused=root??await E.analyse(fens[i],{depth,position:positionOf(mv.slice(0,i),fens[i]),searchMove:move.lan,signal:job.signal}).catch(()=>null)
          if(!focused){
            if(id===revision.current)setErr(lang==='th'?'ประเมินตาจริงไม่สำเร็จ ลองลดความลึก':'Could not evaluate played move. Try a lower depth.')
            return
          }
          played[i]=whiteCp(focused,tPos.turn())
        }
        ev.push({ cp: whiteCp(r, tPos.turn()), best: r.bestmove, second: r.lines[1] ? whiteCp(r.lines[1], tPos.turn()) : null, pv: r.pv })
      }
      if(id!==revision.current)return
      setProgress((i + 1) / fens.length)
      setEvals(ev.map((e) => e.cp))
    }
    const out: Row[] = mv.map((m, i) => {
      const b = ev[i], a = ev[i + 1], s = m.color === 'w' ? 1 : -1
      const compared=(!a.best&&a.cp===0)?0:(played[i]??a.cp)
      const after = new Chess(m.after)
      const sacrifice = isTrueSacrifice(after, m)
      const isBest = b.best === m.from + m.to + (m.promotion ?? '')
      const secondGap = b.second != null ? winPct(s * b.cp) - winPct(s * b.second) : 0
      const onlyMove = secondGap > 20
      const isBook = fens[0]===new Chess().fen() && matchOpening(mv.slice(0, i + 1).map((x) => x.san)).isBook
      const moveNumber = Number(m.before.split(' ')[5])
      return {
        mv: m, cls: classify({ before: b.cp, after: compared, mover: m.color, isBest, sacrifice, onlyMove, secondGap, moveNumber, isBook }), cpAfter: a.cp,
        reply:a.best,nextLine:pvSan(m.after,a.pv),best: b.best, bestSan: b.best ? uciToSan(m.before, b.best) : '', pv: pvSan(m.before, b.pv), pvUci: b.pv,
        acc: isBest?100:moveAccuracy(winPct(s * b.cp), winPct(s * compared)),
      }
    })
    setRows(out)
    const mined = extractPuzzlesFromAnalysis(out.map((r, i) => ({ mv: r.mv, cls: r.cls, best: ev[i + 1].best, pv: ev[i + 1].pv })))
    if (mined.length) setMinedCount(mined.length)
  }
  useEffect(() => { if (pgn) run(pgn); return ()=>{revision.current++;controller.current?.abort()} }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return; if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1)); if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1)) }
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
    <main className="review-grid">
      <div className="board-col">
        <Board pieces={pieces} orientation="w" movableColor={null} sideToMove={new Chess(fen).turn()} dests={() => []} onMove={() => false}
          lastMove={ply && moves[ply-1] ? [moves[ply-1].from, moves[ply-1].to] : null} badge={cur ? { sq: cur.mv.to, cls: cur.cls } : null}
          extraArrows={cur?.reply?[{from:cur.reply.slice(0,2) as Square,to:cur.reply.slice(2,4) as Square,color:'#16806f'}]:[]}/>
        {moves.length>0&&<div className="scrub-score">
          <button onClick={()=>{if(ply===moves.length)setPly(0);play(!playing)}}>{playing?(lang==='th'?'หยุด':'Pause'):(lang==='th'?'เล่นซ้ำ':'Replay')}</button>
          <input type="range" aria-label={lang==='th'?'เลือกตาเดิน':'Select move'} min={0} max={moves.length} value={ply} onChange={e=>{play(false);setPly(Number(e.target.value))}}/>
          <output>{ply}/{moves.length}</output>
        </div>}
        <div className="row navbtns" onClick={()=>play(false)}>
          <button onClick={() => setPly(0)}>⏮</button><button onClick={() => setPly((p) => Math.max(0, p - 1))}>◀</button>
          <button onClick={() => setPly((p) => Math.min(moves.length, p + 1))}>▶</button><button onClick={() => setPly(moves.length)}>⏭</button>
        </div>
      </div>
      <aside className="panel wide">
        <div className="status">{t('an_title')}</div>
        {err && <p role="status">{err}</p>}
        <div className="engine-tools">
          <label>Stockfish 19 · {lang==='th'?'ความลึก':'Depth'} <select value={depth} onChange={e=>{setDepth(+e.target.value);setRows([]);setProgress(0);setEvals([]);setMoves([]);setPly(0)}} disabled={!!moves.length && !rows.length && !err}>
           {[12,16,19].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
          {!!moves.length&&!rows.length&&!err&&<><output>{evals.length} / {moves.length+1}</output>
          <button onClick={()=>{controller.current?.abort();revision.current++;setProgress(0);setErr(lang==='th'?'หยุดวิเคราะห์แล้ว':'Stopped')}}>{lang==='th'?'หยุด':'Stop'}</button></>}
        </div>
        {progress > 0 && progress < 1 && <div className="progress"><div style={{ width: `${progress * 100}%` }} /></div>}
        {minedCount > 0 && (
          <div className="coachline" style={{ borderColor: '#5f9a3a' }}>
            {lang === 'th' ? `บันทึก ${minedCount} ตาพลาดเข้าคลังโจทย์ Puzzle แล้ว!` : `Saved ${minedCount} blunder(s) to your Puzzle bank!`}
          </div>
        )}
        {moves.length > 0 && (
          <svg className="graph" viewBox={`0 0 ${W} ${H}`} onClick={(e) => { const r = (e.target as SVGElement).closest('svg')!.getBoundingClientRect(); setPly(Math.round(((e.clientX - r.left) / r.width) * moves.length)) }}>
            <rect width={W} height={H} fill="#f4ede0" />
            <polygon points={`0,${H} ${pts} ${((evals.length - 1) / Math.max(1, moves.length)) * W},${H}`} fill="#29251f" opacity=".82" />
            <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="#8f8374" strokeDasharray="3 3" opacity=".55" />
            {rows.map((r, i) => ['blunder', 'mistake', 'brilliant', 'great'].includes(r.cls) && <circle key={i} cx={((i + 1) / moves.length) * W} cy={H - (winPct(r.cpAfter) / 100) * H} r="3.5" fill={BADGE[r.cls].color} stroke="#fff" />)}
            <line x1={(ply / Math.max(1, moves.length)) * W} x2={(ply / Math.max(1, moves.length)) * W} y1="0" y2={H} stroke="#d94e2a" strokeWidth="2.2" />
          </svg>
        )}
        {cur && (
          <div className="coachline" style={{ borderColor: BADGE[cur.cls].color, flexDirection: 'column', alignItems: 'flex-start' }}>
            <div><b style={{ background: BADGE[cur.cls].color, display: 'inline-grid' }}>{BADGE[cur.cls].glyph}</b> {cur.mv.san} — {BADGE[cur.cls].label}</div>
            {cur.bestSan && cur.bestSan !== cur.mv.san && <div>{t('an_best')}: <strong>{cur.bestSan}</strong></div>}
            {cur.nextLine&&<section className="best-reply">
              <strong>{lang==='th'?(cur.mv.color==='w'?'ดำควรตอบ':'ขาวควรตอบ'):(cur.mv.color==='w'?'Black’s reply':'White’s reply')} · {uciToSan(cur.mv.after,cur.reply)}</strong>
              <div>{cur.nextLine}</div>
            </section>}
            {cur.pv && <div className="pv">{lang==='th'?'แนวเดินที่ดีที่สุดก่อนตานี้':'Best line before this move'} · {cur.pv}</div>}
            <div>{Math.abs(cur.cpAfter)>=9000?(cur.cpAfter<0?'−':'')+'M'+Math.round((10000-Math.abs(cur.cpAfter))/10):(cur.cpAfter/100).toFixed(2)} · {cur.acc.toFixed(0)}%</div>
          </div>
        )}
        {rows.length > 0 && (
          <table className="summary"><thead><tr><th></th><th>{t('an_white')}</th><th>{t('an_black')}</th></tr></thead><tbody>
            <tr><td>{t('an_accuracy')}</td><td><b>{summary('w').acc.toFixed(1)}%</b></td><td><b>{summary('b').acc.toFixed(1)}%</b></td></tr>
            {(Object.keys(BADGE) as MoveClass[]).map((k) => <tr key={k}><td><span className="pill" style={{ background: BADGE[k].color }}>{BADGE[k].glyph}</span> {BADGE[k].label.split(' — ')[0]}</td><td>{summary('w').count(k)}</td><td>{summary('b').count(k)}</td></tr>)}
          </tbody></table>
        )}
        <ol className="moves">
          {moves.map((_, i) => i % 2 === 0 && (
            <li key={i}>{[i, i + 1].filter((j) => moves[j]).map((j) => (
              <span key={j} className={ply === j + 1 ? 'cur' : ''} onClick={() => setPly(j + 1)}>{moves[j].san}{rows[j] && <i style={{ color: BADGE[rows[j].cls].color }}>{BADGE[rows[j].cls].glyph}</i>}</span>
            ))}</li>
          ))}
        </ol>
        {history.length>0&&<details className="score-history">
          <summary>{lang==='th'?'ประวัติเกม':'Game history'} ({history.length})</summary>
          {history.map(v=><div key={v.id}><button onClick={()=>{setPgn(v.pgn);run(v.pgn)}}>
          <strong>{v.result}　{v.san}</strong><small>{v.mode} · {new Date(v.date).toLocaleString()}</small></button>
          <button onClick={()=>exportScore(v.pgn)}>↓ PGN</button></div>)}
        </details>}
        <details open={!moves.length}>
          <summary>{t('an_paste')}</summary>
          <label>{lang==='th'?'นำเข้าไฟล์ PGN':'Import PGN'}
           <input type="file" accept=".pgn,.txt" onChange={async e=>{
            const file=e.target.files?.[0]
            if(!file)return
            if(file.size>512000){setErr(lang==='th'?'ไฟล์ใหญ่เกิน 500 KB':'File exceeds 500 KB');return}
            try{const content=await file.text();setPgn(content);await run(content)}catch{setErr(lang==='th'?'เปิดไฟล์ไม่ได้':'Unable to load PGN')}
           }}/>
          </label>
          <textarea value={pgn} onChange={(e) => setPgn(e.target.value)} rows={4} placeholder="1. e4 e5 2. Nf3 ..." />
          <button onClick={() => run(pgn)}>{t('an_btn')}</button>

        </details>
      </aside>
    </main>
  )
}
