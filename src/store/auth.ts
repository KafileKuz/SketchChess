import { useEffect, useState } from 'react'
import { firebaseConfig, getFirebase } from '../online/firebase'

export interface UserProfile {
  uid: string
  name: string
  isGuest: boolean
  email?: string
}

const KEY = 'paper.user'
const readUser = (): UserProfile | null => {
  try { const v = localStorage.getItem(KEY); return v ? JSON.parse(v) : null } catch { return null }
}
const writeUser = (u: UserProfile | null) => {
  if (u) localStorage.setItem(KEY, JSON.stringify(u))
  else localStorage.removeItem(KEY)
}

let currentUser: UserProfile | null = readUser()
const subs = new Set<() => void>()
const setUser = (u: UserProfile | null) => {
  currentUser = u
  writeUser(u)
  subs.forEach((f) => f())
}

// Keep Firebase Auth state synced if configured
if (firebaseConfig) {
  getFirebase().then(({ auth, authMod }) => {
    authMod.onAuthStateChanged(auth, (u: { uid: string; displayName?: string; isAnonymous?: boolean; email?: string } | null) => {
      if (!u) { setUser(null); return }
      setUser({
        uid: u.uid,
        name: u.displayName || (u.isAnonymous ? 'Guest-' + u.uid.slice(0, 4).toUpperCase() : (u.email?.split('@')[0] || 'Player')),
        isGuest: !!u.isAnonymous,
        email: u.email || undefined,
      })
    })
  }).catch(() => {})
}

export const getUser = () => currentUser

export async function continueAsGuest(displayName?: string): Promise<UserProfile> {
  const clean = displayName?.trim()
  if (!firebaseConfig) {
    const uid = 'local-' + Math.random().toString(36).slice(2, 8)
    const u: UserProfile = { uid, name: clean || 'Guest-' + uid.slice(-4).toUpperCase(), isGuest: true }
    setUser(u)
    return u
  }
  const { auth, authMod, db, fs } = await getFirebase()
  const cred = await authMod.signInAnonymously(auth)
  const name = clean || 'Guest-' + cred.user.uid.slice(0, 4).toUpperCase()
  await authMod.updateProfile(cred.user, { displayName: name }).catch(() => {})
  await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name, isGuest: true }, { merge: true }).catch(() => {})
  const u: UserProfile = { uid: cred.user.uid, name, isGuest: true }
  setUser(u)
  return u
}

export async function signUp(email: string, password: string, displayName: string): Promise<UserProfile> {
  if (!firebaseConfig) throw new Error('ต้องตั้งค่า VITE_FIREBASE_CONFIG ก่อนจึงจะสมัครสมาชิกออนไลน์ได้ (ตอนนี้ใช้โหมด Guest ได้เลย)')
  const clean = displayName.trim() || email.split('@')[0] || 'Player'
  const { auth, authMod, db, fs } = await getFirebase()
  const cred = await authMod.createUserWithEmailAndPassword(auth, email.trim(), password)
  await authMod.updateProfile(cred.user, { displayName: clean }).catch(() => {})
  await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name: clean, isGuest: false, email: email.trim() }, { merge: true }).catch(() => {})
  const u: UserProfile = { uid: cred.user.uid, name: clean, isGuest: false, email: email.trim() }
  setUser(u)
  return u
}

export async function signIn(email: string, password: string): Promise<UserProfile> {
  if (!firebaseConfig) throw new Error('ต้องตั้งค่า VITE_FIREBASE_CONFIG ก่อนจึงจะเข้าสู่ระบบออนไลน์ได้ (ตอนนี้ใช้โหมด Guest ได้เลย)')
  const { auth, authMod } = await getFirebase()
  const cred = await authMod.signInWithEmailAndPassword(auth, email.trim(), password)
  const u: UserProfile = {
    uid: cred.user.uid,
    name: cred.user.displayName || email.split('@')[0] || 'Player',
    isGuest: false,
    email: cred.user.email || email.trim(),
  }
  setUser(u)
  return u
}

export async function logOut(): Promise<void> {
  if (firebaseConfig) {
    const { auth, authMod } = await getFirebase().catch(() => ({ auth: null, authMod: null }))
    if (auth && authMod) await authMod.signOut(auth).catch(() => {})
  }
  setUser(null)
}

export function useAuth() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return { user: currentUser, continueAsGuest, signUp, signIn, logOut }
}
