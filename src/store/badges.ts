import { useEffect, useState } from 'react'
import { spendCoins } from './shop'

export type TitleCode = 'GM' | 'IM' | 'FM' | 'NM' | 'CM' | 'CT' | 'DEV'
export type PersonaMode = 'off' | 'kuz' | 'kafile'
export type FrameId =
  | 'classic_ink'
  | 'sketch_tape'
  | 'crimson_seal'
  | 'blueprint_draft'
  | 'creator_aurora'
  | 'grandmaster_crown'

export interface TitleMeta {
  code: TitleCode
  label: { en: string; th: string }
  desc: { en: string; th: string }
  color: string
  bg: string
}

export const TITLE_META: Record<TitleCode, TitleMeta> = {
  GM: {
    code: 'GM',
    label: { en: 'Grandmaster', th: 'แกรนด์มาสเตอร์ (GM)' },
    desc: { en: 'Highest competitive chess title (2500+)', th: 'ตำแหน่งสูงสุดของการแข่งขันหมากรุกสากล' },
    color: '#c0452f',
    bg: '#fae0db',
  },
  IM: {
    code: 'IM',
    label: { en: 'International Master', th: 'อินเตอร์เนชันแนลมาสเตอร์ (IM)' },
    desc: { en: 'Elite master title (2400+)', th: 'ปรมาจารย์ระดับนานาชาติ' },
    color: '#c45d12',
    bg: '#fdebd9',
  },
  FM: {
    code: 'FM',
    label: { en: 'FIDE Master', th: 'ฟิเดมาสเตอร์ (FM)' },
    desc: { en: 'Recognized titled competitor (2300+)', th: 'นักกีฬาระดับฟิเดมาสเตอร์' },
    color: '#2f5d9a',
    bg: '#dce7f5',
  },
  NM: {
    code: 'NM',
    label: { en: 'National Master', th: 'มาสเตอร์ระดับประเทศ (NM)' },
    desc: { en: 'Master class national competitor (2200+)', th: 'นักกีฬาระดับมาสเตอร์ประจำชาติ' },
    color: '#3f7d4e',
    bg: '#e2f0e5',
  },
  CM: {
    code: 'CM',
    label: { en: 'Candidate Master', th: 'แคนดิเดตมาสเตอร์ (CM)' },
    desc: { en: 'Candidate titled player (2000+)', th: 'นักหมากรุกที่ผ่านเกณฑ์ CM' },
    color: '#6b6ab0',
    bg: '#e8e8f7',
  },
  CT: {
    code: 'CT',
    label: { en: 'Creator', th: 'ครีเอเตอร์ (CT)' },
    desc: { en: 'Official SketchChess content creator & streamer', th: 'ครีเอเตอร์และสตรีมเมอร์อย่างเป็นทางการ' },
    color: '#7a3380',
    bg: '#f2e0f5',
  },
  DEV: {
    code: 'DEV',
    label: { en: 'Founder / Dev', th: 'ผู้พัฒนา (DEV)' },
    desc: { en: 'SketchChess creator & developer (not a chess GM!)', th: 'ผู้สร้างและพัฒนา SketchChess (ไม่ใช่ GM หมากรุก!)' },
    color: '#f2c94c',
    bg: '#2a2420',
  },
}

export interface ProfileFrame {
  id: FrameId
  name: { en: string; th: string }
  desc: { en: string; th: string }
  price: number
  rarity: 'common' | 'rare' | 'epic' | 'legendary'
}

export const PROFILE_FRAMES: ProfileFrame[] = [
  {
    id: 'classic_ink',
    name: { en: 'Classic Ink Border', th: 'กรอบหมึกคลาสสิก' },
    desc: { en: 'Crisp hand-inked double border from the sketchbook.', th: 'กรอบลายเส้นหมึกสองชั้นแบบสมุดสเก็ตช์' },
    price: 0,
    rarity: 'common',
  },
  {
    id: 'sketch_tape',
    name: { en: 'Studio Masking Tape', th: 'กรอบเทปกาวสตูดิโอ' },
    desc: { en: 'Pinned to the desk with bright drafting tape & amber trim.', th: 'ติดเทปกระดาษเหลืองสไตล์นักวาดภาพ' },
    price: 60,
    rarity: 'rare',
  },
  {
    id: 'crimson_seal',
    name: { en: 'Crimson Wax Seal', th: 'กรอบตราประทับแดง' },
    desc: { en: 'Bold vermilion seal border reserved for fierce attackers.', th: 'ขอบตราครั่งสีแดงชาดสำหรับสายบุก' },
    price: 120,
    rarity: 'rare',
  },
  {
    id: 'blueprint_draft',
    name: { en: 'Blueprint Architect', th: 'กรอบเขียนแบบบลูปรินต์' },
    desc: { en: 'Geometric drafting corners on cobalt vellum.', th: 'กรอบเขียนแบบวิศวกรสีน้ำเงินเข้ม' },
    price: 140,
    rarity: 'epic',
  },
  {
    id: 'creator_aurora',
    name: { en: 'Creator Spotlight', th: 'กรอบครีเอเตอร์ (CT)' },
    desc: { en: 'Vibrant violet-and-gold double sketch border.', th: 'กรอบพิเศษสีม่วงทองสำหรับสายทำคอนเทนต์' },
    price: 200,
    rarity: 'epic',
  },
  {
    id: 'grandmaster_crown',
    name: { en: 'Grandmaster Gold Leaf', th: 'กรอบทองคำแกรนด์มาสเตอร์' },
    desc: { en: 'Gilded royal sketch border radiating golden ink.', th: 'กรอบทองคำเปลวหรูหราระดับท็อปเซิร์ฟเวอร์' },
    price: 300,
    rarity: 'legendary',
  },
]

export interface LeaderboardEntry {
  id: string
  name: string
  title: TitleCode | null
  fairPlay: boolean
  elo: number
  peak: number
  winRate: number
  games: number
  frame: FrameId
  country: string
  isMe?: boolean
}

export const SERVER_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'lb-1', name: 'NakamuraInk', title: 'GM', fairPlay: true, elo: 2890, peak: 2945, winRate: 78, games: 412, frame: 'grandmaster_crown', country: 'US' },
  { id: 'lb-2', name: 'CarlsenSketch', title: 'GM', fairPlay: true, elo: 2865, peak: 2920, winRate: 76, games: 368, frame: 'grandmaster_crown', country: 'NO' },
  { id: 'lb-3', name: 'GothamDraft', title: 'IM', fairPlay: true, elo: 2640, peak: 2690, winRate: 71, games: 520, frame: 'creator_aurora', country: 'US' },
  { id: 'lb-4', name: 'GothamSubRook', title: 'CT', fairPlay: true, elo: 2495, peak: 2540, winRate: 68, games: 318, frame: 'creator_aurora', country: 'US' },
  { id: 'lb-5', name: 'BotezCanvas', title: 'CT', fairPlay: true, elo: 2380, peak: 2430, winRate: 65, games: 295, frame: 'crimson_seal', country: 'CA' },
  { id: 'lb-6', name: 'RosenQuill', title: 'IM', fairPlay: true, elo: 2510, peak: 2565, winRate: 69, games: 405, frame: 'blueprint_draft', country: 'US' },
  { id: 'lb-7', name: 'SiamCheckmate', title: 'FM', fairPlay: true, elo: 2345, peak: 2390, winRate: 66, games: 244, frame: 'crimson_seal', country: 'TH' },
  { id: 'lb-8', name: 'BanglamphuInk', title: 'NM', fairPlay: true, elo: 2215, peak: 2270, winRate: 63, games: 198, frame: 'sketch_tape', country: 'TH' },
  { id: 'lb-9', name: 'ShogiCross', title: 'CM', fairPlay: true, elo: 2040, peak: 2110, winRate: 60, games: 176, frame: 'blueprint_draft', country: 'JP' },
  { id: 'lb-10', name: 'SeoulTactician', title: null, fairPlay: true, elo: 1890, peak: 1940, winRate: 58, games: 154, frame: 'sketch_tape', country: 'KR' },
  { id: 'lb-11', name: 'CleanHuman99', title: null, fairPlay: true, elo: 1560, peak: 1620, winRate: 54, games: 112, frame: 'classic_ink', country: 'GB' },
  { id: 'lb-12', name: 'PencilOpening', title: null, fairPlay: true, elo: 1210, peak: 1265, winRate: 51, games: 64, frame: 'classic_ink', country: 'TH' },
]

export interface BadgesState {
  ownedFrames: FrameId[]
  equippedFrame: FrameId
  title: TitleCode | null
  fairPlayVerified: boolean
  personaMode: PersonaMode
}

const KEY = 'sketch.badges'
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const defaultBadges = (): BadgesState => ({
  ownedFrames: ['classic_ink'],
  equippedFrame: 'classic_ink',
  title: null,
  fairPlayVerified: true,
  personaMode: 'off',
})

export function getBadgesState(): BadgesState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultBadges()
    const p = JSON.parse(raw) as Partial<BadgesState>
    const owned = Array.from(new Set<FrameId>(['classic_ink', ...(Array.isArray(p.ownedFrames) ? p.ownedFrames : [])]))
    const equipped = p.equippedFrame && owned.includes(p.equippedFrame) ? p.equippedFrame : 'classic_ink'
    return {
      ownedFrames: owned,
      equippedFrame: equipped,
      title: p.title ?? null,
      fairPlayVerified: p.fairPlayVerified ?? true,
      personaMode: p.personaMode === 'kuz' || p.personaMode === 'kafile' ? p.personaMode : 'off',
    }
  } catch {
    return defaultBadges()
  }
}

function saveBadges(st: BadgesState) {
  localStorage.setItem(KEY, JSON.stringify(st))
  notify()
}

export function equipFrame(id: FrameId): boolean {
  const st = getBadgesState()
  if (!st.ownedFrames.includes(id)) return false
  saveBadges({ ...st, equippedFrame: id })
  return true
}

export function buyFrame(id: FrameId): boolean {
  const st = getBadgesState()
  if (st.ownedFrames.includes(id)) return equipFrame(id)
  const frame = PROFILE_FRAMES.find((f) => f.id === id)
  if (!frame) return false
  if (!spendCoins(frame.price)) return false
  saveBadges({
    ...st,
    ownedFrames: [...st.ownedFrames, id],
    equippedFrame: id,
  })
  return true
}

export function setTitleBadge(title: TitleCode | null) {
  const st = getBadgesState()
  saveBadges({ ...st, title })
}

export function setPersonaMode(personaMode: PersonaMode) {
  const st = getBadgesState()
  const title = personaMode !== 'off' && !st.title ? 'DEV' : st.title
  saveBadges({ ...st, personaMode, title })
}

export function toggleFounderPersona(): PersonaMode {
  const st = getBadgesState()
  const next: PersonaMode = st.personaMode === 'kafile' ? 'kuz' : 'kafile'
  setPersonaMode(next)
  return next
}

export function resolveDisplayIdentity(
  baseName: string,
  realElo: number,
  realFormatted: string,
  personaMode: PersonaMode
) {
  if (personaMode === 'kafile') {
    return { name: 'Kafile', elo: 300, formatted: '300', tagEn: '2-Yr Main (Meme Elo)', tagTh: 'บัญชีหลัก 2 ปี (Elo 300)' }
  }
  if (personaMode === 'kuz') {
    return { name: 'Kuz', elo: realElo, formatted: realFormatted, tagEn: 'Fresh Account (Real Elo)', tagTh: 'บัญชีใหม่ (Elo จริง)' }
  }
  return { name: baseName, elo: realElo, formatted: realFormatted, tagEn: '', tagTh: '' }
}

export function getRankedLeaderboard(me: {
  name: string
  elo: number
  peak: number
  winRate: number
  games: number
  title: TitleCode | null
  fairPlay: boolean
  frame: FrameId
}): (LeaderboardEntry & { rank: number })[] {
  const myEntry: LeaderboardEntry = {
    id: 'me',
    name: me.name || 'You',
    title: me.title,
    fairPlay: me.fairPlay,
    elo: me.elo,
    peak: me.peak,
    winRate: me.winRate,
    games: me.games,
    frame: me.frame,
    country: 'YOU',
    isMe: true,
  }
  return [...SERVER_LEADERBOARD, myEntry]
    .sort((a, b) => b.elo - a.elo)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }))
}

export function useBadges() {
  const [st, setSt] = useState<BadgesState>(() => getBadgesState())
  useEffect(() => {
    const f = () => setSt(getBadgesState())
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    ...st,
    equipFrame,
    buyFrame,
    setTitleBadge,
    setPersonaMode,
    toggleFounderPersona,
  }
}
