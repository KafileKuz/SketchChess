import {onPlayerSync,scheduleSave,scoped} from './player'
import { useEffect, useState } from 'react'

export type FinisherId =
  | 'paper_rip' | 'ink_splat' | 'meteor_mate' | 'sniper_mate' | 'lightning_mate'
  | 'crown_shatter' | 'guillotine_paper' | 'black_hole_ink' | 'burn_edge' | 'origami_crush'

export type CaptureFxId =
  | 'cap_paper_rip' | 'cap_ink_slash' | 'cap_crumple' | 'cap_eraser' | 'cap_ink_blot'
  | 'cap_cross_out' | 'cap_scissors' | 'cap_stamp_out' | 'cap_confetti_scrap' | 'cap_spiral_void'

export type MoveFxId =
  | 'ink_outline' | 'pencil_scribble' | 'calligraphy_trail' | 'chalk_dust'
  | 'crosshatch_glow' | 'dotted_path' | 'ink_ripple' | 'quill_feather'
  | 'speed_lines' | 'paper_fold' | 'gold_leaf' | 'crimson_ink'
  | 'charcoal_smudge' | 'compass_arc' | 'wax_seal' | 'sketch_frame'

export interface ShopItem {
  id: string
  name: { en: string; th: string }
  desc: { en: string; th: string }
  price: number
  category: 'finisher' | 'capture' | 'move' | 'meme'
  finisher?: FinisherId
  captureFx?: CaptureFxId
  moveFx?: MoveFxId
}

export const SHOP_ITEMS: ShopItem[] = [
  // ---- 10 Checkmate Finishers ----
  { id: 'paper_rip', name: { en: 'Paper Rip', th: 'ฉีกกระดาษ' }, desc: { en: 'Tears the checkmated King right down the middle like ripped sketch paper', th: 'ฉีกร่างคิงที่โดนรุกจนขาดครึ่งเหมือนฉีกกระดาษ พร้อมรอยขาดและเศษหมึก' }, price: 0, category: 'finisher', finisher: 'paper_rip' },
  { id: 'ink_splat', name: { en: 'Ink Splat', th: 'หมึกสาดกระดาษ' }, desc: { en: 'Classic ink splatters and crack lines radiating from the King', th: 'เอฟเฟกต์คลาสสิก หยดหมึกแตกกระจายและรอยร้าวบนกระดาษ' }, price: 0, category: 'finisher', finisher: 'ink_splat' },
  { id: 'meteor_mate', name: { en: 'Ink Meteor', th: 'อุกกาบาตถล่มคิง' }, desc: { en: 'A blazing ink comet slams into the King with triple shockwave rings', th: 'ลูกไฟหมึกพุ่งชนจากฟ้า พร้อมคลื่นกระแทกเมื่อรุกจน' }, price: 80, category: 'finisher', finisher: 'meteor_mate' },
  { id: 'sniper_mate', name: { en: 'Sniper Finale', th: 'สไนเปอร์ปิดฉาก' }, desc: { en: 'Hand-inked sniper rifle aims across the board and locks onto the King', th: 'ไรเฟิลหมึกเล็งข้ามกระดาน ล็อกเป้าคิงแล้วลั่นไกปิดเกม' }, price: 100, category: 'finisher', finisher: 'sniper_mate' },
  { id: 'lightning_mate', name: { en: 'Ink Bolt', th: 'สายฟ้าฟาด' }, desc: { en: 'Jagged golden lightning strikes the defeated King from above', th: 'สายฟ้าลายเส้นฟาดลงกลางกระดาษปิดเกมอย่างดุดัน' }, price: 120, category: 'finisher', finisher: 'lightning_mate' },
  { id: 'crown_shatter', name: { en: 'Crown Shatter', th: 'มงกุฎแตกสลาย' }, desc: { en: 'The royal crown cracks and explodes into golden shards', th: 'มงกุฎทองแตกระเบิดเป็นเสี่ยงๆ เมื่อราชันพ่ายแพ้' }, price: 150, category: 'finisher', finisher: 'crown_shatter' },
  { id: 'guillotine_paper', name: { en: 'Paper Guillotine', th: 'แท่นตัดกระดาษ' }, desc: { en: 'A heavy drafting blade slices cleanly across the King square', th: 'ใบมีดแท่นตัดกระดาษฟันเฉือนช่องคิงขาดสะบั้น' }, price: 110, category: 'finisher', finisher: 'guillotine_paper' },
  { id: 'black_hole_ink', name: { en: 'Inkwell Vortex', th: 'หลุมดำน้ำหมึก' }, desc: { en: 'A swirling ink vortex pulls the defeated King into the void', th: 'วังวนน้ำหมึกดำดูดกลืนช่องคิงให้หายไป' }, price: 140, category: 'finisher', finisher: 'black_hole_ink' },
  { id: 'burn_edge', name: { en: 'Scorched Parchment', th: 'ขอบกระดาษไหม้' }, desc: { en: 'Ember rings char and curl the parchment around the King', th: 'ไฟลามเผาขอบกระดาษรอบช่องคิงเป็นสีน้ำตาลไหม้' }, price: 130, category: 'finisher', finisher: 'burn_edge' },
  { id: 'origami_crush', name: { en: 'Origami Crush', th: 'พับกระดาษบีบ' }, desc: { en: 'Sharp folded paper triangles snap shut over the King', th: 'สามเหลี่ยมกระดาษพับพุ่งบีบปิดช่องคิงจากสี่ทิศ' }, price: 95, category: 'finisher', finisher: 'origami_crush' },

  // ---- 10 Capture Effects ----
  { id: 'cap_paper_rip', name: { en: 'Rip Capture', th: 'ฉีกกระดาษตอนกิน' }, desc: { en: 'Tears the captured square apart like ripping out a mistake', th: 'ฉีกกระดาษช่องที่กินหมากขาดออกจากกันพร้อมเศษกระดาษปลิว' }, price: 0, category: 'capture', captureFx: 'cap_paper_rip' },
  { id: 'cap_ink_slash', name: { en: 'Brush Slash', th: 'ฟันพู่กันหมึก' }, desc: { en: 'A bold ink katana stroke slashes through the captured piece', th: 'รอยฟันพู่กันหมึกเฉือนผ่านตัวหมากที่ถูกกิน' }, price: 40, category: 'capture', captureFx: 'cap_ink_slash' },
  { id: 'cap_scissors', name: { en: 'Paper Scissors', th: 'กรรไกรตัดกระดาษ' }, desc: { en: 'Twin sketching blades snip the captured square in half', th: 'กรรไกรลายเส้นตัดช่องหมากที่โดนกิน' }, price: 65, category: 'capture', captureFx: 'cap_scissors' },
  { id: 'cap_eraser', name: { en: 'Rubber Eraser', th: 'ยางลบถูหาย' }, desc: { en: 'Smudged pink-and-ink eraser strokes wipe the piece off the page', th: 'รอยยางลบถูลบหมากออกไปพร้อมขุยกระดาษ' }, price: 50, category: 'capture', captureFx: 'cap_eraser' },
  { id: 'cap_stamp_out', name: { en: 'VOID Stamp', th: 'ตราประทับ VOID' }, desc: { en: 'Slams a bold crimson ink stamp reading VOID onto the square', th: 'กระแทกตราประทับหมึกแดง VOID ลงกลางช่อง' }, price: 75, category: 'capture', captureFx: 'cap_stamp_out' },
  { id: 'cap_crumple', name: { en: 'Crumpled Scrap', th: 'ขยำกระดาษ' }, desc: { en: 'Crinkles the captured square into a ball of sketch paper', th: 'เส้นรอยยับขยำช่องหมากเป็นก้อนกระดาษ' }, price: 55, category: 'capture', captureFx: 'cap_crumple' },
  { id: 'cap_cross_out', name: { en: 'Red Pen Strike', th: 'กากบาทปากกาแดง' }, desc: { en: 'Double red-ink strokes cross the captured square out', th: 'ขีดกากบาทปากกาแดงทับตัวหมากที่ถูกกิน' }, price: 35, category: 'capture', captureFx: 'cap_cross_out' },
  { id: 'cap_ink_blot', name: { en: 'Rorschach Blot', th: 'หยดหมึกซึม' }, desc: { en: 'An organic ink spill blooms across the captured square', th: 'น้ำหมึกดำซึมกระจายเต็มช่องที่ถูกกิน' }, price: 45, category: 'capture', captureFx: 'cap_ink_blot' },
  { id: 'cap_confetti_scrap', name: { en: 'Paper Confetti', th: 'เศษกระดาษปลิว' }, desc: { en: 'Colorful parchment scraps burst outward on capture', th: 'เศษกระดาษหลากสีปลิวกระจายเมื่อจับกิน' }, price: 60, category: 'capture', captureFx: 'cap_confetti_scrap' },
  { id: 'cap_spiral_void', name: { en: 'Spiral Vortex', th: 'ก้นหอยดูดหมาก' }, desc: { en: 'A dizzy ink spiral sucks the captured piece down', th: 'เกลียวหมึกหมุนวนดูดตัวหมากที่โดนกิน' }, price: 70, category: 'capture', captureFx: 'cap_spiral_void' },

  // ---- 16 Move Outlines & Trails ----
  { id: 'ink_outline', name: { en: 'Double Ink Outline', th: 'เส้นขอบหมึกคู่' }, desc: { en: 'Crisp hand-drawn double ink frame around every landing square', th: 'กรอบเส้นหมึกวาดมือสองชั้นรอบช่องที่เดินลง' }, price: 0, category: 'move', moveFx: 'ink_outline' },
  { id: 'pencil_scribble', name: { en: 'Pencil Scribble', th: 'แรเงาดินสอ' }, desc: { en: 'Fast diagonal graphite hatch marks under the moved piece', th: 'ลายแรเงาดินสอรอบช่องปลายทาง' }, price: 30, category: 'move', moveFx: 'pencil_scribble' },
  { id: 'calligraphy_trail', name: { en: 'Brush Trail', th: 'รอยพู่กันลาก' }, desc: { en: 'Flowing calligraphy sweep connecting origin to destination', th: 'เส้นพู่กันพริ้วไหวจากช่องต้นทางถึงปลายทาง' }, price: 45, category: 'move', moveFx: 'calligraphy_trail' },
  { id: 'chalk_dust', name: { en: 'Chalk Dust', th: 'ฝุ่นชอล์กฟุ้ง' }, desc: { en: 'Soft dusty rings puffing outward when a piece lands', th: 'วงฝุ่นชอล์กฟุ้งกระจายรอบหมาก' }, price: 35, category: 'move', moveFx: 'chalk_dust' },
  { id: 'crosshatch_glow', name: { en: 'Crosshatch Aura', th: 'แสงแรเงาไขว้' }, desc: { en: 'Architectural cross-hatched border framing the square', th: 'กรอบแรเงาไขว้สไตล์ภาพร่างสถาปัตย์' }, price: 40, category: 'move', moveFx: 'crosshatch_glow' },
  { id: 'dotted_path', name: { en: 'Blueprint Dots', th: 'จุดประเขียนแบบ' }, desc: { en: 'Dashed drafting trail + target corner ticks', th: 'เส้นประเขียนแบบพร้อมมุมเล็งช่องปลายทาง' }, price: 30, category: 'move', moveFx: 'dotted_path' },
  { id: 'ink_ripple', name: { en: 'Ink Pond Ripple', th: 'ระลอกน้ำหมึก' }, desc: { en: 'Concentric ink waves rippling out from the landing spot', th: 'คลื่นวงน้ำหมึกกระเพื่อมออกจากจุดที่วางหมาก' }, price: 40, category: 'move', moveFx: 'ink_ripple' },
  { id: 'quill_feather', name: { en: 'Quill Flourish', th: 'ตวัดปากกาขนนก' }, desc: { en: 'An elegant nib loop swirling around the square', th: 'ตวัดลายเส้นปากกาขนนกวนรอบช่อง' }, price: 55, category: 'move', moveFx: 'quill_feather' },
  { id: 'speed_lines', name: { en: 'Manga Speed Lines', th: 'เส้นสปีดมังงะ' }, desc: { en: 'Dynamic comic motion lines streaking behind fast moves', th: 'เส้นสปีดแบบมังงะพุ่งตามทิศการเดิน' }, price: 50, category: 'move', moveFx: 'speed_lines' },
  { id: 'paper_fold', name: { en: 'Corner Dog-Ear', th: 'พับมุมกระดาษ' }, desc: { en: 'Folds a crisp triangular paper crease at the square corners', th: 'รอยพับมุมกระดาษทั้งสี่ด้านของช่อง' }, price: 40, category: 'move', moveFx: 'paper_fold' },
  { id: 'gold_leaf', name: { en: 'Gold Leaf Trim', th: 'ขอบทองคำเปลว' }, desc: { en: 'Gilded metallic outline and tiny golden sparkles', th: 'เส้นขอบสีทองหรูหราพร้อมประกาย' }, price: 90, category: 'move', moveFx: 'gold_leaf' },
  { id: 'crimson_ink', name: { en: 'Crimson Seal', th: 'หมึกแดงชาด' }, desc: { en: 'Sharp vermilion ink brackets hugging the destination', th: 'วงเล็บหมึกแดงชาดโอบรอบช่องที่เดิน' }, price: 45, category: 'move', moveFx: 'crimson_ink' },
  { id: 'charcoal_smudge', name: { en: 'Charcoal Smudge', th: 'รอยปาดถ่าน' }, desc: { en: 'Thick textured charcoal stroke sweeping behind the move', th: 'รอยปาดแท่งถ่านหนาๆ ตามแนวตาเดิน' }, price: 50, category: 'move', moveFx: 'charcoal_smudge' },
  { id: 'compass_arc', name: { en: 'Drafting Compass', th: 'วงเวียนเขียนแบบ' }, desc: { en: 'Precision geometric arc and degree ticks around the piece', th: 'เส้นโค้งวงเวียนและขีดองศารอบตัวหมาก' }, price: 60, category: 'move', moveFx: 'compass_arc' },
  { id: 'wax_seal', name: { en: 'Wax Ring', th: 'ตราประทับครั่ง' }, desc: { en: 'Pressed crimson seal ring stamping the square border', th: 'วงตราประทับครั่งสีแดงทับขอบช่อง' }, price: 70, category: 'move', moveFx: 'wax_seal' },
  { id: 'sketch_frame', name: { en: 'Overdrawn Sketch', th: 'กรอบร่างเส้นเกิน' }, desc: { en: 'Artist construction lines extending past all four corners', th: 'เส้นร่างกรอบสี่เหลี่ยมลากเลยมุมแบบงานสเก็ตช์' }, price: 35, category: 'move', moveFx: 'sketch_frame' },

  // ---- Meme Pack ----
  { id: 'meme_pack', name: { en: 'Chess Meme Pack', th: 'แพ็กมีมหมากรุก' }, desc: { en: 'Unlocks extra meme banners (Bongcloud, Botez Gambit, Scholar’s & Fool’s Mate)', th: 'ปลดล็อกป้ายมีมสุดกวน (Bongcloud, Botez Gambit, Scholar’s & Fool’s Mate)' }, price: 60, category: 'meme' },
]

const get = <T,>(k: string, d: T): T => {
  try { const v = localStorage.getItem(scoped('paper.' + k)); return v == null ? d : JSON.parse(v) } catch { return d }
}
const set = (k: string, v: unknown) => {localStorage.setItem(scoped('paper.' + k), JSON.stringify(v));scheduleSave()}

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())
onPlayerSync(() => { applyPalette(); notify() })

const DEFAULTS_OWNED = ['paper_rip', 'ink_splat', 'cap_paper_rip', 'ink_outline']

export const getCoins = () => get<number>('coins', 150)
export const getOwned = () => {
  const list = get<string[]>('owned', DEFAULTS_OWNED)
  return Array.from(new Set([...DEFAULTS_OWNED, ...list]))
}
export const getEquippedFinisher = () => get<FinisherId>('finisher', 'paper_rip')
export const getEquippedCaptureFx = () => get<CaptureFxId>('captureFx', 'cap_paper_rip')
export const getEquippedMoveFx = () => get<MoveFxId>('moveFx', 'ink_outline')
export const hasMemePack = () => getOwned().includes('meme_pack')

export function addCoins(n: number) {
  if (n <= 0) return
  set('coins', getCoins() + n)
  notify()
}

export function spendCoins(n: number): boolean {
  if (n <= 0) return true
  const coins = getCoins()
  if (coins < n) return false
  set('coins', coins - n)
  notify()
  return true
}

export function buyItem(id: string): boolean {
  const item = SHOP_ITEMS.find((x) => x.id === id)
  if (!item) return false
  const owned = getOwned()
  if (owned.includes(id)) return true
  const coins = getCoins()
  if (coins < item.price) return false
  set('coins', coins - item.price)
  set('owned', [...owned, id])
  if (item.finisher) set('finisher', item.finisher)
  if (item.captureFx) set('captureFx', item.captureFx)
  if (item.moveFx) set('moveFx', item.moveFx)
  notify()
  return true
}

export function equipFinisher(id: FinisherId) { if (getOwned().includes(id)) { set('finisher', id); notify() } }
export function equipCaptureFx(id: CaptureFxId) { if (getOwned().includes(id)) { set('captureFx', id); notify() } }
export function equipMoveFx(id: MoveFxId) { if (getOwned().includes(id)) { set('moveFx', id); notify() } }

export function useShop() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return {
    coins: getCoins(),
    owned: getOwned(),
    finisher: getEquippedFinisher(),
    captureFx: getEquippedCaptureFx(),
    moveFx: getEquippedMoveFx(),
    memePack: hasMemePack(),
    addCoins,
    spendCoins,
    buyItem,
    equipFinisher,
    equipCaptureFx,
    equipMoveFx,
  }
}

export const palettes=[
 {id:'classic',price:0,th:'ตามธีมเว็บ',en:'Use site theme',colors:['var(--light)','var(--dark)']},
 {id:'lagoon',price:0,th:'ทะเลสาบ',en:'Lagoon',colors:['#c3edf1','#5498a7']},
 {id:'sunset',price:70,th:'สนธยากุหลาบ',en:'Rose dusk',colors:['#f4dee9','#bc799e']},
 {id:'indigo',price:90,th:'ครามยามค่ำ',en:'Indigo',colors:['#d4ddff','#6179b8']},
 {id:'iris',price:120,th:'ดอกไอริส',en:'Iris',colors:['#ecddff','#9d79bd']}
]
export function applyPalette(id=get<string>('palette','classic'),buy=false){
 const item=palettes.find(p=>p.id===id)
 if(!item)return false
 if(item.price&&!getOwned().includes(id)){
   if(!buy||!spendCoins(item.price))return false
   set('owned',[...getOwned(),id])
 }
 if(buy)set('palette',id)
 const root=document.documentElement
 root.dataset.palette=id
 root.style.setProperty('--board-day',item.colors[0])
 root.style.setProperty('--board-night',item.colors[1])
 if(buy)notify()
 return true
}
