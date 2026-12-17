import { useEffect, useState } from 'react'
import type { UserProfile } from './auth'
import { grantSecretFrame, setTitleBadge } from './badges'
import { addCoins } from './shop'

export interface FounderState {
  founderUnlockedUid: string | null
  kuzActive: boolean
  adminTopQueue: boolean
  lifetimePremium: boolean
  kuzSlayerUnlocked: boolean
}

const KEY = 'sketch.founder'
const PREMIUM_KEY = 'sketch.lifetimePremium'
const EXPECTED_FOUNDER_KEY = (import.meta.env.VITE_FOUNDER_KEY as string | undefined) || 'CRAFTICAL-KUZ'
const ENV_FOUNDER_EMAIL = (import.meta.env.VITE_FOUNDER_EMAIL as string | undefined)?.toLowerCase()
const ENV_FOUNDER_UID = import.meta.env.VITE_FOUNDER_UID as string | undefined

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

const readFounder = (): FounderState => {
  try {
    const raw = localStorage.getItem(KEY)
    const prem = localStorage.getItem(PREMIUM_KEY) === '1'
    if (!raw) {
      return { founderUnlockedUid: null, kuzActive: false, adminTopQueue: false, lifetimePremium: prem, kuzSlayerUnlocked: false }
    }
    const p = JSON.parse(raw) as Partial<FounderState>
    return {
      founderUnlockedUid: p.founderUnlockedUid ?? null,
      kuzActive: !!p.kuzActive,
      adminTopQueue: !!p.adminTopQueue,
      lifetimePremium: !!(p.lifetimePremium || prem),
      kuzSlayerUnlocked: !!p.kuzSlayerUnlocked,
    }
  } catch {
    return { founderUnlockedUid: null, kuzActive: false, adminTopQueue: false, lifetimePremium: false, kuzSlayerUnlocked: false }
  }
}

const saveFounder = (st: FounderState) => {
  localStorage.setItem(KEY, JSON.stringify(st))
  if (st.lifetimePremium) localStorage.setItem(PREMIUM_KEY, '1')
  notify()
}

/**
 * STRICT NON-GUEST CHECK:
 * Guests can NEVER obtain founder/Kuz privileges even if they type "Kafile" or "Kuz".
 */
export function isVerifiedFounder(user: UserProfile | null): boolean {
  if (!user || user.isGuest) return false
  const st = readFounder()
  if (st.founderUnlockedUid && st.founderUnlockedUid === user.uid) return true
  if (ENV_FOUNDER_UID && user.uid === ENV_FOUNDER_UID) return true
  if (ENV_FOUNDER_EMAIL && user.email?.toLowerCase() === ENV_FOUNDER_EMAIL) return true
  return false
}

export function unlockFounderForUser(user: UserProfile | null, keyInput: string): boolean {
  if (!user || user.isGuest) return false
  if (keyInput.trim().toUpperCase() !== EXPECTED_FOUNDER_KEY.toUpperCase()) return false
  const st = readFounder()
  // Remains incognito (kuzActive: false) by default until unleashed mid-match!
  saveFounder({ ...st, founderUnlockedUid: user.uid, kuzActive: false })
  return true
}

export function activateKuzBoss() {
  const st = readFounder()
  saveFounder({ ...st, kuzActive: true })
}

export function deactivateKuzBoss() {
  const st = readFounder()
  if (!st.kuzActive) return
  saveFounder({ ...st, kuzActive: false })
}

export function setAdminTopQueue(v: boolean) {
  const st = readFounder()
  saveFounder({ ...st, adminTopQueue: v })
}

/** Awarded to a player who defeats Kuz in his true boss form! */
export function grantKuzSlayerReward() {
  const st = readFounder()
  const firstTime = !st.kuzSlayerUnlocked
  saveFounder({ ...st, lifetimePremium: true, kuzSlayerUnlocked: true })
  setTitleBadge('SLAYER')
  grantSecretFrame('prismatic_crown')
  if (firstTime) addCoins(1000)
}

export function hasLifetimePremium(): boolean {
  return readFounder().lifetimePremium || localStorage.getItem(PREMIUM_KEY) === '1'
}

export function useFounder(user: UserProfile | null) {
  const [st, setSt] = useState<FounderState>(() => readFounder())
  useEffect(() => {
    const f = () => setSt(readFounder())
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  const verified = isVerifiedFounder(user)
  return {
    ...st,
    verified,
    kuzActive: verified && st.kuzActive,
    hasPrismatic: (verified && st.kuzActive) || st.kuzSlayerUnlocked,
    unlockFounder: (key: string) => unlockFounderForUser(user, key),
    activateKuzBoss,
    deactivateKuzBoss,
    setAdminTopQueue,
    grantKuzSlayerReward,
  }
}
