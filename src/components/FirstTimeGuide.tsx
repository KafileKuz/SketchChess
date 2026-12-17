import { useEffect, useState } from 'react'
import { Piece } from '../chess/pieces'
import { settings } from '../game/useBoardGame'
import { go } from '../router'
import { useLang } from '../i18n'
import { playClick, playWelcome } from '../game/sound'
import { BoltIcon, BookIcon, CloseIcon, SparkIcon } from './Icons'

const ONBOARD_KEY = 'sketch.onboarded'

export function openFirstTimeGuide() {
  window.dispatchEvent(new CustomEvent('sketch:open-guide'))
}

export function FirstTimeGuide() {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const [open, setOpen] = useState(() => !localStorage.getItem(ONBOARD_KEY))
  const [step, setStep] = useState(0)
  const [exp, setExp] = useState<'beg' | 'cas' | 'pro'>('beg')

  useEffect(() => {
    const handler = () => {
      setStep(0)
      setOpen(true)
    }
    window.addEventListener('sketch:open-guide', handler)
    return () => window.removeEventListener('sketch:open-guide', handler)
  }, [])

  if (!open) return null

  const chooseExp = (k: 'beg' | 'cas' | 'pro') => {
    playClick()
    setExp(k)
    const lv = k === 'beg' ? 0 : k === 'cas' ? 2 : 5
    settings.set('level', lv)
    setStep(1)
  }

  const finish = (dest?: 'learn' | 'bot') => {
    localStorage.setItem(ONBOARD_KEY, '1')
    setOpen(false)
    playWelcome()
    if (dest) go(dest)
  }

  return (
    <div className="modal" onClick={() => finish()}>
      <div className="guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="tape" />
        <div className="tape r" />
        <button className="torn-close" onClick={() => finish()} aria-label="Close"><CloseIcon size={16} /></button>

        <div className="guide-head">
          <div className="guide-pieces">
            <Piece code="wn" size={46} />
            <Piece code="wq" size={50} />
            <Piece code="wk" size={46} />
          </div>
          <h2 className="hand" style={{ margin: 0, fontSize: '2.3rem' }}>
            {isTh ? 'ยินดีต้อนรับสู่ SketchChess!' : 'Welcome to SketchChess!'}
          </h2>
          <p className="hint" style={{ fontSize: '.9rem', opacity: .75 }}>
            {isTh ? `ขั้นตอนที่ ${step + 1} / 3 — สมุดสเก็ตช์หมากรุกวาดมือ` : `Step ${step + 1} of 3 — Your Hand-Inked Chess Studio`}
          </p>
        </div>

        {step === 0 && (
          <div className="guide-body">
            <h3 className="hand" style={{ fontSize: '1.5rem', marginBottom: 8 }}>
              {isTh ? '1. คุณเล่นหมากรุกเก่งระดับไหนแล้ว?' : '1. What is your chess experience?'}
            </h3>
            <div className="guide-choices">
              <button className={exp === 'beg' ? 'guide-opt on' : 'guide-opt'} onClick={() => chooseExp('beg')}>
                <b>{isTh ? 'มือใหม่หัดเดิน (Lv.1)' : 'Complete Beginner (Lv.1)'}</b>
                <span>{isTh ? 'เพิ่งเริ่มเล่น อยากฝึกพื้นฐานและการวางแผน' : 'New to chess — start with guided lessons & gentle bots.'}</span>
              </button>
              <button className={exp === 'cas' ? 'guide-opt on' : 'guide-opt'} onClick={() => chooseExp('cas')}>
                <b>{isTh ? 'เล่นเป็นบ้างแล้ว (Lv.3)' : 'Casual Player (Lv.3 · 1000 Elo)'}</b>
                <span>{isTh ? 'รู้กติกาครบ อยากไต่แรงก์จาก 1000?' : 'Know the rules — calibrate from 1000? in placement.'}</span>
              </button>
              <button className={exp === 'pro' ? 'guide-opt on' : 'guide-opt'} onClick={() => chooseExp('pro')}>
                <b>{isTh ? 'สายโปร / High Elo 1600+ (Lv.6)' : 'Experienced / High Elo 1600+ (Lv.6)'}</b>
                <span>{isTh ? 'ลุย Stockfish 19 ระดับมาสเตอร์ทันที' : 'Jump straight into Master-tier Stockfish 19.'}</span>
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="guide-body">
            <h3 className="hand" style={{ fontSize: '1.5rem', marginBottom: 8 }}>
              {isTh ? '2. ฟีเจอร์หลัก & ระบบคำนวณ Elo 10 เกมแรก' : '2. Core Mechanics & 10-Game Elo Calibration'}
            </h3>
            <div className="guide-cards">
              <div className="guide-mini">
                <SparkIcon size={20} />
                <div>
                  <b>{isTh ? 'ลากวางสปริง + ลูกศรตัว L' : 'Spring Drag + L-Knight Arrows'}</b>
                  <p>{isTh ? 'คลิก/ลากเพื่อเดิน คลิกขวาลากเส้นวางแผน (ม้าหักเป็นตัว L) และตั้ง Premove ได้' : 'Right-click drag draws planning arrows (Knights bend cleanly in an L).'}</p>
                </div>
              </div>
              <div className="guide-mini">
                <BoltIcon size={20} />
                <div>
                  <b>{isTh ? 'ระบบวัดระดับ Elo (เริ่มต้น 1000?)' : '10-Game Elo Calibration (Starts 1000?)'}</b>
                  <p>{isTh ? '10 เกมแรกปรับไวตามความแม่นยำ เล่นดีขึ้นไว ถ้าแพ้และเดินพลาดเยอะจะดันลงถึง 100 หลังครบ 10 เกมจะปรับนิ่ง ±8–10 ต่อตา' : 'First 10 games calibrate fast based on accuracy & blunders (down to 100 for heavy blunders), then settle to ±8–10.'}</p>
                </div>
              </div>
              <div className="guide-mini">
                <BookIcon size={20} />
                <div>
                  <b>{isTh ? 'รีวิวเกมหลังจบ + เอฟเฟกต์วาดมือ 67 แบบ' : 'Post-Game Review + 67 Sketch Effects'}</b>
                  <p>{isTh ? 'ไม่สปอยล์ระหว่างเกม ดูรีวิวหมากทีละตาหลังจบเกม พร้อมคัตซีนฉีกกระดาษ' : 'No live spoilers — review moves post-game, earn Ink Coins, and unlock PaperFX cutscenes.'}</p>
                </div>
              </div>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button onClick={() => setStep(0)}>← {isTh ? 'ย้อนกลับ' : 'Back'}</button>
              <button className="on" onClick={() => { playClick(); setStep(2) }}>{isTh ? 'ถัดไป' : 'Next'} →</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="guide-body">
            <h3 className="hand" style={{ fontSize: '1.5rem', marginBottom: 8 }}>
              {isTh ? '3. พร้อมลงสนามหรือยัง?' : '3. Ready to make your first move?'}
            </h3>
            <p style={{ opacity: .82, marginTop: 0 }}>
              {isTh
                ? 'คุณสามารถเปิดคู่มือนี้ซ้ำหรือปรับเสียง/เอฟเฟกต์/รีเซ็ต Elo ได้ตลอดเวลาในหน้า Settings'
                : 'You can reopen this guide, tune sound volume, switch themes, or reset your Elo calibration anytime in Settings.'}
            </p>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="big" onClick={() => finish('learn')}>
                <BookIcon size={16} /> {isTh ? 'เริ่มบทเรียนมือใหม่ 1' : 'Start Beginner Lesson 1'}
              </button>
              <button className="on big" onClick={() => finish('bot')}>
                <BoltIcon size={16} /> {isTh ? 'เล่นเกมวัดระดับ 1/10' : 'Play Placement Game 1/10'} →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
