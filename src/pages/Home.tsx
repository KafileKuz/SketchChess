import { useEffect } from 'react'
import { Board } from '../components/Board'
import { useBoardGame } from '../game/useBoardGame'
import { go, type Route } from '../router'
import { Piece } from '../chess/pieces'
import { useLang, type Key } from '../i18n'
import { useAuth } from '../store/auth'
import { GhostIcon, UserIcon } from '../components/Icons'

const DEMO = 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#'.split(' ')

const CARDS: { r: Route; icon: string; t: Key; d: Key }[] = [
  { r: 'bot', icon: 'wn', t: 'card_bot_t', d: 'card_bot_d' },
  { r: 'puzzle', icon: 'wq', t: 'card_puzzle_t', d: 'card_puzzle_d' },
  { r: 'online', icon: 'wk', t: 'card_online_t', d: 'card_online_d' },
  { r: 'local', icon: 'wr', t: 'card_local_t', d: 'card_local_d' },
  { r: 'learn', icon: 'wp', t: 'card_learn_t', d: 'card_learn_d' },
  { r: 'shop', icon: 'bp', t: 'card_shop_t', d: 'card_shop_d' },
]

export default function Home() {
  const G = useBoardGame()
  const { t } = useLang()
  const { user, continueAsGuest } = useAuth()

  useEffect(() => {
    let i = 0
    const tm = setInterval(() => {
      if (i >= DEMO.length) { if (i > DEMO.length + 2) { G.load(); i = 0 } else i++; return }
      if (!G.play(DEMO[i])) { G.load(); i = 0; return }
      i++
    }, 1300)
    return () => clearInterval(tm)
  }, [])

  return (
    <div className="home">
      {!user && (
        <div className="preview-bar">
          <div>
            <b>SketchChess Preview</b> — {t('auth_guest_tip')}
          </div>
          <div className="row" style={{ flex: 'none' }}>
            <button className="on" onClick={() => go('login')}><UserIcon size={14} /> {t('auth_login')}</button>
            <button onClick={() => go('signup')}>{t('auth_signup')}</button>
            <button onClick={() => continueAsGuest()}><GhostIcon size={14} /> {t('auth_guest')}</button>
          </div>
        </div>
      )}

      <section className="hero">
        <div className="hero-text">
          <h1 className="hand">{t('hero_title_1')}<br /><span>{t('hero_title_2')}</span></h1>
          <p>{t('hero_desc')}</p>
          <div className="row">
            <button className="on big" onClick={() => go('bot')}>{t('hero_play')} →</button>
            <button className="big" onClick={() => go('puzzle')}>{t('hero_puzzles')}</button>
          </div>
        </div>
        <div className="hero-board">
          <Board pieces={G.pieces} orientation="w" movableColor={null} sideToMove={G.g.turn()} dests={() => []} onMove={() => false}
            lastMove={G.last ? [G.last.from, G.last.to] : null} checkSq={G.checkSq} fx={G.fx} fxKey={G.fxKey}
            moveFxEvent={G.moveFxEvent} capFxEvent={G.capFxEvent} paperMoveEvent={G.paperMoveEvent} interactive={false} />
        </div>
      </section>
      <section className="cards">
        {CARDS.map((c) => (
          <button key={c.r} className="card" onClick={() => go(c.r)}>
            <div className="card-icon"><Piece code={c.icon as never} /></div>
            <b>{t(c.t)}</b><span>{t(c.d)}</span>
          </button>
        ))}
      </section>
    </div>
  )
}
