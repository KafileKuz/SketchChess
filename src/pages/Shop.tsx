import { useRef, useState } from 'react'
import { Board } from '../components/Board'
import { useBoardGame } from '../game/useBoardGame'
import { getPaperFX, usePaperShop, type PaperFxInstance, type PaperFxMeta, type PaperSlot } from '../effects/paperBridge'
import {
  SHOP_ITEMS,
  useShop,
  type CaptureFxId,
  type FinisherId,
  type MoveFxId,
  type ShopItem,
} from '../store/shop'
import { showToast } from '../components/Toast'
import { playBuy, playByName, playEquip, playError } from '../game/sound'
import { useLang } from '../i18n'
import { CheckIcon, CoinIcon, ItemIcon, PlayIcon, SparkIcon } from '../components/Icons'

const MATE_FEN = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
const CAP_FEN = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1'
const MOVE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

type Tab = 'paper_capture' | 'paper_trail' | 'paper_land' | 'paper_mate' | 'finisher' | 'capture' | 'move' | 'meme'

const ITEM_RARITY = (price: number): 'common' | 'rare' | 'epic' | 'legendary' =>
  price === 0 ? 'common' : price < 70 ? 'rare' : price < 120 ? 'epic' : 'legendary'

export default function Shop() {
  const { coins, owned, finisher, captureFx, moveFx, buyItem, equipFinisher, equipCaptureFx, equipMoveFx } = useShop()
  const paper = usePaperShop()
  const { lang, t } = useLang()
  const isTh = lang === 'th'
  const lk = isTh ? 'th' : 'en'
  const G = useBoardGame(CAP_FEN)
  const paperRef = useRef<PaperFxInstance | null>(null)

  const [tab, setTab] = useState<Tab>('paper_capture')
  const [pFin, setPFin] = useState<FinisherId>(finisher)
  const [pCap, setPCap] = useState<CaptureFxId>(captureFx)
  const [pMove, setPMove] = useState<MoveFxId>(moveFx)
  const [previewLabel, setPreviewLabel] = useState<string>('Paper Tear')

  const isPaperTab = tab.startsWith('paper_')
  const paperSlot = (isPaperTab ? tab.replace('paper_', '') : 'capture') as PaperSlot

  const previewPaperFx = (item: PaperFxMeta) => {
    setPreviewLabel(item.label)
    if (item.cat === 'mate') {
      G.load(MATE_FEN)
      setTimeout(() => {
        paperRef.current?.play(item.id, { to: 'a8', king: 'g8', winner: 'w' })
        playByName(getPaperFX()?.get(item.id)?.sfx || 'checkmate')
      }, 120)
    } else if (item.cat === 'capture') {
      G.load(CAP_FEN)
      setTimeout(() => {
        paperRef.current?.play(item.id, { from: 'd2', to: 'd5', captured: 'q', capturedColor: 'b' })
        playByName(getPaperFX()?.get(item.id)?.sfx || 'capture')
      }, 120)
    } else {
      G.load(MOVE_FEN)
      setTimeout(() => {
        paperRef.current?.play(item.id, { from: 'g1', to: 'f3' })
        playByName('move')
      }, 120)
    }
  }

  const previewSvgFx = (item: ShopItem) => {
    setPreviewLabel(item.name[lk])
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

  const handleBuySvg = (id: string, name: string, price: number) => {
    if (buyItem(id)) {
      playBuy()
      showToast(isTh ? `ซื้อ "${name}" สำเร็จ!` : `Purchased "${name}"!`)
    } else {
      playError()
      showToast(isTh ? `เหรียญหมึกไม่พอ (ต้องการ ${price})` : `Not enough Ink Coins (need ${price})`)
    }
  }

  const handleBuyPaper = (item: PaperFxMeta) => {
    if (paper.buy(item.id, item.price)) {
      playBuy()
      showToast(isTh ? `ปลดล็อก & สวมใส่ "${item.label}" แล้ว!` : `Unlocked & equipped "${item.label}"!`)
    } else {
      playError()
      showToast(isTh ? `เหรียญหมึกไม่พอ (ต้องการ ${item.price})` : `Not enough Ink Coins (need ${item.price})`)
    }
  }

  const handleEquipPaper = (slot: PaperSlot, id: string, label: string) => {
    paper.equip(slot, id)
    playEquip()
    showToast(isTh ? `ติดตั้ง "${label}" แล้ว` : `Equipped "${label}"`)
  }

  const isItemEquipped = (item: ShopItem) =>
    (item.finisher && finisher === item.finisher) ||
    (item.captureFx && captureFx === item.captureFx) ||
    (item.moveFx && moveFx === item.moveFx)

  const equipItem = (item: ShopItem) => {
    if (item.finisher) equipFinisher(item.finisher)
    else if (item.captureFx) equipCaptureFx(item.captureFx)
    else if (item.moveFx) equipMoveFx(item.moveFx)
    playEquip()
    showToast(isTh ? `สวมใส่ "${item.name[lk]}" แล้ว` : `Equipped "${item.name[lk]}"`)
  }

  const paperItems = isPaperTab ? paper.list(paperSlot) : []
  const svgItems = isPaperTab ? [] : SHOP_ITEMS.filter((x) => x.category === tab)

  const tabs: [Tab, string][] = [
    ['paper_capture', isTh ? `Canvas กินหมาก (${paper.list('capture').length})` : `Canvas Capture (${paper.list('capture').length})`],
    ['paper_trail', isTh ? `Canvas เส้นลาก (${paper.list('trail').length})` : `Canvas Trails (${paper.list('trail').length})`],
    ['paper_land', isTh ? `Canvas ลงช่อง (${paper.list('land').length})` : `Canvas Landing (${paper.list('land').length})`],
    ['paper_mate', isTh ? `Canvas เช็คเมท (${paper.list('mate').length})` : `Canvas Mate (${paper.list('mate').length})`],
    ['finisher', isTh ? 'คัตซีนเช็คเมท (10)' : 'Cutscenes (10)'],
    ['capture', isTh ? 'SVG กินหมาก (10)' : 'SVG Capture (10)'],
    ['move', isTh ? 'SVG ขอบหมาก (16)' : 'SVG Outline (16)'],
    ['meme', isTh ? 'มีม' : 'Memes'],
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

      {isPaperTab && (
        <div className="preview-bar" style={{ marginBottom: 14 }}>
          <div>
            <b><SparkIcon size={15} /> PaperFX {paperSlot.toUpperCase()}</b> — {isTh ? 'โหมดพิเศษสำหรับสล็อตนี้:' : 'Loadout Mode:'}{' '}
            <span className="tag rare">{paper.loadout[paperSlot]}</span>
          </div>
          <div className="row" style={{ flex: 'none' }}>
            <button
              className={paper.loadout[paperSlot] === 'random' ? 'on' : ''}
              onClick={() => handleEquipPaper(paperSlot, 'random', isTh ? 'สุ่มจากที่มี (Random)' : 'Random Owned')}
            >
              {isTh ? 'สุ่มจากที่มี (Random)' : 'Random Owned'}
            </button>
            <button
              className={paper.loadout[paperSlot] === 'none' ? 'on' : ''}
              onClick={() => handleEquipPaper(paperSlot, 'none', isTh ? 'ปิด (None)' : 'None')}
            >
              {isTh ? 'ปิด (None)' : 'None'}
            </button>
          </div>
        </div>
      )}

      <div className="shop-layout">
        <div className="shop-grid">
          {isPaperTab
            ? paperItems.map((item) => {
                const isOwned = paper.owned.includes(item.id)
                const equipped = paper.loadout[paperSlot] === item.id
                return (
                  <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                    {equipped && <span className="card-stamp">EQUIPPED</span>}
                    <div className="shop-top" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <b>{item.label}</b>
                        <div className="shop-cat">{item.id} · {(item.dur / 1000).toFixed(1)}s</div>
                      </div>
                      <span className={`tag ${item.rarity}`}>{item.rarity}</span>
                    </div>
                    <p>
                      {item.price === 0
                        ? (isTh ? 'เอฟเฟกต์วาดมือพื้นฐาน ใช้งานได้ทันที' : 'Starter hand-drawn PaperFX animation.')
                        : (isTh ? `เอฟเฟกต์ Canvas ระดับ ${item.rarity.toUpperCase()} วาดทับกระดานแบบเรียลไทม์` : `Real-time ${item.rarity} hand-inked canvas animation.`)}
                    </p>
                    <div className="row">
                      <button onClick={() => previewPaperFx(item)}>
                        <PlayIcon size={13} /> {t('shop_btn_preview')}
                      </button>
                      {!isOwned ? (
                        <button className="on" onClick={() => handleBuyPaper(item)}>
                          {t('shop_btn_buy')} <CoinIcon size={14} /> {item.price}
                        </button>
                      ) : (
                        <button className={equipped ? 'on' : ''} disabled={equipped} onClick={() => handleEquipPaper(paperSlot, item.id, item.label)}>
                          {equipped ? <><CheckIcon size={14} /> {t('shop_btn_equipped')}</> : t('shop_btn_equip')}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })
            : svgItems.map((item) => {
                const isOwned = owned.includes(item.id)
                const equipped = !!isItemEquipped(item)
                const itemName = item.name[lk]
                const rarity = ITEM_RARITY(item.price)
                return (
                  <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                    {equipped && <span className="card-stamp">EQUIPPED</span>}
                    <div className="shop-top">
                      <span className="shop-icon"><ItemIcon id={item.id} size={28} /></span>
                      <div style={{ flex: 1 }}>
                        <b>{itemName}</b>
                        <div className="shop-cat">{item.category}</div>
                      </div>
                      <span className={`tag ${rarity}`}>{rarity}</span>
                    </div>
                    <p>{item.desc[lk]}</p>
                    <div className="row">
                      {item.category !== 'meme' && (
                        <button onClick={() => previewSvgFx(item)}>
                          <PlayIcon size={13} /> {t('shop_btn_preview')}
                        </button>
                      )}
                      {!isOwned ? (
                        <button className="on" onClick={() => handleBuySvg(item.id, itemName, item.price)}>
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
          <div className="tape" />
          <div className="status" style={{ fontSize: '1.4rem', marginBottom: 6 }}>
            {t('shop_preview')}: {previewLabel}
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
            paperMoveEvent={G.paperMoveEvent}
            paperFxRef={paperRef}
            finisher={pFin}
            captureFx={pCap}
            moveFx={pMove}
            interactive={false}
          />
          <p className="hint" style={{ marginTop: 8 }}>
            {isTh ? 'กด "ดูตัวอย่าง" ที่การ์ดใดก็ได้เพื่อทดสอบเอฟเฟกต์ + เสียงจริงบนกระดาน' : 'Click Preview on any card to watch its live canvas/SVG effect + PaperSFX audio.'}
          </p>
        </div>
      </div>
    </div>
  )
}
