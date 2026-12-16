import { useState } from 'react'
import type { Square } from 'chess.js'
import { Board } from '../components/Board'
import { useBoardGame, settings } from '../game/useBoardGame'
import { BADGE } from '../components/badges'
import type { MoveClass } from '../engine/stockfish'
import { addCoins } from '../store/shop'
import { ding } from '../game/sound'
import { useLang } from '../i18n'
import { BookIcon, BulbIcon, CheckIcon, PlayIcon, RefreshIcon, SparkIcon } from '../components/Icons'

interface Lesson {
  id: string
  title: { en: string; th: string }
  desc: { en: string; th: string }
  fen: string
  accept: string[]
  hint: { en: string; th: string }
}

const LESSONS: Lesson[] = [
  {
    id: 'fork',
    title: { en: '1. Knight Fork', th: 'บทที่ 1: ส้อมม้า (Knight Fork)' },
    desc: { en: 'Jump your Knight to a single square that attacks both rooks on a5 and e5.', th: 'กระโดดม้าไปตำแหน่งเดียวเพื่อขู่กินทั้งเรือ a5 และ e5 พร้อมกัน' },
    fen: '4k3/8/8/r3r3/8/8/1N6/6K1 w - - 0 1',
    accept: ['Nc4'],
    hint: { en: 'Look at c4 — from c4 the Knight hits both a5 and e5.', th: 'ลองดูช่อง c4 จากช่องนั้นม้ากระโดดถึงทั้ง a5 และ e5' },
  },
  {
    id: 'pin',
    title: { en: '2. Sniper Pin', th: 'บทที่ 2: บิชอปสไนเปอร์ & ตอกตรึง (Pin)' },
    desc: { en: 'Move your Bishop to pin the c6 Knight to the e8 King.', th: 'เดินบิชอปไปตอกตรึงม้า c6 ให้ติดกับคิง e8 จนม้าขยับไม่ได้' },
    fen: '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1',
    accept: ['Bb5'],
    hint: { en: 'Move the Bishop along the diagonal to b5.', th: 'แนวทแยงจาก f1 ไป b5 จะเล็งผ่านม้า c6 ไปหาคิง e8' },
  },
  {
    id: 'backrank',
    title: { en: '3. Back-Rank Mate', th: 'บทที่ 3: รุกจนแถวหลัง (Back-Rank Mate)' },
    desc: { en: 'The Black King is trapped behind its own pawns. Strike the 8th rank!', th: 'คิงดำติดกับเบี้ยตัวเองที่แถว 8 พุ่งเรือขึ้นไปปิดฉาก!' },
    fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1',
    accept: ['Ra8#'],
    hint: { en: 'Send the Rook all the way to a8.', th: 'พาเรือ a1 พุ่งขึ้นไปถึงแถว 8 ที่ a8' },
  },
  {
    id: 'enpassant',
    title: { en: '4. Google En Passant', th: 'บทที่ 4: กินผ่าน (Google En Passant)' },
    desc: { en: 'Black just pushed e7-e5 past your pawn. Capture en passant on e6!', th: 'เบี้ยดำเพิ่งเดิน e7-e5 ข้ามเบี้ยเรา ลองใช้กฎพิเศษกินผ่านไปที่ช่อง e6' },
    fen: '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1',
    accept: ['dxe6'],
    hint: { en: 'Move your d5 pawn diagonally onto the empty e6 square.', th: 'ลากเบี้ย d5 ไปลงช่องว่างที่ e6 ด้านหลังเบี้ยดำ' },
  },
  {
    id: 'skewer',
    title: { en: '5. Skewer', th: 'บทที่ 5: หอกเสียบ (Skewer)' },
    desc: { en: 'Check the King on the 8th rank to win the Queen sitting behind it.', th: 'รุกคิงที่แถว 8 เพื่อบังคับให้คิงหนี แล้วเสียบทะลุไปกินควีน a8 ฟรี!' },
    fen: 'q3k3/8/8/8/8/8/8/4K2R w - - 0 1',
    accept: ['Rh8+'],
    hint: { en: 'Deliver check with Rh8+.', th: 'เอาเรือ h1 ขึ้นไปรุกคิงที่ h8' },
  },
  {
    id: 'smothered',
    title: { en: '6. Smothered Mate', th: 'บทที่ 6: ม้ารัดคอ (Smothered Mate)' },
    desc: { en: 'The enemy King has zero escape squares. Deliver checkmate with the Knight!', th: 'คิงดำโดนหมากตัวเองล้อมหมดทางหนี ใช้ม้ารุกจนสวยๆ!' },
    fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',
    accept: ['Nf7#'],
    hint: { en: 'Jump the Knight from g5 to f7.', th: 'ม้า g5 กระโดดไป f7 เพื่อรุกจน!' },
  },
]

const DEMOS: [string, string, string][] = [
  ['Royal Fork', '4k3/1q6/8/8/4N3/8/8/4K3 w - - 0 1', 'Nd6+'],
  ['Knight Fork', '4k3/8/8/r3r3/8/8/1N6/6K1 w - - 0 1', 'Nc4'],
  ['Pawn Fork', '4k3/8/2n1n3/8/3P4/8/8/4K3 w - - 0 1', 'd5'],
  ['Sniper Bishop', '4k3/8/8/8/8/8/8/4KB2 w - - 0 1', 'Bb5+'],
  ['Battering Ram', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8+'],
  ["Queen's Gaze", '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', 'Qa4+'],
  ['Pin', '4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5'],
  ['Skewer', 'q3k3/8/8/8/8/8/8/4K2R w - - 0 1', 'Rh8+'],
  ['Discovered Check', '4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1', 'Nc5+'],
  ['Double Check', '4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1', 'Nf6+'],
  ['Smothered Mate', '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', 'Nf7#'],
  ['Back-Rank Mate', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Ra8#'],
  ["Scholar's Mate", 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7#'],
  ['Bongcloud Attack', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Ke2'],
  ['Botez Gambit', '4k3/8/8/3r4/8/8/3Q4/4K3 w - - 0 1', 'Qd4'],
  ['Promotion', '8/4P3/8/8/8/8/k7/4K3 w - - 0 1', 'e8=Q'],
  ['En Passant', '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1', 'dxe6'],
  ['The Queen Falls', '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1', 'Rxd5'],
  ['David vs Goliath', '4k3/8/8/3r4/4P3/8/8/4K3 w - - 0 1', 'exd5'],
  ['Castle', '4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'O-O'],
  ['Rook on the 7th', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra7'],
  ['Stalemate', '7k/8/6K1/8/8/8/5Q2/8 w - - 0 1', 'Qf7'],
]

function Demo({ name, fen, san }: { name: string; fen: string; san: string }) {
  const G = useBoardGame(fen)
  const run = () => { G.load(fen); setTimeout(() => G.play(san), 350) }
  return (
    <div className="demo">
      <div className="demo-board" onClick={run}>
        <Board pieces={G.pieces} orientation="w" movableColor={null} sideToMove={G.g.turn()} dests={() => []} onMove={() => false}
          lastMove={G.last ? [G.last.from, G.last.to] : null} checkSq={G.checkSq} fx={G.fx} fxKey={G.fxKey} interactive={false} />
      </div>
      <div className="row"><b style={{ flex: 1 }}>{name}</b><button onClick={run}><PlayIcon size={12} /> {san}</button></div>
    </div>
  )
}

const RULES: [MoveClass, { en: string; th: string }][] = [
  ['brilliant', { en: 'Best move + sound piece sacrifice while keeping winning/equal chances (>=50%)', th: 'เป็นตาที่ดีที่สุด + ยอมเสียหมากโดยหลังเดินยังได้เปรียบ (>=50%)' }],
  ['great', { en: 'Best move and the second-best move is >20% worse — the only winning move', th: 'เป็นตาที่ดีที่สุด และตาอันดับ 2 แย่กว่ามาก (ห่าง >20%)' }],
  ['best', { en: 'Matches Stockfish 19 or loses <3% win probability', th: 'ตรงกับ Stockfish 19 หรือเสียโอกาสชนะ <3%' }],
  ['good', { en: 'Loses 3–8% win probability (or still winning by +3.5 pawns or more)', th: 'เสียโอกาสชนะ 3–8% (หรือยังได้เปรียบขาด +3.5 เบี้ยขึ้นไป)' }],
  ['inaccuracy', { en: 'Loses 8–15% win probability', th: 'เสียโอกาสชนะ 8–15%' }],
  ['mistake', { en: 'Loses 15–28% win probability', th: 'เสียโอกาสชนะ 15–28%' }],
  ['blunder', { en: 'Loses >=28% win probability (never triggered if still +3.5 up or already -5 down)', th: 'เสียโอกาสชนะ >=28% (ไม่นับหากยังชนะขาด +3.5 เบี้ย หรือเป็นรองขาด -5 เบี้ยอยู่แล้ว)' }],
]

export default function Learn() {
  const { lang, t } = useLang()
  const lk = lang === 'th' ? 'th' : 'en'
  const [tab, setTab] = useState<'lessons' | 'fx'>('lessons')
  const [doneIds, setDoneIds] = useState<string[]>(() => settings.get('lessons', []))
  const [idx, setIdx] = useState(0)
  const lesson = LESSONS[idx]
  const G = useBoardGame(lesson.fen)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [showHint, setShowHint] = useState(false)

  const pickLesson = (i: number) => {
    setIdx(i)
    G.load(LESSONS[i].fen)
    setMsg(null)
    setShowHint(false)
  }

  const onLessonMove = (from: Square, to: Square) => {
    const promo = G.needsPromo(from, to) ? 'q' : undefined
    const mv = G.play({ from, to, promotion: promo })
    if (!mv) return false
    const uci = from + to + (promo ?? '')
    if (lesson.accept.includes(mv.san) || lesson.accept.includes(uci)) {
      ding(true)
      const firstTime = !doneIds.includes(lesson.id)
      if (firstTime) {
        const nextDone = [...doneIds, lesson.id]
        setDoneIds(nextDone)
        settings.set('lessons', nextDone)
        addCoins(25)
      }
      setMsg({
        ok: true,
        text: firstTime
          ? (lang === 'th' ? 'ถูกต้อง! ผ่านบทเรียนนี้แล้ว (+25 เหรียญหมึก)' : 'Lesson Complete! (+25 Ink Coins)')
          : (lang === 'th' ? 'ถูกต้อง! ยอดเยี่ยมมาก' : 'Correct! Well played.'),
      })
    } else {
      ding(false)
      setMsg({ ok: false, text: lang === 'th' ? 'ยังไม่ใช่นะ ลองเดินใหม่อีกครั้ง หรือดูคำใบ้' : 'Not quite — try again or use a hint.' })
      setTimeout(() => { G.g.undo(); G.sync() }, 700)
    }
    return true
  }

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 16 }}>
        <button className={tab === 'lessons' ? 'on big' : 'big'} onClick={() => setTab('lessons')}>
          <BookIcon size={16} /> {t('learn_tab_lessons')} ({doneIds.length}/{LESSONS.length})
        </button>
        <button className={tab === 'fx' ? 'on big' : 'big'} onClick={() => setTab('fx')}>
          <SparkIcon size={16} /> {t('learn_tab_fx')}
        </button>
      </div>

      {tab === 'lessons' ? (
        <div className="lesson-wrap">
          <div className="lesson-list">
            <div className="progress" style={{ marginBottom: 10 }}>
              <div style={{ width: `${(doneIds.length / LESSONS.length) * 100}%` }} />
            </div>
            {LESSONS.map((l, i) => (
              <button key={l.id} className={i === idx ? 'on' : ''} onClick={() => pickLesson(i)} style={{ textAlign: 'left', marginBottom: 6 }}>
                {doneIds.includes(l.id) && <CheckIcon size={14} />} {l.title[lk]}
              </button>
            ))}
          </div>

          <div className="lesson-board">
            <Board
              pieces={G.pieces} orientation="w"
              movableColor={msg?.ok ? null : G.g.turn()} sideToMove={G.g.turn()}
              dests={G.dests} onMove={onLessonMove}
              lastMove={G.last ? [G.last.from, G.last.to] : null}
              checkSq={G.checkSq} fx={G.fx} fxKey={G.fxKey} moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent}
            />
          </div>

          <aside className="panel">
            <div className="status" style={{ fontSize: '1.5rem' }}>{lesson.title[lk]}</div>
            <p style={{ margin: 0 }}>{lesson.desc[lk]}</p>
            {msg && <div className={`pz-state ${msg.ok ? 'done' : 'fail'}`}>{msg.text}</div>}
            {showHint && <div className="coachline" style={{ borderColor: '#d9a62e' }}><BulbIcon size={16} /> {lesson.hint[lk]}</div>}
            <div className="row">
              <button onClick={() => setShowHint(true)}><BulbIcon size={15} /> {t('learn_hint')}</button>
              <button onClick={() => pickLesson(idx)}><RefreshIcon size={14} /> {t('learn_retry')}</button>
              {idx < LESSONS.length - 1 && (
                <button className={msg?.ok ? 'on' : ''} onClick={() => pickLesson(idx + 1)}>{t('learn_next')} →</button>
              )}
            </div>
          </aside>
        </div>
      ) : (
        <>
          <h2 className="hand">{lang === 'th' ? 'ลูกเล่นของหมากแต่ละตัว & มีมหมากรุก' : 'Piece Effects & Chess Memes'}</h2>
          <p>{lang === 'th' ? 'กดเพื่อดูเอฟเฟกต์ ทุกเอฟเฟกต์ตรวจจับจากกฎหมากรุกจริงหลังตาเดิน' : 'Click any board to preview. Every effect triggers from real chess rules after the move.'}</p>
          <div className="demos">{DEMOS.map(([n, f, s]) => <Demo key={n} name={n} fen={f} san={s} />)}</div>

          <h2 className="hand">{lang === 'th' ? 'กฎให้คะแนนตาเดิน' : 'Move Classification Rules'}</h2>
          <table className="rules">
            <tbody>{RULES.map(([c, d]) => (
              <tr key={c}><td><span className="pill" style={{ background: BADGE[c].color }}>{BADGE[c].glyph}</span></td><td><b>{BADGE[c].label.split(' — ')[0]}</b></td><td>{d[lk]}</td></tr>
            ))}</tbody>
          </table>
        </>
      )}
    </div>
  )
}
