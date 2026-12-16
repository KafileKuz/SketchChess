/* eslint-disable @typescript-eslint/no-explicit-any */
// Firebase loaded from Google's CDN at runtime (no npm install needed).
// Configure by creating `.env.local` with VITE_FIREBASE_CONFIG='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'
const V = '11.0.2'
const cdn = (m: string) => import(/* @vite-ignore */ `https://www.gstatic.com/firebasejs/${V}/firebase-${m}.js`)

export const firebaseConfig = (() => {
  try { return JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG || 'null') } catch { return null }
})()

export interface FirebaseCtx { app: any; auth: any; authMod: any; db: any; fs: any }

let cache: Promise<FirebaseCtx> | null = null
export function getFirebase(): Promise<FirebaseCtx> {
  if (!firebaseConfig) return Promise.reject(new Error('ยังไม่ได้ตั้งค่า Firebase (.env.local)'))
  return (cache ??= (async () => {
    const [{ initializeApp }, authMod, fs] = await Promise.all([cdn('app'), cdn('auth'), cdn('firestore')])
    const app = initializeApp(firebaseConfig)
    const auth = authMod.getAuth(app)
    const db = fs.getFirestore(app)
    return { app, auth, authMod, db, fs }
  })())
}
