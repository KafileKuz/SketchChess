import { useState } from 'react'
import type { Square } from 'chess.js'
import { Board } from '../components/Board'
import { useBoardGame, settings } from '../game/useBoardGame'
import { BADGE } from '../components/badges'
import type { MoveClass } from '../engine/stockfish'
import { addCoins } from '../store/shop'
import { ding } from '../game/sound'
import { Piece, type PieceCode } from '../chess/pieces'
import { useLang } from '../i18n'
import { BookIcon, BulbIcon, CheckIcon, PlayIcon, RefreshIcon, SparkIcon } from '../components/Icons'

interface PieceGuideItem {
  id: string
  piece: PieceCode
  name: { en: string; th: string }
  value: { en: string; th: string }
  summary: { en: string; th: string }
  tips: { en: string; th: string }
  fen: string
}

const PIECE_GUIDES: PieceGuideItem[] = [
  {
    id: 'pawn',
    piece: 'wp',
    name: { en: 'Pawn (1 pt)', th: 'เบี้ย (Pawn · 1 คะแนน)' },
    value: { en: 'Value: 1 point', th: 'มูลค่า: 1 คะแนน' },
    summary: {
      en: 'Moves forward 1 square (or 2 squares on its first move). Captures 1 square diagonally forward. Click the pawn to see all legal moves!',
      th: 'เดินตรงไปข้างหน้า 1 ช่อง (ตาแรกเลือกเดิน 2 ช่องได้) แต่เวลากินจะกินเฉียงไปข้างหน้า 1 ช่อง ลองคลิก/ลากเบี้ยบนกระดานเพื่อทดลองเดินดูได้เลย!',
    },
    tips: { en: 'Reach the 8th rank to promote into a Queen!', th: 'ถ้าเดินไปถึงแถวที่ 8 จะสามารถเลื่อนยศเป็นควีน (หรือหมากอื่น) ได้ทันที' },
    fen: '4k3/8/8/8/3p4/8/2P5/4K3 w - - 0 1',
  },
  {
    id: 'knight',
    piece: 'wn',
    name: { en: 'Knight (3 pts)', th: 'ม้า (Knight · 3 คะแนน)' },
    value: { en: 'Value: 3 points', th: 'มูลค่า: 3 คะแนน' },
    summary: {
      en: 'Moves in an "L" shape (2 squares in one direction + 1 square sideways). The ONLY piece that can jump over other pieces!',
      th: 'กระโดดเป็นรูปตัว L (2 ช่อง + เลี้ยว 1 ช่อง) และเป็นหมากตัวเดียวที่กระโดดข้ามหัวหมากตัวอื่นได้!',
    },
    tips: { en: 'Great at Forking (attacking two enemy pieces at once).', th: 'เก่งมากเรื่องการ Fork (กระโดดไปขู่กินหมากศัตรู 2 ตัวพร้อมกัน)' },
    fen: '4k3/8/8/8/3N4/8/3PP3/4K3 w - - 0 1',
  },
  {
    id: 'bishop',
    piece: 'wb',
    name: { en: 'Bishop (3 pts)', th: 'บิชอป (Bishop · 3 คะแนน)' },
    value: { en: 'Value: 3 points', th: 'มูลค่า: 3 คะแนน' },
    summary: {
      en: 'Slides any number of unobstructed squares diagonally. Each Bishop stays on its starting square color (light or dark) forever.',
      th: 'พุ่งยาวตามแนวทแยงกี่ช่องก็ได้ตราบใดที่ไม่มีหมากขวาง บิชอปจะเดินอยู่แต่ในช่องสีเดิมตลอดทั้งเกม',
    },
    tips: { en: 'Strong for long-range Pins and Sniper diagonals.', th: 'เก่งการเล็งข้ามกระดานและการตอกตรึง (Pin) ศัตรูติดกับคิง' },
    fen: '4k3/8/8/8/3B4/8/8/4K3 w - - 0 1',
  },
  {
    id: 'rook',
    piece: 'wr',
    name: { en: 'Rook (5 pts)', th: 'เรือ (Rook · 5 คะแนน)' },
    value: { en: 'Value: 5 points', th: 'มูลค่า: 5 คะแนน' },
    summary: {
      en: 'Slides any number of unobstructed squares horizontally or vertically. Essential for back-rank attacks and endgames.',
      th: 'พุ่งตรงได้ทั้งแนวนอนและแนวตั้งกี่ช่องก็ได้ เป็นกำลังหลักในการคุมแถวเปิดและเกมปลายกระดาน',
    },
    tips: { en: 'Can team up with the King to perform Castling!', th: 'สามารถเข้าป้อม (Castling) ร่วมกับคิงเพื่อความปลอดภัยได้' },
    fen: '4k3/8/8/8/3R4/8/8/4K3 w - - 0 1',
  },
  {
    id: 'queen',
    piece: 'wq',
    name: { en: 'Queen (9 pts)', th: 'ควีน (Queen · 9 คะแนน)' },
    value: { en: 'Value: 9 points', th: 'มูลค่า: 9 คะแนน' },
    summary: {
      en: 'The most powerful piece! Combines the Rook and Bishop — slides straight or diagonally in any direction.',
      th: 'หมากที่ทรงพลังที่สุด! รวมความสามารถของเรือและบิชอปเข้าด้วยกัน พุ่งตรงหรือเฉียงได้รอบทิศ',
    },
    tips: { en: 'Protect your Queen early — losing it usually loses the game.', th: 'อย่าเอาควีนออกไปลุยเดี่ยวเร็วเกินไป เพราะเสียควีนมักแพ้ทันที' },
    fen: '4k3/8/8/8/3Q4/8/8/4K3 w - - 0 1',
  },
  {
    id: 'king',
    piece: 'wk',
    name: { en: 'King (∞)', th: 'คิง / ราชา (King · หัวใจของเกม)' },
    value: { en: 'Must be protected!', th: 'แพ้ทันทีเมื่อโดนรุกจน' },
    summary: {
      en: 'Moves 1 square in any direction, but can NEVER move onto an attacked square. Checkmate means the King is trapped under attack.',
      th: 'เดินได้รอบตัวครั้งละ 1 ช่อง ห้ามเดินเข้าช่องที่โดนศัตรูเล็งอยู่ ถ้ารุกแล้วหนีไม่ได้เลยเรียกว่ารุกจน (Checkmate)',
    },
    tips: { en: 'Castle early (O-O) to tuck the King safely behind pawns.', th: 'ควรเข้าป้อม (Castling) ต้นเกมเพื่อหลบหลังกำแพงเบี้ย' },
    fen: '4k3/8/8/8/3K4/8/8/8 w - - 0 1',
  },
  {
    id: 'castle',
    piece: 'wk',
    name: { en: 'Special Rule: Castling', th: 'กติกาพิเศษ: เข้าป้อม (Castling)' },
    value: { en: 'King + Rook together', th: 'คิงเดิน 2 ช่อง + เรือข้าม' },
    summary: {
      en: 'Move the King 2 squares toward the Rook (e1→g1) when neither piece has moved, squares between are empty, and the King is not crossing check.',
      th: 'เดินคิง 2 ช่องเข้าหาเรือ (e1→g1) เพื่อหลบเข้ามุมพร้อมนำเรือออกกลางกระดาน ทำได้เมื่อคิงและเรือยังไม่เคยขยับและไม่โดนรุกผ่าน',
    },
    tips: { en: 'Try dragging the White King from e1 to g1!', th: 'ลองลากคิงขาวจาก e1 ไปลงช่อง g1 บนกระดานด้านข้าง!' },
    fen: '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1',
  },
  {
    id: 'enpassant',
    piece: 'wp',
    name: { en: 'Special Rule: En Passant', th: 'กติกาพิเศษ: กินผ่าน (En Passant)' },
    value: { en: 'Immediate pawn capture', th: 'ต้องกินทันทีในตาถัดไป' },
    summary: {
      en: 'If an enemy pawn jumps 2 squares past your pawn on the 5th rank, you may immediately capture it diagonally onto the skipped square (e6).',
      th: 'เมื่อเบี้ยศัตรูพุ่ง 2 ช่องผ่านเบี้ยของเราที่แถว 5 เราสามารถกินผ่านเฉียงไปลงช่องว่างด้านหลัง (e6) ได้ทันที (เฉพาะตานี้เท่านั้น)',
    },
    tips: { en: 'Try capturing dxe6 on the practice board!', th: 'ลองลากเบี้ย d5 ไปกินผ่านที่ช่อง e6 บนกระดานได้เลย!' },
    fen: '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1',
  },
]

interface Step {
  accept: string[]
  reply?: string
  feedback: { en: string; th: string }
}

interface Lesson {
  id: string
  title: { en: string; th: string }
  goal: { en: string; th: string }
  desc: { en: string; th: string }
  fen: string
  steps: Step[]
  hint: { en: string; th: string }
  payoff: { en: string; th: string }
}

const LESSONS: Lesson[] = [
  {
    id: 'fork_win',
    title: { en: '1. Knight Fork (Win the Rook)', th: '1. ส้อมม้า + กินเรือจริง (+5 แต้ม)' },
    goal: { en: '2-Move Tactic: Fork, then capture!', th: 'เดิน 2 จังหวะ: วางส้อม แล้วกินเรือ!' },
    desc: {
      en: 'Step 1: Jump your Knight to attack BOTH the King and Rook at once. Step 2: After Black saves the King, capture the Rook!',
      th: 'จังหวะ 1: กระโดดม้าไปรุกคิงพร้อมขู่กินเรือที่ a8 จังหวะ 2: เมื่อคิงดำหนี ให้ตามไปกินเรือ a8 ฟรี!',
    },
    fen: 'r3k3/ppp2ppp/8/1N6/8/8/PPP2PPP/4K3 w q - 0 1',
    steps: [
      {
        accept: ['Nxc7+'],
        reply: 'Ke7',
        feedback: { en: 'Fork landed! Black must move the King (Ke7). Now capture the Rook!', th: 'ติดส้อมแล้ว! คิงดำต้องหนีไป e7 ตาต่อไปกินเรือ a8 เลย!' },
      },
      {
        accept: ['Nxa8'],
        feedback: { en: 'Rook captured (+5)! That is why Knight Forks win games.', th: 'กินเรือสำเร็จ (+5 แต้ม)! นี่คือพลังของ Knight Fork ในเกมจริง' },
      },
    ],
    hint: { en: 'Move 1: Nxc7+ (forks e8 & a8). Move 2: Nxa8.', th: 'ตาที่ 1: ม้า b5 กินเบี้ย c7 (Nxc7+) ตาที่ 2: กินเรือ a8' },
    payoff: { en: 'You gained a full Rook (+5 pts)!', th: 'ได้กำไรเรือฟรี 1 ลำ (+5 คะแนน)!' },
  },
  {
    id: 'pin_win',
    title: { en: '2. Absolute Pin (Win the Queen)', th: '2. ตอกตรึงพิชิตควีน (+9 แต้ม)' },
    goal: { en: '2-Move Tactic: Pin Queen to King, then take!', th: 'เดิน 2 จังหวะ: ตอกตรึงควีนติดคิง แล้วกิน!' },
    desc: {
      en: 'Step 1: Pin Black’s Queen on d7 directly to the King on e8 (your a1 Rook protects a4!). Step 2: Capture the trapped Queen!',
      th: 'จังหวะ 1: ส่งบิชอปไปช่อง a4 ตอกตรึงควีน d7 ให้ติดกับคิง e8 (มีเรือ a1 คอยคุ้มกัน) จังหวะ 2: กินควีนที่หนีไม่ได้!',
    },
    fen: '4k3/pppq1ppp/8/8/8/8/1PB2PPP/R3K2R w KQ - 0 1',
    steps: [
      {
        accept: ['Ba4'],
        reply: 'Kf8',
        feedback: { en: 'Pinned! Black steps the King away (Kf8), leaving the Queen defenseless — take it!', th: 'ตอกตรึงสำเร็จ! คิงดำขยับหนีไป f8 ทิ้งควีนไว้ตรงกลาง เก็บควีนเลย!' },
      },
      {
        accept: ['Bxd7'],
        feedback: { en: 'Queen won (+9)! The Queen could never step off the King’s diagonal.', th: 'กินควีนได้สำเร็จ (+9 แต้ม)! ควีนขยับหนีไม่ได้เพราะติดกฎรุกคิง' },
      },
    ],
    hint: { en: 'Move 1: Ba4 (protected by Ra1). Move 2: Bxd7.', th: 'ตาที่ 1: เดินบิชอป Ba4 ตาที่ 2: Bxd7' },
    payoff: { en: 'You won the enemy Queen for free!', th: 'พิชิตควีนศัตรูฟรี 1 ตัว (+9 คะแนน)!' },
  },
  {
    id: 'backrank_2',
    title: { en: '3. Back-Rank Mate in 2', th: '3. ล่อเรือเปิดทางรุกจนแถวหลัง (2 ตา)' },
    goal: { en: '2-Move Tactic: Deflect the defender, then mate!', th: 'เดิน 2 จังหวะ: แลกเรือเปิดแถว 8 แล้วรุกจน!' },
    desc: {
      en: 'Black’s c8 Rook guards the back rank, while the King is boxed in by pawns. Double your Rooks and force checkmate in 2 moves!',
      th: 'คิงดำติดเบี้ยตัวเองที่แถว 8 แต่มีเรือ c8 เฝ้าอยู่ ใช้เรือซ้อนกันสองลำบุกทะลวงรุกจนใน 2 ตา!',
    },
    fen: '2r3k1/5ppp/8/8/8/8/4RPPP/4R1K1 w - - 0 1',
    steps: [
      {
        accept: ['Re8+'],
        reply: 'Rxe8',
        feedback: { en: 'Black is forced to capture Rxe8 — now strike with the second Rook!', th: 'เรือดำบังคับต้องกิน e8 — ส่งเรืออีกลำขึ้นไปปิดเกมเลย!' },
      },
      {
        accept: ['Rxe8#'],
        feedback: { en: 'Checkmate! Classic Back-Rank battery.', th: 'รุกจน! นี่คือเทคนิคซ้อนเรือพิชิตแถวหลัง' },
      },
    ],
    hint: { en: 'Move 1: Re8+ (Black must play Rxe8). Move 2: Rxe8#.', th: 'ตาที่ 1: Re8+ ตาที่ 2: Rxe8#' },
    payoff: { en: 'Forced Checkmate in 2!', th: 'บังคับรุกจนสมบูรณ์แบบใน 2 ตา!' },
  },
  {
    id: 'skewer_win',
    title: { en: '4. Skewer (Win the Rook Behind)', th: '4. หอกเสียบทะลุคิงกินเรือ (+5 แต้ม)' },
    goal: { en: '2-Move Tactic: Check King first, take Rook behind!', th: 'เดิน 2 จังหวะ: รุกคิงให้หลบ แล้วเสียบกินเรือข้างหลัง!' },
    desc: {
      en: 'A Skewer is the reverse Pin: hit the valuable King in front so it must step aside, exposing the Rook behind it!',
      th: 'หอกเสียบ (Skewer) คือการรุกตัวที่มีค่ากว่าอยู่หน้า (คิง) เพื่อบังคับให้หลบ แล้วเก็บตัวด้านหลังฟรี!',
    },
    fen: 'r3k3/8/8/8/8/8/5PP1/6KR w - - 0 1',
    steps: [
      {
        accept: ['Rh8+'],
        reply: 'Ke7',
        feedback: { en: 'King stepped aside (Ke7)! Now sweep across the 8th rank and take the Rook.', th: 'คิงหลบไป e7 แล้ว! กวาดเรือขึ้นไปกิน a8 เลย' },
      },
      {
        accept: ['Rxa8'],
        feedback: { en: 'Skewered and won the Rook (+5)!', th: 'เสียบทะลุกินเรือสำเร็จ (+5 แต้ม)!' },
      },
    ],
    hint: { en: 'Move 1: Rh8+ (checks e8). Move 2: Rxa8.', th: 'ตาที่ 1: Rh8+ ตาที่ 2: Rxa8' },
    payoff: { en: 'Won a free Rook cleanly!', th: 'ได้เรือฟรี 1 ลำ!' },
  },
  {
    id: 'discovered_win',
    title: { en: '5. Discovered Check (Win the Rook)', th: '5. เปิดแนวรุกซ้อนสองชั้น (+5 แต้ม)' },
    goal: { en: '2-Move Tactic: Move the blocker to check & attack!', th: 'เดิน 2 จังหวะ: ขยับหมากเปิดทางรุกพร้อมโจมตีเรือ!' },
    desc: {
      en: 'Your Bishop blocks your Rook from the Black King. Move the Bishop to c6 — delivering Double Check while targeting the a8 Rook!',
      th: 'บิชอป e4 บังแนวเรือ e2 อยู่ ให้ถอยบิชอปไป c6 เพื่อเปิดรุกสองทางพร้อมกันและเล็งกินเรือ a8!',
    },
    fen: 'r3k3/5ppp/8/8/4B3/8/4RPPP/6K1 w - - 0 1',
    steps: [
      {
        accept: ['Bc6+'],
        reply: 'Kf8',
        feedback: { en: 'Double Check! The Rook cannot capture your Bishop because the King is in check from two pieces — take a8!', th: 'รุกซ้อน 2 ทาง! เรือดำกินบิชอปไม่ได้เพราะคิงโดนรุกพร้อมกัน เก็บเรือ a8 เลย!' },
      },
      {
        accept: ['Bxa8'],
        feedback: { en: 'Captured the Rook (+5) with zero counterplay!', th: 'กินเรือ a8 สำเร็จ (+5 แต้ม) แบบไร้ทางโต้กลับ!' },
      },
    ],
    hint: { en: 'Move 1: Bc6+ (Double Check!). Move 2: Bxa8.', th: 'ตาที่ 1: Bc6+ ตาที่ 2: Bxa8' },
    payoff: { en: 'Double Check prevented Black from defending the Rook!', th: 'การรุกซ้อนบังคับคิงหนี ทำให้เก็บเรือได้ฟรี!' },
  },
  {
    id: 'promo_mate',
    title: { en: '6. Pawn Promotion to Checkmate', th: '6. ดันเบี้ยเลื่อนยศเป็นควีนรุกจน' },
    goal: { en: '2-Move Tactic: Push e7, then promote to Queen!', th: 'เดิน 2 จังหวะ: ดันเบี้ยขึ้นแถว 7 แล้วแปลงร่างเป็นควีนรุกจน!' },
    desc: {
      en: 'Step 1: Push your Pawn to e7 so Black’s King is pushed into the corner. Step 2: Promote on e8 to a Queen for instant checkmate!',
      th: 'จังหวะ 1: ดันเบี้ยไป e7 เพื่อบีบคิงดำเข้ามุม จังหวะ 2: แปลงเบี้ยเป็นควีนที่ e8 เพื่อรุกจนทันที!',
    },
    fen: '7k/8/4P1K1/8/8/8/8/8 w - - 0 1',
    steps: [
      {
        accept: ['e7'],
        reply: 'Kg8',
        feedback: { en: 'Black is forced to Kg8. Push to e8 and promote to Queen!', th: 'คิงดำไม่มีทางเลือกต้องเข้ามุม g8 เดินเบี้ยขึ้น e8 แปลงเป็นควีนเลย!' },
      },
      {
        accept: ['e8=Q#'],
        feedback: { en: 'Checkmate by Promotion! Never underestimate a passed pawn.', th: 'เลื่อนยศเป็นควีนรุกจนสำเร็จ! เบี้ยผ่านแนวป้องกันอันตรายเสมอ' },
      },
    ],
    hint: { en: 'Move 1: e7. Move 2: e8=Q#.', th: 'ตาที่ 1: e7 ตาที่ 2: e8=Q#' },
    payoff: { en: 'Promoted a 1-point pawn into a winning Queen!', th: 'เปลี่ยนเบี้ย 1 คะแนนเป็นควีนปิดฉากชนะเกม!' },
  },
]

const DEMOS: [string, string, string][] = [
  ['Royal Fork', '4k3/1q6/8/8/4N3/8/8/4K3 w - - 0 1', 'Nd6+'],
  ['Sniper Bishop', '4k3/8/8/8/8/8/8/4KB2 w - - 0 1', 'Bb5+'],
  ['Battering Ram', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'Ra8+'],
  ['Smothered Mate', '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', 'Nf7#'],
  ["Scholar's Mate", 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7#'],
  ['En Passant', '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 1', 'dxe6'],
  ['The Queen Falls', '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1', 'Rxd5'],
  ['David vs Goliath', '4k3/8/8/3r4/4P3/8/8/4K3 w - - 0 1', 'exd5'],
]

function Demo({ name, fen, san }: { name: string; fen: string; san: string }) {
  const G = useBoardGame(fen)
  const run = () => { G.load(fen); setTimeout(() => G.play(san), 260) }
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
  ['brilliant', { en: 'Strict Chess.com/Lichess criteria: rare non-pawn piece sacrifice when NOT already crushing (<+3.5), keeping >=48% win chance, while 2nd-best move drops >=10% (after move 5)', th: 'มาตรฐาน Chess.com/Lichess: เสียสละหมากจริง (ไม่นับเบี้ย) ขณะที่ยังไม่ชนะขาด (<+3.5) หลังเดินยัง >=48% และตาอันดับ 2 แย่ลงอย่างน้อย 10% (หลังตาที่ 5)' }],
  ['great', { en: 'Best move when the 2nd-best move loses >=20% win probability — the critical only move', th: 'เป็นตาที่ดีที่สุด และตาอันดับ 2 แย่กว่ามาก (ห่าง >=20%) — ตาสำคัญเพียงตาเดียว' }],
  ['best', { en: 'Matches Stockfish 19 top choice or loses <2% win probability', th: 'ตรงกับ Stockfish 19 หรือเสียโอกาสชนะ <2%' }],
  ['good', { en: 'Loses 2–6% win probability (or still winning by +4.0 pawns or more)', th: 'เสียโอกาสชนะ 2–6% (หรือยังได้เปรียบขาด +4.0 เบี้ยขึ้นไป)' }],
  ['inaccuracy', { en: 'Loses 6–12% win probability', th: 'เสียโอกาสชนะ 6–12%' }],
  ['mistake', { en: 'Loses 12–22% win probability', th: 'เสียโอกาสชนะ 12–22%' }],
  ['blunder', { en: 'Loses >=22% win probability (softened if already +4.0 up or -5.0 down)', th: 'เสียโอกาสชนะ >=22% (ลดหย่อนหากยังชนะขาด +4.0 หรือเป็นรองขาด -5.0 อยู่แล้ว)' }],
]

export default function Learn() {
  const { lang, t } = useLang()
  const isTh = lang === 'th'
  const lk = isTh ? 'th' : 'en'
  const [tab, setTab] = useState<'pieces' | 'lessons' | 'fx'>('pieces')

  // Piece sandbox state
  const [pieceIdx, setPieceIdx] = useState(0)
  const guide = PIECE_GUIDES[pieceIdx]
  const GP = useBoardGame(guide.fen)
  const selectPiece = (i: number) => {
    setPieceIdx(i)
    GP.load(PIECE_GUIDES[i].fen)
  }
  const onSandboxMove = (from: Square, to: Square) => {
    const promo = GP.needsPromo(from, to) ? 'q' : undefined
    const mv = GP.play({ from, to, promotion: promo })
    if (!mv) return false
    // Keep it White's turn in sandbox so the student can keep exploring every move freely
    setTimeout(() => {
      const parts = GP.g.fen().split(' ')
      parts[1] = 'w'
      parts[3] = '-'
      try { GP.g.load(parts.join(' ')); GP.sync() } catch { /* ignore */ }
    }, 350)
    return true
  }

  // Multi-move realistic lessons state
  const [doneIds, setDoneIds] = useState<string[]>(() => {
    const valid = new Set(LESSONS.map((l) => l.id))
    return settings.get<string[]>('lessons', []).filter((id) => valid.has(id))
  })
  const completedCount = LESSONS.filter((l) => doneIds.includes(l.id)).length
  const [idx, setIdx] = useState(0)
  const [stepIdx, setStepIdx] = useState(0)
  const [busyReply, setBusyReply] = useState(false)
  const lesson = LESSONS[idx]
  const G = useBoardGame(lesson.fen)
  const [msg, setMsg] = useState<{ ok: boolean; done?: boolean; text: string } | null>(null)
  const [showHint, setShowHint] = useState(false)

  const pickLesson = (i: number) => {
    setIdx(i)
    setStepIdx(0)
    setBusyReply(false)
    G.load(LESSONS[i].fen)
    setMsg(null)
    setShowHint(false)
  }

  const onLessonMove = (from: Square, to: Square) => {
    if (busyReply) return false
    const promo = G.needsPromo(from, to) ? 'q' : undefined
    const mv = G.play({ from, to, promotion: promo })
    if (!mv) return false

    const curStep = lesson.steps[stepIdx]
    const uci = from + to + (promo ?? '')
    const matched = curStep.accept.includes(mv.san) || curStep.accept.includes(uci)

    if (!matched) {
      ding(false)
      setMsg({ ok: false, text: isTh ? 'ยังไม่ใช่นะ ลองสังเกตเป้าหมายในขั้นตอนนี้หรือกดคำใบ้' : 'Not quite — check the current step goal or click Hint.' })
      setTimeout(() => { G.g.undo(); G.sync() }, 650)
      return true
    }

    ding(true)
    const isFinal = stepIdx >= lesson.steps.length - 1

    if (!isFinal && curStep.reply) {
      setBusyReply(true)
      setMsg({ ok: true, text: curStep.feedback[lk] })
      setTimeout(() => {
        G.play(curStep.reply!, { isLocalPlayer: false })
        setStepIdx((s) => s + 1)
        setBusyReply(false)
      }, 650)
      return true
    }

    // Completed full multi-move sequence!
    const firstTime = !doneIds.includes(lesson.id)
    if (firstTime) {
      const nextDone = [...doneIds, lesson.id]
      setDoneIds(nextDone)
      settings.set('lessons', nextDone)
      addCoins(25)
    }
    setMsg({
      ok: true,
      done: true,
      text: `${curStep.feedback[lk]} (${firstTime ? '+25 Ink Coins!' : lesson.payoff[lk]})`,
    })
    return true
  }

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 16 }}>
        <button className={tab === 'pieces' ? 'on big' : 'big'} onClick={() => setTab('pieces')}>
          <BookIcon size={16} /> {isTh ? 'วิธีเดินหมากทั้งหมด & กติกา' : 'How Pieces Move & Rules'}
        </button>
        <button className={tab === 'lessons' ? 'on big' : 'big'} onClick={() => setTab('lessons')}>
          <SparkIcon size={16} /> {isTh ? `บทเรียนแทคติกเล่นต่อจริง (${completedCount}/${LESSONS.length})` : `Tactical Sequences (${completedCount}/${LESSONS.length})`}
        </button>
        <button className={tab === 'fx' ? 'on big' : 'big'} onClick={() => setTab('fx')}>
          <PlayIcon size={16} /> {isTh ? 'ลูกเล่น & กติกาคะแนน' : 'Effects & Review Rules'}
        </button>
      </div>

      {tab === 'pieces' && (
        <div className="piece-guide-grid">
          <div className="piece-selector">
            {PIECE_GUIDES.map((pg, i) => (
              <button key={pg.id} className={`piece-btn ${i === pieceIdx ? 'on' : ''}`} onClick={() => selectPiece(i)}>
                <Piece code={pg.piece} size={28} />
                <span>{pg.name[lk]}</span>
              </button>
            ))}
          </div>

          <div className="online-lobby" style={{ marginTop: 0, maxWidth: '100%' }}>
            <div>
              <Board
                pieces={GP.pieces}
                orientation="w"
                movableColor="w"
                sideToMove="w"
                dests={GP.dests}
                onMove={onSandboxMove}
                lastMove={GP.last ? [GP.last.from, GP.last.to] : null}
                checkSq={GP.checkSq}
                fx={GP.fx}
                fxKey={GP.fxKey}
                moveFxEvent={GP.moveFxEvent}
                capFxEvent={GP.capFxEvent}
                paperMoveEvent={GP.paperMoveEvent}
              />
            </div>
            <div className="shop-card" style={{ position: 'relative' }}>
              <div className="tape" />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Piece code={guide.piece} size={44} />
                <div>
                  <h3 className="hand" style={{ margin: 0, fontSize: '1.8rem' }}>{guide.name[lk]}</h3>
                  <div className="shop-cat">{guide.value[lk]}</div>
                </div>
              </div>
              <p style={{ fontSize: '.96rem', lineHeight: 1.55 }}>{guide.summary[lk]}</p>
              <div className="opening-tag"><BulbIcon size={14} /> {guide.tips[lk]}</div>
              <button style={{ marginTop: 8 }} onClick={() => GP.load(guide.fen)}>
                <RefreshIcon size={14} /> {isTh ? 'รีเซ็ตกระดานซ้อม' : 'Reset Practice Board'}
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'lessons' && (
        <div className="lesson-wrap">
          <div className="lesson-list">
            <div className="progress" style={{ marginBottom: 10 }}>
              <div style={{ width: `${(completedCount / LESSONS.length) * 100}%` }} />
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
              movableColor={msg?.done || busyReply ? null : G.g.turn()} sideToMove={G.g.turn()}
              dests={G.dests} onMove={onLessonMove}
              lastMove={G.last ? [G.last.from, G.last.to] : null}
              checkSq={G.checkSq} fx={G.fx} fxKey={G.fxKey}
              moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent} paperMoveEvent={G.paperMoveEvent}
            />
          </div>

          <aside className="panel">
            <div className="status" style={{ fontSize: '1.45rem' }}>{lesson.title[lk]}</div>
            <div className="opening-tag">
              <b>{isTh ? `จังหวะที่ ${Math.min(stepIdx + 1, lesson.steps.length)} / ${lesson.steps.length}` : `Step ${Math.min(stepIdx + 1, lesson.steps.length)} / ${lesson.steps.length}`}</b>
              {' — '}{lesson.goal[lk]}
            </div>
            <p style={{ margin: 0 }}>{lesson.desc[lk]}</p>
            {msg && <div className={`pz-state ${msg.done ? 'done' : msg.ok ? 'ok' : 'fail'}`}>{msg.text}</div>}
            {showHint && <div className="coachline" style={{ borderColor: '#d9a62e' }}><BulbIcon size={16} /> {lesson.hint[lk]}</div>}
            <div className="row">
              <button onClick={() => setShowHint(true)}><BulbIcon size={15} /> {t('learn_hint')}</button>
              <button onClick={() => pickLesson(idx)}><RefreshIcon size={14} /> {t('learn_retry')}</button>
              {idx < LESSONS.length - 1 && (
                <button className={msg?.done ? 'on' : ''} onClick={() => pickLesson(idx + 1)}>{t('learn_next')} →</button>
              )}
            </div>
          </aside>
        </div>
      )}

      {tab === 'fx' && (
        <>
          <h2 className="hand">{isTh ? 'ลูกเล่นของหมากแต่ละตัว & มีมหมากรุก' : 'Piece Effects & Chess Memes'}</h2>
          <p>{isTh ? 'กดเพื่อดูเอฟเฟกต์ ทุกเอฟเฟกต์ตรวจจับจากกฎหมากรุกจริงหลังตาเดิน' : 'Click any board to preview. Every effect triggers from real chess rules after the move.'}</p>
          <div className="demos">{DEMOS.map(([n, f, s]) => <Demo key={n} name={n} fen={f} san={s} />)}</div>

          <h2 className="hand">{isTh ? 'กฎให้คะแนนตาเดิน' : 'Move Classification Rules'}</h2>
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
