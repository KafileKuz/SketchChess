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

interface LocalAccount {
  uid: string
  name: string
  email: string
  password: string
}

const ACCOUNTS_KEY = 'sketch.accounts'
const readAccounts = (): LocalAccount[] => {
  try {
    const v = localStorage.getItem(ACCOUNTS_KEY)
    return v ? JSON.parse(v) : []
  } catch {
    return []
  }
}
const writeAccounts = (list: LocalAccount[]) => localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list))

export async function signUp(email: string, password: string, displayName: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase()
  const clean = displayName.trim() || cleanEmail.split('@')[0] || 'Player'
  if (!firebaseConfig) {
    if (password.length < 6) throw new Error('weak-password')
    const accounts = readAccounts()
    if (accounts.some((a) => a.email === cleanEmail)) throw new Error('email-already-in-use')
    const acc: LocalAccount = { uid: 'acc-' + Math.random().toString(36).slice(2, 10), name: clean, email: cleanEmail, password }
    writeAccounts([...accounts, acc])
    const u: UserProfile = { uid: acc.uid, name: clean, isGuest: false, email: cleanEmail }
    setUser(u)
    return u
  }
  const { auth, authMod, db, fs } = await getFirebase()
  const cred = await authMod.createUserWithEmailAndPassword(auth, cleanEmail, password)
  await authMod.updateProfile(cred.user, { displayName: clean }).catch(() => {})
  await fs.setDoc(fs.doc(db, 'users', cred.user.uid), { name: clean, isGuest: false, email: cleanEmail }, { merge: true }).catch(() => {})
  const u: UserProfile = { uid: cred.user.uid, name: clean, isGuest: false, email: cleanEmail }
  setUser(u)
  return u
}

export async function signIn(email: string, password: string): Promise<UserProfile> {
  const cleanEmail = email.trim().toLowerCase()
  if (!firebaseConfig) {
    const accounts = readAccounts()
    const found = accounts.find((a) => a.email === cleanEmail && a.password === password)
    if (!found) throw new Error('invalid-credential')
    const u: UserProfile = { uid: found.uid, name: found.name, isGuest: false, email: found.email }
    setUser(u)
    return u
  }
  const { auth, authMod } = await getFirebase()
  const cred = await authMod.signInWithEmailAndPassword(auth, cleanEmail, password)
  const u: UserProfile = {
    uid: cred.user.uid,
    name: cred.user.displayName || cleanEmail.split('@')[0] || 'Player',
    isGuest: false,
    email: cred.user.email || cleanEmail,
  }
  setUser(u)
  return u
}

export function updateUserName(name: string) {
  if (!currentUser) return
  const clean = name.trim().slice(0, 24)
  if (!clean) return
  if (!currentUser.isGuest) {
    const accounts = readAccounts()
    writeAccounts(accounts.map((a) => (a.uid === currentUser!.uid ? { ...a, name: clean } : a)))
  }
  setUser({ ...currentUser, name: clean })
}

export async function logOut(): Promise<void> {
  if (firebaseConfig) {
    const { auth, authMod } = await getFirebase().catch(() => ({ auth: null, authMod: null }))
    if (auth && authMod) await authMod.signOut(auth).catch(() => {})
  }
  // Clear transient founder/persona session flags so they never leak to another user or guest
  try {
    const rawB = localStorage.getItem('sketch.badges')
    if (rawB) {
      const b = JSON.parse(rawB)
      if (b.title === 'DEV') b.title = null
      b.personaMode = 'off'
      localStorage.setItem('sketch.badges', JSON.stringify(b))
    }
    const rawF = localStorage.getItem('sketch.founder')
    if (rawF) {
      const f = JSON.parse(rawF)
      f.kuzActive = false
      localStorage.setItem('sketch.founder', JSON.stringify(f))
    }
  } catch { /* ignore */ }
  setUser(null)
}

export function useAuth() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return { user: currentUser, continueAsGuest, signUp, signIn, updateUserName, logOut }
}
