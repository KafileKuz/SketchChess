import { useEffect, useState } from 'react'
import type { TitleCode } from './badges'

export interface ExtendedProfile {
  avatarDataUrl: string | null
  bio: string
  country: string
  favoriteOpening: string
  friendCode: string
}

export interface FriendEntry {
  id: string
  name: string
  title: TitleCode | null
  elo: number
  status: 'online' | 'ingame' | 'offline'
  country: string
}

export interface ChatMessage {
  id: string
  sender: string
  text: string
  ts: number
  isMe: boolean
}

const PROFILE_KEY = 'sketch.extProfile'
const FRIENDS_KEY = 'sketch.friends'
const CHAT_KEY = 'sketch.chats'

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const genCode = () => 'SK-' + Math.random().toString(36).slice(2, 6).toUpperCase()

const defaultProfile = (): ExtendedProfile => ({
  avatarDataUrl: null,
  bio: 'Hand-inked chess enthusiast.',
  country: 'TH',
  favoriteOpening: 'Italian Game',
  friendCode: genCode(),
})

const STARTER_FRIENDS: FriendEntry[] = [
  { id: 'fr-1', name: 'SiamCheckmate', title: 'FM', elo: 2345, status: 'online', country: 'TH' },
  { id: 'fr-2', name: 'GothamDraft', title: 'IM', elo: 2640, status: 'ingame', country: 'US' },
]

export function getExtendedProfile(): ExtendedProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) {
      const def = defaultProfile()
      localStorage.setItem(PROFILE_KEY, JSON.stringify(def))
      return def
    }
    return { ...defaultProfile(), ...JSON.parse(raw) }
  } catch {
    return defaultProfile()
  }
}

export function updateExtendedProfile(patch: Partial<ExtendedProfile>) {
  const next = { ...getExtendedProfile(), ...patch }
  localStorage.setItem(PROFILE_KEY, JSON.stringify(next))
  notify()
}

/** Resizes & center-crops any uploaded avatar image onto a 160x160 JPEG data URL. */
export function uploadAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image'))
      img.onload = () => {
        const S = 160
        const cv = document.createElement('canvas')
        cv.width = S
        cv.height = S
        const ctx = cv.getContext('2d')!
        const min = Math.min(img.width, img.height)
        const sx = (img.width - min) / 2
        const sy = (img.height - min) / 2
        ctx.drawImage(img, sx, sy, min, min, 0, 0, S, S)
        const dataUrl = cv.toDataURL('image/jpeg', 0.82)
        updateExtendedProfile({ avatarDataUrl: dataUrl })
        resolve(dataUrl)
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export function getFriends(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY)
    if (!raw) {
      localStorage.setItem(FRIENDS_KEY, JSON.stringify(STARTER_FRIENDS))
      return STARTER_FRIENDS
    }
    return JSON.parse(raw)
  } catch {
    return STARTER_FRIENDS
  }
}

export function addFriend(nameOrCode: string): FriendEntry | null {
  const clean = nameOrCode.trim()
  if (!clean) return null
  const list = getFriends()
  if (list.some((f) => f.name.toLowerCase() === clean.toLowerCase())) return null
  const entry: FriendEntry = {
    id: 'fr-' + Date.now(),
    name: clean.replace(/^#/, ''),
    title: null,
    elo: 1150,
    status: 'online',
    country: 'TH',
  }
  localStorage.setItem(FRIENDS_KEY, JSON.stringify([...list, entry]))
  notify()
  return entry
}

export function removeFriend(id: string) {
  const list = getFriends().filter((f) => f.id !== id)
  localStorage.setItem(FRIENDS_KEY, JSON.stringify(list))
  notify()
}

function readChats(): Record<string, ChatMessage[]> {
  try {
    const raw = localStorage.getItem(CHAT_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function getChannelMessages(channelId: string): ChatMessage[] {
  const all = readChats()
  if (all[channelId]?.length) return all[channelId]
  if (channelId.startsWith('live-')) {
    return [
      { id: 'm1', sender: 'GothamDraft', text: 'Welcome to the live board! Drop your move ideas.', ts: Date.now() - 45000, isMe: false },
      { id: 'm2', sender: 'SiamCheckmate', text: 'Sacrifice the ROOOOK!', ts: Date.now() - 20000, isMe: false },
    ]
  }
  return []
}

export function sendChatMessage(channelId: string, sender: string, text: string) {
  const clean = text.trim()
  if (!clean) return
  const all = readChats()
  const list = all[channelId] ?? getChannelMessages(channelId)
  const msg: ChatMessage = { id: 'm-' + Date.now() + Math.random(), sender, text: clean, ts: Date.now(), isMe: true }
  all[channelId] = [...list.slice(-39), msg]
  localStorage.setItem(CHAT_KEY, JSON.stringify(all))
  notify()
}

export function useSocial() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    profile: getExtendedProfile(),
    friends: getFriends(),
    updateProfile: updateExtendedProfile,
    uploadAvatar: uploadAvatarFile,
    addFriend,
    removeFriend,
    getMessages: getChannelMessages,
    sendMessage: sendChatMessage,
  }
}
