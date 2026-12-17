/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Square } from 'chess.js'
import { Board } from '../components/Board'
import { PromotionPicker } from '../components/PromotionPicker'
import { GameOverModal } from '../components/GameOverModal'
import { ChatPanel } from '../components/ChatPanel'
import { useBoardGame, settings } from '../game/useBoardGame'
import { getPaperLoadout } from '../effects/paperBridge'
import { firebaseConfig, getFirebase, type FirebaseCtx } from '../online/firebase'
import { useAuth } from '../store/auth'
import { useFounder } from '../store/founder'
import { addCoins } from '../store/shop'
import { go } from '../router'
import { useLang } from '../i18n'
import { showToast } from '../components/Toast'
import { CopyIcon, CrownIcon, FlagIcon, UserIcon } from '../components/Icons'

const code = () => Math.random().toString(36).slice(2, 8).toUpperCase()
const TIMES = [
  { min: 3, en: '3 min (Blitz)', th: '3 นาที (Blitz)' },
  { min: 5, en: '5 min', th: '5 นาที' },
  { min: 10, en: '10 min (Rapid)', th: '10 นาที (Rapid)' },
  { min: 0, en: 'Unlimited', th: 'ไม่จำกัดเวลา' },
]

export default function Online({ room, onOpenAuth }: { room: string | null; onOpenAuth: () => void }) {
  const { t, lang } = useLang()
  const G = useBoardGame()
  const { g } = G
  const { user, continueAsGuest } = useAuth()
  const founder = useFounder(user)
  const [me, setMe] = useState<'w' | 'b' | 'spectator' | null>(null)
  const [data, setData] = useState<any>(null)
  const [err, setErr] = useState('')
  const [join, setJoin] = useState('')
  const [timeMin, setTimeMin] = useState(5)
  const [copied, setCopied] = useState(false)
  const [promo, setPromo] = useState<[Square, Square] | null>(null)
  const [overModal, setOverModal] = useState<{ title: string; reason: string; coins: number } | null>(null)
  const fb = useRef<FirebaseCtx | null>(null)
  const rewarded = useRef(false)

  useEffect(() => {
    if (!room || !firebaseConfig) return
    let unsub = () => {}
    let active = true
    rewarded.current = false
    setOverModal(null)

    ;(async () => {
      try {
        const activeUser = user ?? (await continueAsGuest())
        const F = await getFirebase()
        if (!active) return
        fb.current = F
        const { doc, onSnapshot, getDoc, updateDoc } = F.fs
        const ref = doc(F.db, 'rooms', room)
        const snap = await getDoc(ref)
        if (!snap.exists()) { setErr(lang === 'th' ? 'ไม่พบห้องนี้' : 'Room not found'); return }
        const d = snap.data()
        let myColor: 'w' | 'b' | 'spectator' = 'spectator'
        if (d.white === activeUser.uid) { myColor = 'w'; setMe('w') }
        else if (d.black === activeUser.uid) { myColor = 'b'; setMe('b') }
        else if (!d.black) {
          myColor = 'b'
          await updateDoc(ref, { black: activeUser.uid, blackName: activeUser.name, blackLoadout: getPaperLoadout(), status: 'playing' })
          setMe('b')
        } else setMe('spectator')

        unsub = onSnapshot(ref, (s: any) => {
          const v = s.data()
          if (!v) return
          setData(v)
          const local = g.history()
          const remote: string[] = v.moves ?? []
          const playWithActor = (san: string) => {
            const mover = g.turn()
            const isLocal = mover === myColor
            const actorPaper = mover === 'w' ? v.whiteLoadout : v.blackLoadout
            G.play(san, { isLocalPlayer: isLocal, paperLoadout: isLocal ? undefined : actorPaper })
          }
          if (remote.length > local.length) {
            for (const m of remote.slice(local.length)) playWithActor(m)
          } else if (remote.length < local.length) {
            G.load(); remote.forEach((m) => playWithActor(m))
          }
          if ((g.isGameOver() || v.resignedBy) && !rewarded.current) {
            rewarded.current = true
            settings.set('lastGame', g.pgn())
            const winner = v.resignedBy ? (v.resignedBy === 'w' ? 'b' : 'w') : g.isCheckmate() ? (g.turn() === 'w' ? 'b' : 'w') : null
            const title = winner == null ? t('draw_title') : winner === me ? t('win_title') : me === 'spectator' ? (winner === 'w' ? t('white_wins') : t('black_wins')) : t('loss_title')
            const reason = v.resignedBy ? t('resign') : g.isCheckmate() ? 'Checkmate' : g.isStalemate() ? t('stalemate') : t('draw_title')
            const coins = me === 'spectator' ? 0 : winner == null ? 20 : winner === me ? 50 : 10
            if (coins > 0) addCoins(coins)
            setTimeout(() => setOverModal({ title, reason, coins }), 1000)
          }
        })
      } catch (e: any) {
        setErr(e.message)
      }
    })()

    return () => { active = false; unsub() }
  }, [room])

  const create = async () => {
    setErr('')
    try {
      const activeUser = user ?? (await continueAsGuest())
      const F = await getFirebase()
      const { doc, setDoc, serverTimestamp } = F.fs
      const id = code()
      await setDoc(doc(F.db, 'rooms', id), {
        white: activeUser.uid, whiteName: activeUser.name, whiteLoadout: getPaperLoadout(),
        black: null, blackName: null, blackLoadout: null, moves: [], timeMin, status: 'waiting', created: serverTimestamp(),
      })
      go('online', 'room=' + id)
    } catch (e: any) { setErr(e.message) }
  }

  const push = async (from: Square, to: Square, promotion?: string) => {
    if (!promotion && G.needsPromo(from, to)) { setPromo([from, to]); return true }
    const mv = G.play({ from, to, promotion }, { isLocalPlayer: true, prismatic: founder.kuzActive })
    if (!mv || !fb.current || !room) return false
    const { doc, updateDoc } = fb.current.fs
    await updateDoc(doc(fb.current.db, 'rooms', room), {
      moves: g.history(), status: g.isGameOver() ? 'over' : 'playing',
    }).catch(() => {})
    return true
  }

  const resign = async () => {
    if (!fb.current || !room || (me !== 'w' && me !== 'b')) return
    const { doc, updateDoc } = fb.current.fs
    await updateDoc(doc(fb.current.db, 'rooms', room), { resignedBy: me, status: 'over' }).catch(() => {})
  }

  if (!firebaseConfig) return (
    <div className="page">
      <div className="online-hero">
        <h2 className="hand" style={{ marginTop: 0 }}>{t('on_title')}</h2>
        <p>{lang === 'th'
          ? 'สร้างห้องแล้วส่งลิงก์ให้เพื่อนเข้าเล่นด้วยบัญชี Guest หรือบัญชีสมาชิกได้ทันที — เหลือเพียงเชื่อมต่อ Firebase ของคุณในโปรเจกต์:'
          : 'Create a private room and invite friends with Guest or Email accounts — just connect your Firebase config to go live:'}
        </p>
      </div>
      <div className="shop-card" style={{ maxWidth: 680 }}>
        <b>{lang === 'th' ? 'ขั้นตอนเชื่อม Firebase (ฟรี, 2 นาที)' : 'Firebase Setup (Free, ~2 min)'}</b>
        <ol style={{ margin: '6px 0' }}>
          <li>{lang === 'th' ? 'สร้างโปรเจกต์ที่ console.firebase.google.com แล้วเพิ่ม Web App' : 'Create a project at console.firebase.google.com and register a Web App'}</li>
          <li>{lang === 'th' ? 'เปิด Authentication ทั้ง Anonymous (Guest) และ Email/Password' : 'Enable Authentication: Anonymous (Guest) and Email/Password'}</li>
          <li>{lang === 'th' ? 'สร้าง Firestore Database และใช้กฎจากไฟล์ firestore.rules' : 'Create a Firestore Database and deploy rules from firestore.rules'}</li>
          <li>{lang === 'th' ? 'สร้างไฟล์ .env.local (ดูตัวอย่างใน .env.example):' : 'Create .env.local (see .env.example):'}
            <pre>{`VITE_FIREBASE_CONFIG='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}'`}</pre>
          </li>
        </ol>
        <div className="row">
          <button className="on" onClick={onOpenAuth}>
            <UserIcon size={15} /> {user ? user.name : t('signin_guest')}
          </button>
          <button onClick={() => go('local')}>{t('card_local_t')} →</button>
        </div>
      </div>

      {founder.verified && (
        <div className="shop-card" style={{ maxWidth: 680, marginTop: 14 }}>
          <b><CrownIcon size={15} /> Admin Top-Server Matchmaking (Founder Override)</b>
          <p>{lang === 'th' ? 'เข้าจับคู่กับผู้เล่นท็อปเซิร์ฟเวอร์ (2200+ GM/IM Lobby) ได้ทันทีแม้ใช้บัญชี Kafile 300 Elo' : 'Queue straight into 2200+ Top-Server Master lobbies even while incognito as 300 Elo.'}</p>
          <div className="row">
            <button className="on" onClick={() => { founder.setAdminTopQueue(true); showToast('Admin Top-Server Matchmaking Active · Queuing 2200+ Lobby!'); go('bot') }}>
              {lang === 'th' ? 'จับคู่เข้าล็อบบี้ท็อปเซิร์ฟเวอร์ 2200+' : 'Queue 2200+ Top-Server Lobby →'}
            </button>
          </div>
        </div>
      )}
    </div>
  )

  if (!room) return (
    <div className="page center">
      <h2 className="hand">{t('on_title')}</h2>
      <p style={{ opacity: .75 }}>
        <b>{user ? user.name : t('signin_guest')}</b>{' '}
        <a style={{ textDecoration: 'underline', cursor: 'pointer' }} onClick={onOpenAuth}>{t('auth_profile')}</a>
      </p>

      <div className="online-lobby">
        <div className="shop-card">
          <b>{t('on_create')}</b>
          <div className="row" style={{ marginTop: 6 }}>
            {TIMES.map((tm) => (
              <button key={tm.min} className={timeMin === tm.min ? 'on' : ''} onClick={() => setTimeMin(tm.min)}>{tm[lang === 'th' ? 'th' : 'en']}</button>
            ))}
          </div>
          <button className="on big" style={{ marginTop: 10 }} onClick={create}>+ {t('on_create')}</button>
        </div>

        <div className="shop-card">
          <b>{t('on_join')}</b>
          <div className="row" style={{ marginTop: 8 }}>
            <input value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} placeholder="A7K2PQ" maxLength={8} />
            <button className="on" onClick={() => join.trim() && go('online', 'room=' + join.trim())}>{t('on_enter')}</button>
          </div>
        </div>
      </div>
      {err && <p className="auth-err">{err}</p>}
    </div>
  )

  const link = location.href
  const topName = me === 'b' ? (data?.whiteName || 'White') : (data?.blackName || (lang === 'th' ? 'รอเพื่อนเข้าห้อง…' : 'Waiting for opponent…'))
  const bottomName = me === 'b' ? (data?.blackName || t('you')) : (data?.whiteName || t('you'))
  const sans = g.history()

  return (
    <main>
      <div className="board-col">
        <div className="player top"><UserIcon size={16} /> {topName}</div>
        <Board
          pieces={G.pieces}
          orientation={me === 'b' ? 'b' : 'w'}
          movableColor={me === 'w' || me === 'b' ? (g.isGameOver() || data?.status === 'waiting' || data?.resignedBy ? null : me) : null}
          sideToMove={g.turn()}
          dests={G.dests}
          onMove={(f, t) => { push(f, t); return true }}
          lastMove={G.last ? [G.last.from, G.last.to] : null}
          checkSq={G.checkSq}
          fx={G.fx}
          fxKey={G.fxKey}
          moveFxEvent={G.moveFxEvent}
          capFxEvent={G.capFxEvent}
          paperMoveEvent={G.paperMoveEvent}
          prismatic={founder.kuzActive}
        />
        <div className="player"><UserIcon size={16} /> {bottomName}</div>
      </div>
      <aside className="panel">
        <div className="status">Room {room}</div>
        {data?.status === 'waiting' && (
          <>
            <input readOnly value={link} onFocus={(e) => e.target.select()} />
            <button className="on" onClick={() => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800) }}>
              <CopyIcon size={15} /> {copied ? t('on_copied') : t('on_copy')}
            </button>
          </>
        )}
        <div className="pz-state">
          {data?.resignedBy ? t('resign')
            : g.isCheckmate() ? (g.turn() === 'w' ? t('checkmate_b') : t('checkmate_w'))
            : g.isDraw() ? t('draw_title')
            : g.turn() === 'w' ? t('white_to_move') : t('black_to_move')}
        </div>
        <div className="row">
          {(me === 'w' || me === 'b') && !g.isGameOver() && !data?.resignedBy && (
            <button onClick={resign}><FlagIcon size={14} /> {t('resign')}</button>
          )}
          <button onClick={() => go('online')}>← {t('on_back')}</button>
        </div>
        <ol className="moves">
          {sans.reduce<ReactNode[]>((acc, m, i) => {
            if (i % 2 === 0) acc.push(<li key={i}><span>{m}</span><span>{sans[i + 1]}</span></li>)
            return acc
          }, [])}
        </ol>
        <ChatPanel channelId={`room-${room}`} title={lang === 'th' ? 'แชตในห้อง' : 'Match Chat'} compact />
        {err && <p className="auth-err">{err}</p>}
      </aside>
      {promo && <PromotionPicker color={g.turn()} onCancel={() => setPromo(null)} onPick={(p) => { const [f, t] = promo; setPromo(null); push(f, t, p) }} />}
      {overModal && (
        <GameOverModal
          title={overModal.title}
          reason={overModal.reason}
          coinsEarned={overModal.coins}
          rating={settings.get('rating', 1200)}
          ratingDelta={overModal.coins >= 50 ? 14 : overModal.coins >= 20 ? 2 : -10}
          classes={[]}
          onAnalyze={() => { setOverModal(null); go('analysis') }}
          onRematch={() => { setOverModal(null); go('online') }}
          onNewGame={() => { setOverModal(null); go('online') }}
          onClose={() => setOverModal(null)}
        />
      )}
    </main>
  )
}
