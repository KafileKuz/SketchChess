import { useState } from 'react'
import { Board } from '../components/Board'
import { useBoardGame } from '../game/useBoardGame'
import {
  SHOP_ITEMS,
  useShop,
  type CaptureFxId,
  type FinisherId,
  type MoveFxId,
  type ShopItem,
} from '../store/shop'
import { useLang } from '../i18n'
import { CheckIcon, CoinIcon, ItemIcon, PlayIcon } from '../components/Icons'

const MATE_FEN = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
const CAP_FEN = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1'
const MOVE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

type Tab = 'all' | 'finisher' | 'capture' | 'move' | 'meme'

export default function Shop() {
  const { coins, owned, finisher, captureFx, moveFx, buyItem, equipFinisher, equipCaptureFx, equipMoveFx } = useShop()
  const { lang, t } = useLang()
  const lk = lang === 'th' ? 'th' : 'en'
  const G = useBoardGame(MATE_FEN)
  const [tab, setTab] = useState<Tab>('all')
  const [pFin, setPFin] = useState<FinisherId>(finisher)
  const [pCap, setPCap] = useState<CaptureFxId>(captureFx)
  const [pMove, setPMove] = useState<MoveFxId>(moveFx)
  const [lastPreview, setLastPreview] = useState<ShopItem>(SHOP_ITEMS[0])
  const [msg, setMsg] = useState('')

  const preview = (item: ShopItem) => {
    setLastPreview(item)
    if (item.finisher) {
      setPFin(item.finisher)
      G.load(MATE_FEN)
      setTimeout(() => G.play('Ra8#'), 180)
    } else if (item.captureFx) {
      setPCap(item.captureFx)
      G.load(CAP_FEN)
      setTimeout(() => G.play('Rxd5'), 180)
    } else if (item.moveFx) {
      setPMove(item.moveFx)
      G.load(MOVE_FEN)
      setTimeout(() => G.play('Nf3'), 180)
    }
  }

  const handleBuy = (id: string, name: string, price: number) => {
    if (buyItem(id)) setMsg(lang === 'th' ? `ซื้อ "${name}" สำเร็จ!` : `Purchased "${name}"!`)
    else setMsg(lang === 'th' ? `เหรียญหมึกไม่พอ (ต้องการ ${price})` : `Not enough Ink Coins (need ${price})`)
  }

  const isItemEquipped = (item: ShopItem) =>
    (item.finisher && finisher === item.finisher) ||
    (item.captureFx && captureFx === item.captureFx) ||
    (item.moveFx && moveFx === item.moveFx)

  const equipItem = (item: ShopItem) => {
    if (item.finisher) equipFinisher(item.finisher)
    else if (item.captureFx) equipCaptureFx(item.captureFx)
    else if (item.moveFx) equipMoveFx(item.moveFx)
  }

  const catLabel = (cat: ShopItem['category']) => {
    if (cat === 'finisher') return t('shop_cat_finisher')
    if (cat === 'capture') return lang === 'th' ? 'เอฟเฟกต์กินหมาก' : 'Capture Effect'
    if (cat === 'move') return lang === 'th' ? 'เอฟเฟกต์เดินหมาก' : 'Move Outline'
    return t('shop_cat_meme')
  }

  const items = tab === 'all' ? SHOP_ITEMS : SHOP_ITEMS.filter((x) => x.category === tab)

  const tabs: [Tab, string][] = [
    ['all', lang === 'th' ? `ทั้งหมด (${SHOP_ITEMS.length})` : `All (${SHOP_ITEMS.length})`],
    ['finisher', lang === 'th' ? 'เช็คเมท (10)' : 'Checkmate (10)'],
    ['capture', lang === 'th' ? 'กินหมาก (10)' : 'Capture (10)'],
    ['move', lang === 'th' ? 'เส้นขอบเดินหมาก (16)' : 'Move Outlines (16)'],
    ['meme', lang === 'th' ? 'มีม' : 'Memes'],
  ]

  return (
    <div className="page">
      <div className="shop-head">
        <div>
          <h2 className="hand" style={{ marginTop: 0 }}>{t('shop_title')}</h2>
          <p className="hint" style={{ fontSize: '.95rem', opacity: .8 }}>{t('shop_how')}</p>
        </div>
        <div className="coin-box"><CoinIcon size={24} /> {coins} <span>{t('ink_coins')}</span></div>
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        {tabs.map(([k, lbl]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{lbl}</button>
        ))}
      </div>

      {msg && <div className="coachline" style={{ borderColor: '#5f9a3a', marginBottom: 14 }}>{msg}</div>}

      <div className="shop-layout">
        <div className="shop-grid">
          {items.map((item) => {
            const isOwned = owned.includes(item.id)
            const equipped = !!isItemEquipped(item)
            const itemName = item.name[lk]
            return (
              <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                <div className="shop-top">
                  <span className="shop-icon"><ItemIcon id={item.id} size={28} /></span>
                  <div>
                    <b>{itemName}</b>
                    <div className="shop-cat">{catLabel(item.category)}</div>
                  </div>
                </div>
                <p>{item.desc[lk]}</p>
                <div className="row">
                  {item.category !== 'meme' && (
                    <button onClick={() => preview(item)}>
                      <PlayIcon size={13} /> {t('shop_btn_preview')}
                    </button>
                  )}
                  {!isOwned ? (
                    <button className="on" onClick={() => handleBuy(item.id, itemName, item.price)}>
                      {t('shop_btn_buy')} <CoinIcon size={14} /> {item.price}
                    </button>
                  ) : item.category !== 'meme' ? (
                    <button className={equipped ? 'on' : ''} disabled={equipped} onClick={() => equipItem(item)}>
                      {equipped ? <><CheckIcon size={14} /> {t('shop_btn_equipped')}</> : t('shop_btn_equip')}
                    </button>
                  ) : (
                    <button disabled><CheckIcon size={14} /> {t('shop_btn_unlocked')}</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <div className="shop-preview">
          <div className="status" style={{ fontSize: '1.4rem', marginBottom: 6 }}>
            {t('shop_preview')}: {lastPreview.name[lk]}
          </div>
          <Board
            pieces={G.pieces}
            orientation="w"
            movableColor={null}
            sideToMove={G.g.turn()}
            dests={() => []}
            onMove={() => false}
            lastMove={G.last ? [G.last.from, G.last.to] : null}
            checkSq={G.checkSq}
            fx={G.fx}
            fxKey={G.fxKey}
            moveFxEvent={G.moveFxEvent}
            capFxEvent={G.capFxEvent}
            finisher={pFin}
            captureFx={pCap}
            moveFx={pMove}
            interactive={false}
          />
          <button style={{ marginTop: 8, width: '100%' }} onClick={() => preview(lastPreview)}>
            <PlayIcon size={14} /> {t('shop_replay')}
          </button>
        </div>
      </div>
    </div>
  )
}
