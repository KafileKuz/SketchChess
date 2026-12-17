import { useEffect, useState } from 'react'
import { spendCoins } from './shop'

export type TitleCode = 'GM' | 'IM' | 'FM' | 'NM' | 'CM' | 'WGM' | 'WIM' | 'CT' | 'DEV' | 'SLAYER'
export type PersonaMode = 'off' | 'kuz' | 'kafile'
export type FrameId =
  | 'classic_ink'
  | 'sketch_tape'
  | 'crimson_seal'
  | 'blueprint_draft'
  | 'creator_aurora'
  | 'grandmaster_crown'
  | 'prismatic_crown'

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
    desc: { en: 'Highest FIDE competitive chess title (2400+)', th: 'ตำแหน่งสูงสุดของการแข่งขันหมากรุกสากล (2400+)' },
    color: '#c0452f',
    bg: '#fae0db',
  },
  IM: {
    code: 'IM',
    label: { en: 'International Master', th: 'อินเตอร์เนชันแนลมาสเตอร์ (IM)' },
    desc: { en: 'Elite international master title (2300+)', th: 'ปรมาจารย์ระดับนานาชาติ (2300+)' },
    color: '#c45d12',
    bg: '#fdebd9',
  },
  WGM: {
    code: 'WGM',
    label: { en: 'Woman Grandmaster', th: 'แกรนด์มาสเตอร์หญิง (WGM)' },
    desc: { en: 'FIDE Woman Grandmaster title', th: 'ตำแหน่งแกรนด์มาสเตอร์หญิงระดับโลก' },
    color: '#b03060',
    bg: '#fbe3ee',
  },
  WIM: {
    code: 'WIM',
    label: { en: 'Woman International Master', th: 'มาสเตอร์นานาชาติหญิง (WIM)' },
    desc: { en: 'FIDE Woman International Master title', th: 'ตำแหน่งมาสเตอร์นานาชาติหญิง' },
    color: '#9b4d96',
    bg: '#f4e6f3',
  },
  FM: {
    code: 'FM',
    label: { en: 'FIDE Master', th: 'ฟิเดมาสเตอร์ (FM)' },
    desc: { en: 'Recognized titled competitor (2200+)', th: 'นักกีฬาระดับฟิเดมาสเตอร์ (2200+)' },
    color: '#2f5d9a',
    bg: '#dce7f5',
  },
  NM: {
    code: 'NM',
    label: { en: 'National Master', th: 'มาสเตอร์ระดับประเทศ (NM)' },
    desc: { en: 'Master class national competitor (2000+)', th: 'นักกีฬาระดับมาสเตอร์ประจำชาติ (2000+)' },
    color: '#3f7d4e',
    bg: '#e2f0e5',
  },
  CM: {
    code: 'CM',
    label: { en: 'Candidate Master', th: 'แคนดิเดตมาสเตอร์ (CM)' },
    desc: { en: 'Candidate titled player (1800+)', th: 'นักหมากรุกที่ผ่านเกณฑ์ CM (1800+)' },
    color: '#6b6ab0',
    bg: '#e8e8f7',
  },
  CT: {
    code: 'CT',
    label: { en: 'Creator', th: 'ครีเอเตอร์ (CT)' },
    desc: { en: 'Official Craftical Studio content creator & Live Chess host', th: 'ครีเอเตอร์และผู้ไลฟ์สตรีมอย่างเป็นทางการ' },
    color: '#7a3380',
    bg: '#f2e0f5',
  },
  DEV: {
    code: 'DEV',
    label: { en: 'Founder / Dev', th: 'ผู้พัฒนา (DEV)' },
    desc: { en: 'Craftical Studio creator & developer', th: 'ผู้สร้างและพัฒนา Craftical Studio' },
    color: '#f2c94c',
    bg: '#2a2420',
  },
  SLAYER: {
    code: 'SLAYER',
    label: { en: 'Kuz Slayer', th: 'ผู้พิชิต Kuz (SLAYER)' },
    desc: { en: 'Defeated the awakened Kuz boss in a real match — grants Lifetime Premium', th: 'ผู้เอาชนะร่างจริงของ Kuz สำเร็จ ได้รับพรีเมียมถาวร' },
    color: '#ffffff',
    bg: '#7a3380',
  },
}

export interface ProfileFrame {
  id: FrameId
  name: { en: string; th: string }
  desc: { en: string; th: string }
  price: number
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'
  secret?: boolean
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
  {
    id: 'prismatic_crown',
    name: { en: 'Prismatic Horizon', th: 'กรอบปริซึมรุ้ง (ลับ)' },
    desc: { en: 'Iridescent holographic frame — exclusive to Kuz & Kuz Slayers.', th: 'กรอบแสงปริซึมรุ้งพิเศษเฉพาะร่าง Kuz และผู้พิชิต Kuz' },
    price: 0,
    rarity: 'mythic',
    secret: true,
  },
]

export interface LeaderboardEntry {
  id: string
  name: string
  title: TitleCode | null
  elo: number
  peak: number
  winRate: number
  games: number
  frame: FrameId
  country: string
  isMe?: boolean
  suspect?: boolean
}

export const SERVER_LEADERBOARD: LeaderboardEntry[] = [
  { id: 'lb-1', name: 'NakamuraInk', title: 'GM', elo: 2890, peak: 2945, winRate: 78, games: 412, frame: 'grandmaster_crown', country: 'US' },
  { id: 'lb-2', name: 'CarlsenSketch', title: 'GM', elo: 2865, peak: 2920, winRate: 76, games: 368, frame: 'grandmaster_crown', country: 'NO' },
  { id: 'lb-3', name: 'GothamDraft', title: 'IM', elo: 2640, peak: 2690, winRate: 71, games: 520, frame: 'creator_aurora', country: 'US' },
  { id: 'lb-4', name: 'GothamSubRook', title: 'CT', elo: 2495, peak: 2540, winRate: 68, games: 318, frame: 'creator_aurora', country: 'US' },
  { id: 'lb-5', name: 'EngineGhost_X', title: null, elo: 2530, peak: 2530, winRate: 96, games: 34, frame: 'crimson_seal', country: 'XX', suspect: true },
  { id: 'lb-6', name: 'RosenQuill', title: 'IM', elo: 2510, peak: 2565, winRate: 69, games: 405, frame: 'blueprint_draft', country: 'US' },
  { id: 'lb-7', name: 'BotezCanvas', title: 'CT', elo: 2380, peak: 2430, winRate: 65, games: 295, frame: 'crimson_seal', country: 'CA' },
  { id: 'lb-8', name: 'SiamCheckmate', title: 'FM', elo: 2345, peak: 2390, winRate: 66, games: 244, frame: 'crimson_seal', country: 'TH' },
  { id: 'lb-9', name: 'BanglamphuInk', title: 'NM', elo: 2145, peak: 2195, winRate: 63, games: 198, frame: 'sketch_tape', country: 'TH' },
  { id: 'lb-10', name: 'ShogiCross', title: 'CM', elo: 1940, peak: 2010, winRate: 60, games: 176, frame: 'blueprint_draft', country: 'JP' },
  { id: 'lb-11', name: 'SeoulTactician', title: null, elo: 1680, peak: 1740, winRate: 58, games: 154, frame: 'sketch_tape', country: 'KR' },
  { id: 'lb-12', name: 'PencilOpening', title: null, elo: 1210, peak: 1265, winRate: 51, games: 64, frame: 'classic_ink', country: 'TH' },
]

export interface BadgesState {
  ownedFrames: FrameId[]
  equippedFrame: FrameId
  title: TitleCode | null
  personaMode: PersonaMode
}

const KEY = 'sketch.badges'
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const defaultBadges = (): BadgesState => ({
  ownedFrames: ['classic_ink'],
  equippedFrame: 'classic_ink',
  title: null,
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

export function grantSecretFrame(id: FrameId) {
  const st = getBadgesState()
  saveBadges({
    ...st,
    ownedFrames: Array.from(new Set([...st.ownedFrames, id])),
    equippedFrame: id,
  })
}

export function buyFrame(id: FrameId): boolean {
  const st = getBadgesState()
  if (st.ownedFrames.includes(id)) return equipFrame(id)
  const frame = PROFILE_FRAMES.find((f) => f.id === id)
  if (!frame || frame.secret) return false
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
  saveBadges({ ...st, personaMode })
}

export function resolveDisplayIdentity(
  baseName: string,
  realElo: number,
  realFormatted: string,
  personaMode: PersonaMode
) {
  if (personaMode === 'kafile') {
    return { name: 'Kafile', elo: 300, formatted: '300', tagEn: 'Class E · 2-Yr Account', tagTh: 'บัญชีหลัก 2 ปี (300 Elo)' }
  }
  if (personaMode === 'kuz') {
    return { name: 'Kuz', elo: realElo, formatted: realFormatted, tagEn: 'True Form', tagTh: 'ร่างจริง Kuz' }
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
  frame: FrameId
  country: string
  bannedNames?: string[]
}): (LeaderboardEntry & { rank: number })[] {
  const banned = new Set((me.bannedNames ?? []).map((x) => x.toLowerCase()))
  const myEntry: LeaderboardEntry = {
    id: 'me',
    name: me.name || 'You',
    title: me.title,
    elo: me.elo,
    peak: me.peak,
    winRate: me.winRate,
    games: me.games,
    frame: me.frame,
    country: me.country || 'TH',
    isMe: true,
  }
  return [...SERVER_LEADERBOARD.filter((x) => !banned.has(x.name.toLowerCase())), myEntry]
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
    grantSecretFrame,
    setTitleBadge,
    setPersonaMode,
  }
}
