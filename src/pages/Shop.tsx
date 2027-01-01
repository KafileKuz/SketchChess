import { useRef, useState } from 'react'
import { Board } from '../components/Board'
import { getPieceSprite } from '../chess/pieceSprites'
import type { PieceCode } from '../chess/pieces'
import { useBoardGame } from '../game/useBoardGame'
import { getPaperFX, setVfxSource, usePaperShop, type PaperFxInstance, type PaperFxMeta, type PaperSlot } from '../effects/paperBridge'
import type { StudioVfxInstance } from '../effects/studioVfx'
import {
  SHOP_ITEMS,
  palettes,
  applyPalette,
  useShop,
  type CaptureFxId,
  type FinisherId,
  type MoveFxId,
  type ShopItem,
} from '../store/shop'
import { THEMES, useTheme } from '../store/theme'
import { showToast } from '../components/Toast'
import { playBuy, playByName, playEquip, playError, playFinisherSfx } from '../game/sound'
import { useLang } from '../i18n'
import { CheckIcon, CoinIcon, ItemIcon, PlayIcon, SparkIcon } from '../components/Icons'

const MATE_FEN = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1'
const CAP_FEN = '4k3/8/8/3q4/8/8/3R4/4K3 w - - 0 1'
const MOVE_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

interface FinisherScenario {
  fen: string
  from: string
  to: string
  piece: string
  king: string
  winner: 'w' | 'b'
  kingCode: PieceCode
  pieceCode: PieceCode
  enPassant?: boolean
  passed?: string
  passedCode?: PieceCode
  discovered?: boolean
  attacker?: string
  attackerType?: string
  kind?: string
}

const FINISHER_SCENARIOS: Record<string, FinisherScenario> = {
  finQueen: { fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', from: 'd1', to: 'h5', piece: 'q', king: 'e8', winner: 'w', kingCode: 'bk', pieceCode: 'wq', kind: 'q' },
  finBishop: { fen: '4k3/8/8/8/8/1B6/8/4K3 w - - 0 1', from: 'b3', to: 'a4', piece: 'b', king: 'e8', winner: 'w', kingCode: 'bk', pieceCode: 'wb', kind: 'b' },
  finRook: { fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', from: 'a1', to: 'e1', piece: 'r', king: 'e8', winner: 'w', kingCode: 'bk', pieceCode: 'wr', kind: 'r' },
  finKnight: { fen: '6k1/8/8/3N4/8/8/8/4K3 w - - 0 1', from: 'd5', to: 'f6', piece: 'n', king: 'g8', winner: 'w', kingCode: 'bk', pieceCode: 'wn', kind: 'n' },
  finPawn: { fen: '5k2/8/8/3P4/8/8/8/4K3 w - - 0 1', from: 'd5', to: 'e6', piece: 'p', king: 'f8', winner: 'w', kingCode: 'bk', pieceCode: 'wp', kind: 'p' },
  finEnPassant: { fen: '8/4k3/8/3pP3/8/8/8/4K3 w - d6 0 1', from: 'e5', to: 'd6', piece: 'p', king: 'e7', winner: 'w', kingCode: 'bk', pieceCode: 'wp', enPassant: true, passed: 'd5', passedCode: 'bp', kind: 'ep' },
  finDiscovered: { fen: '4k3/8/8/8/4N3/8/8/4R1K1 w - - 0 1', from: 'e4', to: 'g5', piece: 'n', king: 'e8', winner: 'w', kingCode: 'bk', pieceCode: 'wn', discovered: true, attacker: 'e1', attackerType: 'r', kind: 'disc' },
  finPro: { fen: MATE_FEN, from: 'a1', to: 'a8', piece: 'r', king: 'g8', winner: 'w', kingCode: 'bk', pieceCode: 'wr', kind: 'r' },
}

type Tab = 'boards' | 'paper_finisher' | 'paper_capture' | 'paper_trail' | 'paper_land' | 'paper_mate' | 'finisher' | 'capture' | 'move' | 'meme'

const ITEM_RARITY = (price: number): 'common' | 'rare' | 'epic' | 'legendary' =>
  price === 0 ? 'common' : price < 70 ? 'rare' : price < 120 ? 'epic' : 'legendary'

interface ActiveScrub {
  id: string
  label: string
  dur: number
  fen: string
  opts: Record<string, unknown>
}

export default function Shop() {
  const { coins, owned, finisher, captureFx, moveFx, buyItem, equipFinisher, equipCaptureFx, equipMoveFx } = useShop()
  const paper = usePaperShop()
  const { lang, t } = useLang()
  const isTh = lang === 'th'
  const lk = isTh ? 'th' : 'en'
  const G = useBoardGame(CAP_FEN)
  const paperRef = useRef<PaperFxInstance | null>(null)
  const studioRef = useRef<StudioVfxInstance | null>(null)

  const [tab, setTab] = useState<Tab>('boards')
  const { theme, setTheme } = useTheme()
  const [activePalette, setActivePalette] = useState(() => document.documentElement.dataset.palette || 'classic')
  const [pFin, setPFin] = useState<FinisherId>(finisher)
  const [pCap, setPCap] = useState<CaptureFxId>(captureFx)
  const [pMove, setPMove] = useState<MoveFxId>(moveFx)
  const [previewLabel, setPreviewLabel] = useState<string>(isTh ? 'ตราประทับราชินี' : 'Imperial Calligraphy Seal')
  const [previewPrismatic, setPreviewPrismatic] = useState(false)
  const [scrubT, setScrubT] = useState(0.45)
  const [activeScrub, setActiveScrub] = useState<ActiveScrub>(() => {
    const sc = FINISHER_SCENARIOS.finQueen
    return {
      id: 'finQueen',
      label: isTh ? 'ตราประทับราชินี' : 'Imperial Calligraphy Seal',
      dur: 1750,
      fen: sc.fen,
      opts: {
        from: sc.from, to: sc.to, king: sc.king, winner: sc.winner, kind: sc.kind,
        kingSprite: getPieceSprite(sc.kingCode), pieceSprite: getPieceSprite(sc.pieceCode),
      },
    }
  })

  const isBoardsTab = tab === 'boards'
  const isPaperTab = tab.startsWith('paper_')
  const paperSlot = (isPaperTab ? tab.replace('paper_', '') : 'finisher') as PaperSlot

  const buildPaperOpts = (item: PaperFxMeta): { fen: string; opts: Record<string, unknown>; sfx: string } => {
    if (item.cat === 'finisher') {
      const sc = FINISHER_SCENARIOS[item.id] ?? FINISHER_SCENARIOS.finQueen
      return {
        fen: sc.fen,
        opts: {
          from: sc.from,
          to: sc.to,
          king: sc.king,
          winner: sc.winner,
          kind: sc.kind,
          passed: sc.passed,
          attacker: sc.attacker,
          attackerType: sc.attackerType,
          kingSprite: getPieceSprite(sc.kingCode),
          pieceSprite: getPieceSprite(sc.pieceCode),
          passedSprite: sc.passedCode ? getPieceSprite(sc.passedCode) : undefined,
        },
        sfx: getPaperFX()?.get(item.id)?.sfx || 'fRadiance',
      }
    }
    if (item.cat === 'mate') {
      return {
        fen: MATE_FEN,
        opts: { to: 'a8', king: 'g8', winner: 'w', sprite: getPieceSprite('bk'), kingSprite: getPieceSprite('bk') },
        sfx: getPaperFX()?.get(item.id)?.sfx || 'checkmate',
      }
    }
    if (item.cat === 'capture') {
      return {
        fen: CAP_FEN,
        opts: { from: 'd2', to: 'd5', captured: 'q', capturedColor: 'b', sprite: getPieceSprite('bq') },
        sfx: getPaperFX()?.get(item.id)?.sfx || 'capture',
      }
    }
    return {
      fen: MOVE_FEN,
      opts: { from: 'g1', to: 'f3' },
      sfx: 'move',
    }
  }

  const previewPaperFx = (item: PaperFxMeta) => {
    setPreviewPrismatic(false)
    const fInfo = getPaperFX()?.finishers?.[item.id]
    const label = fInfo ? (isTh ? fInfo.th : (fInfo.en || item.label)) : item.label
    setPreviewLabel(label)
    studioRef.current?.clear()
    paperRef.current?.clear()
    const built = buildPaperOpts(item)
    setActiveScrub({ id: item.id, label, dur: item.dur, fen: built.fen, opts: built.opts })
    G.load(built.fen)
    setTimeout(() => {
      paperRef.current?.play(item.id, built.opts)
      if (item.cat === 'finisher') playFinisherSfx()
      else playByName(built.sfx)
    }, 100)
  }

  const handleScrub = (val: number) => {
    setScrubT(val)
    studioRef.current?.clear()
    if (G.fen !== activeScrub.fen) G.load(activeScrub.fen)
    paperRef.current?.still(activeScrub.id, { seed: 11, ...activeScrub.opts }, val)
  }

  const handleReplayScrub = () => {
    studioRef.current?.clear()
    paperRef.current?.clear()
    G.load(activeScrub.fen)
    setTimeout(() => {
      paperRef.current?.play(activeScrub.id, { seed: 11, ...activeScrub.opts })
      playFinisherSfx()
    }, 90)
  }

  const previewSvgFx = (item: ShopItem) => {
    setPreviewPrismatic(false)
    setPreviewLabel(item.name[lk])
    studioRef.current?.clear()
    paperRef.current?.clear()
    if (item.finisher) {
      const fin = item.finisher
      setPFin(fin)
      G.load(MATE_FEN)
      setTimeout(() => {
        studioRef.current?.playFinisherFx({ finisher: fin, src: 'a1', targetKing: 'g8', winner: 'w', kingCode: 'bk' })
        playByName('checkmate')
      }, 110)
    } else if (item.captureFx) {
      const cap = item.captureFx
      setPCap(cap)
      G.load(CAP_FEN)
      setTimeout(() => {
        studioRef.current?.playCaptureFx({ sq: 'd5', captureFx: cap, capturedCode: 'bq' })
        playByName('capture')
      }, 110)
    } else if (item.moveFx) {
      const mv = item.moveFx
      setPMove(mv)
      G.load(MOVE_FEN)
      setTimeout(() => {
        studioRef.current?.playMoveFx({ from: 'g1', to: 'f3', moveFx: mv })
        playByName('move')
      }, 110)
    }
  }

  const previewPrismaticShowcase = () => {
    setPreviewPrismatic(true)
    setPreviewLabel(isTh ? 'Prismatic Kuz (ลับเฉพาะ)' : 'Prismatic Showcase (Kuz Secret)')
    studioRef.current?.clear()
    paperRef.current?.clear()
    G.load(MATE_FEN)
    setTimeout(() => {
      studioRef.current?.playFinisherFx({ finisher: 'paper_rip', src: 'a1', targetKing: 'g8', winner: 'w', kingCode: 'bk', prismatic: true })
      playByName('checkmate')
    }, 110)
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
    if (item.finisher) {
      equipFinisher(item.finisher)
      setVfxSource('mate', 'studio')
    } else if (item.captureFx) {
      equipCaptureFx(item.captureFx)
      setVfxSource('capture', 'studio')
    } else if (item.moveFx) {
      equipMoveFx(item.moveFx)
      setVfxSource('move', 'studio')
    }
    playEquip()
    showToast(isTh ? `สวมใส่ Studio "${item.name[lk]}" แล้ว` : `Equipped Studio "${item.name[lk]}"`)
  }

  const paperItems = isPaperTab ? paper.list(paperSlot) : []
  const svgItems = isPaperTab ? [] : SHOP_ITEMS.filter((x) => x.category === tab)
  const finInfoMap = getPaperFX()?.finishers ?? {}

  const studioTabs: [Tab, string][] = [
    ['boards', isTh ? 'สีกระดาน & ธีม' : 'Board Palettes'],
    ['finisher', isTh ? 'Studio เช็คเมท (10)' : 'Studio Finishers (10)'],
    ['capture', isTh ? 'Studio กินหมาก (10)' : 'Studio Captures (10)'],
    ['move', isTh ? 'Studio เส้นลาก (16)' : 'Studio Trails (16)'],
    ['meme', isTh ? 'มีม' : 'Memes'],
  ]
  const paperTabs: [Tab, string][] = [
    ['paper_finisher', isTh ? `PaperFX ท่าปิดเกม (${paper.list('finisher').length})` : `PaperFX Finishers (${paper.list('finisher').length})`],
    ['paper_capture', isTh ? `PaperFX กินหมาก (${paper.list('capture').length})` : `PaperFX Capture (${paper.list('capture').length})`],
    ['paper_trail', isTh ? `PaperFX เส้นลาก (${paper.list('trail').length})` : `PaperFX Trails (${paper.list('trail').length})`],
    ['paper_land', isTh ? `PaperFX ลงช่อง (${paper.list('land').length})` : `PaperFX Landing (${paper.list('land').length})`],
    ['paper_mate', isTh ? `PaperFX เช็คเมท (${paper.list('mate').length})` : `PaperFX Mate (${paper.list('mate').length})`],
  ]

  return (
    <div className="page">
      <div className="shop-head">
        <div>
          <h2 className="editorial-h2" style={{ marginTop: 0 }}>{t('shop_title')}</h2>
          <p className="hint" style={{ fontSize: '.92rem', opacity: .82 }}>{t('shop_how')}</p>
        </div>
        <div className="coin-box"><CoinIcon size={24} /> {coins} <span>{t('ink_coins')}</span></div>
      </div>

      <div className="shop-tabs">
        <div className="shop-tab-row">
          <span className="shop-tab-lbl">{isTh ? '60fps Studio:' : 'Studio VFX:'}</span>
          {studioTabs.map(([k, lbl]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{lbl}</button>
          ))}
        </div>
        <div className="shop-tab-row">
          <span className="shop-tab-lbl">{isTh ? 'PaperFX v2:' : 'PaperFX v2:'}</span>
          {paperTabs.map(([k, lbl]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{lbl}</button>
          ))}
        </div>
      </div>

      {isPaperTab && (
        <div className="preview-bar" style={{ marginBottom: 14 }}>
          <div>
            <b><SparkIcon size={15} /> PaperFX {paperSlot.toUpperCase()}</b> — {isTh ? 'โหมดสำหรับสล็อตนี้:' : 'Loadout Mode:'}{' '}
            <span className="tag rare">{paper.loadout[paperSlot]}</span>
          </div>
          <div className="row" style={{ flex: 'none' }}>
            {paperSlot === 'finisher' ? (
              <>
                <button
                  className={paper.loadout.finisher === 'auto' ? 'on' : ''}
                  onClick={() => handleEquipPaper('finisher', 'auto', isTh ? 'อัตโนมัติตามหมาก (Auto)' : 'Auto by Piece')}
                >
                  {isTh ? 'อัตโนมัติตามหมาก (Auto)' : 'Auto by Piece'}
                </button>
                <button
                  className={paper.loadout.finisher === 'off' ? 'on' : ''}
                  onClick={() => handleEquipPaper('finisher', 'off', isTh ? 'ปิด (Off)' : 'Off')}
                >
                  {isTh ? 'ปิด (Off)' : 'Off'}
                </button>
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      )}

      <div className="shop-layout">
        <div className="shop-grid">
          {isBoardsTab ? (
            <>
              {THEMES.map((thItem) => {
                const isActive = theme === thItem.id && activePalette === 'classic'
                return (
                  <div key={`theme-${thItem.id}`} className={`shop-card ${isActive ? 'equipped' : ''}`}>
                    {isActive && <span className="card-stamp">ACTIVE</span>}
                    <div className="shop-top" style={{ justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="swatch" style={{ width: 34, height: 34, borderRadius: 9, overflow: 'hidden', display: 'inline-grid', gridTemplateColumns: '1fr 1fr', border: '1px solid var(--line-strong)', flexShrink: 0 }}>
                          <i style={{ background: thItem.light }} />
                          <i style={{ background: thItem.dark }} />
                        </span>
                        <div>
                          <b>{thItem.name[lk]}</b>
                          <div className="shop-cat">{isTh ? 'ธีมกระดานหลัก' : 'Site Theme'}</div>
                        </div>
                      </div>
                      <span className="tag rare">{isTh ? 'ฟรี' : 'FREE'}</span>
                    </div>
                    <p>{isTh ? 'โทนสีกระดานหลักที่เข้ากับสไตล์ Craftical Cream & White' : 'Craftical Cream & White board palette synced everywhere.'}</p>
                    <div className="row">
                      <button
                        type="button"
                        className={isActive ? 'on' : ''}
                        disabled={isActive}
                        onClick={() => {
                          setTheme(thItem.id)
                          applyPalette('classic', true)
                          setActivePalette('classic')
                          setPreviewLabel(thItem.name[lk])
                          playEquip()
                          showToast(isTh ? `ใช้ธีม "${thItem.name.th}" แล้ว` : `Equipped "${thItem.name.en}"`)
                        }}
                      >
                        {isActive ? <><CheckIcon size={14} /> {t('shop_btn_equipped')}</> : t('shop_btn_equip')}
                      </button>
                    </div>
                  </div>
                )
              })}
              {palettes.filter((p) => p.id !== 'classic').map((p) => {
                const isOwned = !p.price || owned.includes(p.id)
                const equipped = activePalette === p.id
                const pName = p[lk]
                return (
                  <div key={p.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                    {equipped && <span className="card-stamp">EQUIPPED</span>}
                    <div className="shop-top" style={{ justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="swatch" style={{ width: 34, height: 34, borderRadius: 9, overflow: 'hidden', display: 'inline-grid', gridTemplateColumns: '1fr 1fr', border: '1px solid var(--line-strong)', flexShrink: 0 }}>
                          <i style={{ background: p.colors[0] }} />
                          <i style={{ background: p.colors[1] }} />
                        </span>
                        <div>
                          <b>{pName}</b>
                          <div className="shop-cat">{isTh ? 'สีกระดานพิเศษ' : 'Special Palette'}</div>
                        </div>
                      </div>
                      <span className={`tag ${p.price === 0 ? 'common' : p.price < 100 ? 'rare' : 'epic'}`}>{p.price === 0 ? (isTh ? 'ฟรี' : 'FREE') : `${p.price} INK`}</span>
                    </div>
                    <p>{isTh ? 'เปลี่ยนสีช่องกระดานในทุกโหมดการเล่น พร้อมซิงก์ขึ้น CraftID' : 'Custom playing-square palette synced with CraftID.'}</p>
                    <div className="row">
                      <button
                        type="button"
                        onClick={() => {
                          applyPalette(p.id, false)
                          setPreviewLabel(pName)
                        }}
                      >
                        <PlayIcon size={13} /> {t('shop_btn_preview')}
                      </button>
                      {!isOwned ? (
                        <button
                          type="button"
                          className="on"
                          onClick={() => {
                            if (applyPalette(p.id, true)) {
                              setActivePalette(p.id)
                              playBuy()
                              showToast(isTh ? `ปลดล็อก & ใช้ "${p.th}" แล้ว!` : `Unlocked & equipped "${p.en}"!`)
                            } else {
                              playError()
                              showToast(isTh ? `เหรียญหมึกไม่พอ (ต้องการ ${p.price})` : `Not enough Ink Coins (need ${p.price})`)
                            }
                          }}
                        >
                          {t('shop_btn_buy')} <CoinIcon size={14} /> {p.price}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={equipped ? 'on' : ''}
                          disabled={equipped}
                          onClick={() => {
                            if (applyPalette(p.id, true)) {
                              setActivePalette(p.id)
                              playEquip()
                              showToast(isTh ? `ใช้กระดาน "${p.th}" แล้ว` : `Equipped "${p.en}"`)
                            }
                          }}
                        >
                          {equipped ? <><CheckIcon size={14} /> {t('shop_btn_equipped')}</> : t('shop_btn_equip')}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </>
          ) : isPaperTab
            ? paperItems.map((item) => {
                const isOwned = paper.owned.includes(item.id)
                const equipped = paper.loadout[paperSlot] === item.id
                const fInfo = finInfoMap[item.id]
                return (
                  <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                    {equipped && <span className="card-stamp">EQUIPPED</span>}
                    <div className="shop-top" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <b>{fInfo ? (isTh ? fInfo.th : (fInfo.en || item.label)) : item.label}</b>
                        <div className="shop-cat">
                          {fInfo ? `${fInfo.piece} · ` : ''}{item.id} · {(item.dur / 1000).toFixed(2)}s
                        </div>
                      </div>
                      <span className={`tag ${item.rarity}`}>{item.rarity}</span>
                    </div>
                    <p>
                      {fInfo
                        ? (isTh ? fInfo.power : (fInfo.powerEn || fInfo.power))
                        : item.price === 0
                          ? (isTh ? 'เอฟเฟกต์วาดมือเรียบหรู สบายตา เล่นเร็ว' : 'Clean hand-inked Atelier effect, fast-play friendly.')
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
          <div className="status" style={{ fontSize: '1.35rem', marginBottom: 6 }}>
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
            studioFxRef={studioRef}
            prismatic={previewPrismatic}
            finisher={pFin}
            captureFx={pCap}
            moveFx={pMove}
            interactive={false}
          />
          <div className="scrub-bar">
            <div className="scrub-head">
              <span>{isTh ? 'เลื่อนดูทีละเฟรม (Scrubber)' : 'Frame Scrubber'} — {activeScrub.id}</span>
              <span className="scrub-mono">t = {scrubT.toFixed(2)} ({Math.round(scrubT * activeScrub.dur)} / {activeScrub.dur} ms)</span>
            </div>
            <div className="scrub-controls">
              <input
                type="range"
                aria-label="Frame Scrubber"
                min={0}
                max={1000}
                value={Math.round(scrubT * 1000)}
                onChange={(e) => handleScrub(+e.target.value / 1000)}
              />
              <button type="button" onClick={handleReplayScrub}>
                <PlayIcon size={12} /> {isTh ? 'เล่น' : 'Replay'}
              </button>
            </div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="prismatic-btn" onClick={previewPrismaticShowcase}>
              <SparkIcon size={14} /> {isTh ? 'พรีวิว Prismatic Kuz' : 'Prismatic Showcase (Kuz Secret)'}
            </button>
          </div>
          <p className="hint" style={{ marginTop: 8 }}>
            {isTh ? 'กด "ดูตัวอย่าง" ที่การ์ดใดก็ได้ หรือเลื่อนแถบ Frame Scrubber เพื่อตรวจดูจังหวะอนิเมชันทีละเฟรม' : 'Click Preview on any card or drag the Frame Scrubber to inspect every animation frame.'}
          </p>
        </div>
      </div>
    </div>
  )
}
