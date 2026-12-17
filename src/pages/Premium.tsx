import { useState } from 'react'
import { addCoins, useShop } from '../store/shop'
import { useAuth } from '../store/auth'
import { useFounder } from '../store/founder'
import { useLang } from '../i18n'
import { playCoin } from '../game/sound'
import { CheckIcon, CoinIcon, CrownIcon, SparkIcon } from '../components/Icons'

const PACKS = [
  { id: 'starter', coins: 200, price: '$1.99', thPrice: '69 ฿', tag: { en: 'Starter Sketch', th: 'ชุดเริ่มต้น' } },
  { id: 'artist', coins: 650, price: '$4.99', thPrice: '169 ฿', tag: { en: 'Ink Artist (Popular)', th: 'ยอดนิยม' } },
  { id: 'master', coins: 1800, price: '$9.99', thPrice: '349 ฿', tag: { en: 'Master Box', th: 'คุ้มสุด' } },
]

export default function Premium() {
  const { coins } = useShop()
  const { user } = useAuth()
  const founder = useFounder(user)
  const { lang } = useLang()
  const [notice, setNotice] = useState('')

  const demoTopUp = (amt: number, name: string) => {
    addCoins(amt)
    playCoin()
    setNotice(lang === 'th'
      ? `โหมดทดสอบ: เติม +${amt} เหรียญหมึกจาก "${name}" แล้ว! (ระบบชำระเงินจริงจะเชื่อมตอนเปิดให้บริการเต็มรูปแบบ)`
      : `Demo top-up: Added +${amt} Ink Coins from "${name}"! (Real Stripe/PromptPay checkout connects at launch.)`)
  }

  return (
    <div className="page">
      <div className="shop-head">
        <div>
          <h2 className="hand" style={{ marginTop: 0 }}><CrownIcon size={28} /> SketchChess+ & {lang === 'th' ? 'เติมเหรียญหมึก' : 'Top-Up'}</h2>
          <p className="hint" style={{ fontSize: '.95rem', opacity: .8 }}>
            {lang === 'th'
              ? 'ปลดล็อกฟีเจอร์ระดับโปรและเหรียญหมึกสำหรับซื้อเอฟเฟกต์วาดมือทั้งหมด'
              : 'Unlock pro features and Ink Coins for every hand-drawn effect in the Shop.'}
          </p>
        </div>
        <div className="coin-box"><CoinIcon size={24} /> {coins}</div>
      </div>

      {notice && <div className="coachline" style={{ borderColor: '#5f9a3a', marginBottom: 14 }}>{notice}</div>}

      <div className="online-lobby" style={{ maxWidth: '100%', marginBottom: 24 }}>
        <div className="shop-card">
          <b>SketchChess Free</b>
          <ul className="auth-perks" style={{ margin: '6px 0' }}>
            <li><CheckIcon size={15} /> Stockfish 19 (8 Levels) + Bullet/Blitz/Rapid</li>
            <li><CheckIcon size={15} /> Online Room Codes + Curated Puzzles</li>
            <li><CheckIcon size={15} /> Paper Rip + Double Ink Outline Free</li>
          </ul>
          <button disabled>{lang === 'th' ? 'แพ็กเกจปัจจุบัน' : 'Current Plan'}</button>
        </div>

        <div className={`shop-card equipped ${founder.lifetimePremium ? 'prismatic-card' : ''}`}>
          <b>
            <CrownIcon size={18} /> SketchChess+ Membership{' '}
            {founder.lifetimePremium && <span className="title-badge prismatic-pill">LIFETIME FREE</span>}
          </b>
          <ul className="auth-perks" style={{ margin: '6px 0' }}>
            <li><SparkIcon size={15} /> {lang === 'th' ? 'ปลดล็อกเอฟเฟกต์ทั้งหมด 36 แบบ + แพ็กมีมทันที' : 'Instant unlock for all 36 Ink Effects & Meme Pack'}</li>
            <li><SparkIcon size={15} /> {lang === 'th' ? 'Game Review ไม่จำกัด + เก็บคลังโจทย์จากเกมส่วนตัว' : 'Unlimited Deep Game Reviews & Custom Puzzle Bank'}</li>
            <li><SparkIcon size={15} /> {lang === 'th' ? 'เหรียญหมึก x2 ทุกแมตช์ที่เล่นจบ' : '2x Ink Coins earned on every match'}</li>
          </ul>
          {founder.lifetimePremium ? (
            <button className="on" disabled>
              <CheckIcon size={14} /> {lang === 'th' ? 'ปลดล็อกพรีเมียมถาวรแล้ว (Kuz Slayer!)' : 'Lifetime Premium Active (Kuz Slayer Reward!)'}
            </button>
          ) : (
            <button className="on" onClick={() => demoTopUp(500, 'SketchChess+')}>
              {lang === 'th' ? 'ทดลองรับโบนัส SketchChess+ (+500 เหรียญ)' : 'Claim SketchChess+ Preview (+500 Coins)'}
            </button>
          )}
        </div>
      </div>

      <h3 className="hand" style={{ fontSize: '2rem', margin: '8px 0 12px' }}>
        {lang === 'th' ? 'แพ็กเกจเติมเหรียญหมึก' : 'Ink Coin Bundles'}
      </h3>
      <div className="shop-grid">
        {PACKS.map((p) => (
          <div key={p.id} className="shop-card">
            <div className="shop-top">
              <span className="shop-icon"><CoinIcon size={30} /></span>
              <div>
                <b>+{p.coins} {lang === 'th' ? 'เหรียญหมึก' : 'Ink Coins'}</b>
                <div className="shop-cat">{p.tag[lang === 'th' ? 'th' : 'en']}</div>
              </div>
            </div>
            <p>{lang === 'th' ? `ราคา: ${p.thPrice} (${p.price})` : `Price: ${p.price}`}</p>
            <button className="on" onClick={() => demoTopUp(p.coins, p.tag.en)}>
              {lang === 'th' ? `เติมทดลอง (${p.thPrice})` : `Test Top-Up (${p.price})`}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
