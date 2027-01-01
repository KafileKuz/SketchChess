import {applyPalette} from '../store/shop'
import { StrokeLab } from '../effects/LastStroke'
import { useEffect, useState } from 'react'
import { getFxMode, settings, type FxMode } from '../game/useBoardGame'
import { LANGS, useLang, type Lang } from '../i18n'
import {
  CUSTOM_SFX_SLOTS,
  getVolume,
  playBlunder,
  playBrilliant,
  playByName,
  playCapture,
  playCastle,
  playCheck,
  playClick,
  playDraw,
  playFinisherSfx,
  playLose,
  playMove,
  playStroke,
  playPromote,
  playWin,
  setSoundEnabled,
  setVolume as setAudioVolume,
  useCustomSfx,
  type CustomSfxSlot,
} from '../game/sound'
import { THEMES, useTheme } from '../store/theme'
import { useElo } from '../store/elo'
import { openFirstTimeGuide } from '../components/FirstTimeGuide'
import { showToast } from '../components/Toast'
import { BookIcon, GlobeIcon, PlayIcon, SparkIcon } from '../components/Icons'

const TEST_BY_SLOT: Record<CustomSfxSlot, () => void> = {
  move: playMove,
  capture: playCapture,
  check: playCheck,
  checkmate: () => playStroke('q'),
  finisher: playFinisherSfx,
  castle: playCastle,
  promote: playPromote,
  win: playWin,
  lose: playLose,
  draw: playDraw,
  brilliant: playBrilliant,
  blunder: playBlunder,
  click: playClick,
}

export default function Settings() {
  const { lang, setLang, t } = useLang()
  const isTh = lang === 'th'
  const { theme, setTheme } = useTheme()
  const elo = useElo()
  const customSfx = useCustomSfx()

  const [premoveOn, setPremoveOn] = useState(() => settings.get('premove', true))
  const [autoQueen, setAutoQueen] = useState(() => settings.get('autoQueen', false))
  const [confirmResign, setConfirmResign] = useState(() => settings.get('confirmResign', false))
  const [liveEval, setLiveEval] = useState(() => settings.get('liveEval', false))
  const [cutscenes, setCutscenes] = useState(() => settings.get('cutscenes', true))
  const [fxMode, setFxMode] = useState<FxMode>(() => getFxMode())
  const [coords, setCoords] = useState(() => settings.get('coords', true))
  const [highlightLast, setHighlightLast] = useState(() => settings.get('highlightLast', true))
  const [boardShake, setBoardShake] = useState(() => settings.get('boardShake', false))
  const [effects, setEffects] = useState(() => settings.get('extras', false))
  const [sound, setSound] = useState(() => settings.get('sound', true))
  const [uiSounds, setUiSounds] = useState(() => settings.get('uiSounds', true))
  const [volume, setVolume] = useState(() => Math.round(getVolume() * 100))
  const [animMs, setAnimMs] = useState(() => settings.get('anim', 220))

  useEffect(() => {
    settings.set('premove', premoveOn)
    settings.set('autoQueen', autoQueen)
    settings.set('confirmResign', confirmResign)
    settings.set('liveEval', liveEval)
    settings.set('cutscenes', cutscenes)
    settings.set('fxMode', fxMode)
    settings.set('coords', coords)
    settings.set('highlightLast', highlightLast)
    settings.set('boardShake', boardShake)
    settings.set('extras', effects)
    settings.set('sound', sound)
    settings.set('uiSounds', uiSounds)
    settings.set('anim', animMs)
    setSoundEnabled(sound)
    setAudioVolume(volume / 100)
  }, [premoveOn, autoQueen, confirmResign, liveEval, cutscenes, fxMode, coords, highlightLast, boardShake, effects, sound, uiSounds, volume, animMs])

  const handleUploadSfx = async (slot: CustomSfxSlot, file?: File) => {
    if (!file) return
    try {
      await customSfx.save(slot, file)
      showToast(isTh ? `อัปโหลดเสียง "${slot}" แล้ว: ${file.name}` : `Loaded custom "${slot}" SFX: ${file.name}`)
      TEST_BY_SLOT[slot]()
    } catch {
      showToast(isTh ? 'ไม่สามารถอ่านไฟล์เสียงนี้ได้ (รองรับ .mp3/.wav/.ogg)' : 'Could not decode audio file (use .mp3/.wav/.ogg)')
    }
  }

  const handleResetSfx = async (slot: CustomSfxSlot) => {
    await customSfx.remove(slot)
    showToast(isTh ? `คืนค่าเสียง "${slot}" เป็นค่าเริ่มต้นแล้ว` : `Reset "${slot}" to default acoustic fallback`)
  }

  const hasUploaded = Object.values(customSfx.list).some((x) => x.source === 'upload')

  return (
    <div className="page" style={{ maxWidth: 920 }}>
      <h2 className="hand" style={{ marginTop: 0 }}>{t('settings')}</h2>

      <StrokeLab th={isTh}/>
      <div className="settings-grid">
        <div className="shop-card settings-card">
          <div className="tape" />
          <b>{isTh ? 'ธีมและกระดาน' : 'Theme & board'}</b>
          <div className="theme-grid">
            {THEMES.map((th) => (
              <button key={th.id} className={theme === th.id ? 'on theme-btn' : 'theme-btn'} onClick={() => {setTheme(th.id);applyPalette('classic',true)}}>
                <span className="swatch">
                  <i style={{ background: th.light }} />
                  <i style={{ background: th.dark }} />
                </span>
                {th.name[isTh ? 'th' : 'en']}
              </button>
            ))}
          </div>
          <label><input type="checkbox" checked={coords} onChange={(e) => setCoords(e.target.checked)} /> {isTh ? 'แสดงตัวอักษรพิกัด (a-h / 1-8)' : 'Show board coordinates (a-h / 1-8)'}</label>
          <label><input type="checkbox" checked={highlightLast} onChange={(e) => setHighlightLast(e.target.checked)} /> {isTh ? 'ไฮไลต์ช่องตาเดินล่าสุด' : 'Highlight last move squares'}</label>
          <label><input type="checkbox" checked={boardShake} onChange={(e) => setBoardShake(e.target.checked)} /> {isTh ? 'กระดานสั่นสะเทือนเมื่อกิน/รุกจน' : 'Impact board shake on capture/mate'}</label>
          <label>{t('set_anim')}: <b>{animMs}ms</b>
            <input type="range" min={80} max={600} step={20} value={animMs} onChange={(e) => setAnimMs(+e.target.value)} />
          </label>
        </div>

        <div className="shop-card settings-card">
          <div className="tape r" />
          <b>{isTh ? 'ระบบเสียง & ไฟล์เสียงกำหนดเอง (Custom SFX)' : 'Audio & Custom SFX Pack'}</b>
          <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t('set_sound')}</label>
          <label><input type="checkbox" checked={uiSounds} onChange={(e) => setUiSounds(e.target.checked)} /> {isTh ? 'เสียงคลิกปุ่มและเปลี่ยนหน้า' : 'UI button & navigation clicks'}</label>
          <label>{isTh ? 'ระดับเสียงหลัก' : 'Master Volume'}: <b>{volume}%</b>
            <input type="range" min={0} max={100} step={5} value={volume} onChange={(e) => setVolume(+e.target.value)} />
          </label>
          <div className="row">
            <button onClick={() => playMove()}>{isTh ? 'เดินหมาก' : 'Move'}</button>
            <button onClick={() => playCapture()}>{isTh ? 'กินหมาก' : 'Capture'}</button>
            <button onClick={() => playCheck()}>{isTh ? 'รุก' : 'Check'}</button>
            <button onClick={() => playStroke('q')}>{isTh ? 'เช็คเมท' : 'Checkmate'}</button>
            <button onClick={() => playBrilliant()}>Brilliant</button>
            <button onClick={() => playFinisherSfx()}><SparkIcon size={13} /> Finisher</button>
          </div>
          <p className="hint" style={{ fontSize: '.8rem', opacity: .75, margin: 0 }}>
            {isTh
              ? 'เสียงพื้นฐานถูกปรับเป็นเสียงไม้/กระดาษโทนอุ่นเรียบง่าย ไม่มีคลื่นเสียงแหลมแปลกๆ แล้ว'
              : 'Built-in fallback audio uses clean warm wood & paper taps (zero harsh synth waves).'}
          </p>
        </div>

        <div className="shop-card settings-card">
          <b>{isTh ? 'การเล่น & คัตซีนเอฟเฟกต์' : 'Gameplay & Cutscenes'}</b>
          <label><input type="checkbox" checked={premoveOn} onChange={(e) => setPremoveOn(e.target.checked)} /> {t('set_premove')}</label>
          <label><input type="checkbox" checked={autoQueen} onChange={(e) => setAutoQueen(e.target.checked)} /> {isTh ? 'โปรโมตเบี้ยเป็น Queen อัตโนมัติ (Auto-Queen)' : 'Auto-promote pawns to Queen'}</label>
          <label><input type="checkbox" checked={confirmResign} onChange={(e) => setConfirmResign(e.target.checked)} /> {isTh ? 'ถามยืนยันก่อนกดยอมแพ้ (Resign)' : 'Confirm before resigning'}</label>
          <label><input type="checkbox" checked={liveEval} onChange={(e) => setLiveEval(e.target.checked)} /> {isTh ? 'แสดงแถบประเมินพลัง (Eval Bar) ระหว่างเล่น' : 'Show Eval Bar during live match'}</label>
          <label><input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> {t('set_fx')}</label>
          <label><input type="checkbox" checked={cutscenes} onChange={(e) => setCutscenes(e.target.checked)} /> {isTh ? 'คัตซีนรุกฆาตและกินหมากพิเศษในโหมดจัดเต็ม' : 'Checkmate and capture films in Cinema mode'}</label>
          <label>
            {isTh ? 'โหมดเอฟเฟกต์ Canvas (VFX Mode)' : 'Canvas VFX Mode'}
            <select value={fxMode} onChange={(e) => setFxMode(e.target.value as FxMode)}>
              <option value="crisp">{isTh ? 'คมชัด & ไว (แนะนำสำหรับเล่นเร็ว Bullet/Blitz)' : 'Crisp (Fast-Play Recommended)'}</option>
              <option value="cinema">{isTh ? 'จัดเต็ม (คัตซีน + เอฟเฟกต์เต็มรูปแบบ)' : 'Cinema (Full Cutscenes & Effects)'}</option>
              <option value="minimal">{isTh ? 'มินิมอล (เส้นหมึกบางเบา)' : 'Minimal (Subtle Ink Only)'}</option>
              <option value="off">{isTh ? 'ปิดเอฟเฟกต์' : 'Off'}</option>
            </select>
          </label>
        </div>

        <div className="shop-card settings-card">
          <b><GlobeIcon size={16} /> {isTh ? 'ภาษา คู่มือมือใหม่ & Elo' : 'Language, Guide & Calibration'}</b>
          <label>
            {isTh ? 'ภาษา (Language)' : 'Language'}
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <p className="hint" style={{ fontSize: '.85rem', opacity: .8 }}>
            {isTh
              ? `Elo ปัจจุบัน: ${elo.formatted} (${elo.gamesPlayed}/10 เกมวัดระดับ) — ${elo.tier.nameTh}`
              : `Current Elo: ${elo.formatted} (${Math.min(10, elo.gamesPlayed)}/10 placement games) — ${elo.tier.nameEn}`}
          </p>
          <div className="row">
            <button onClick={() => openFirstTimeGuide()}><BookIcon size={14} /> {isTh ? 'เปิดคู่มือมือใหม่ครั้งแรก' : 'Open Beginner Guide'}</button>
          </div>
        </div>

        <div className="shop-card settings-card sfx-pack-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <b>{isTh ? 'ชุดเสียงกำหนดเอง (Custom SFX Pack)' : 'Custom Audio Pack (Drop-In Your Own SFX)'}</b>
              <p className="hint" style={{ fontSize: '.82rem', opacity: .78, margin: '3px 0 0' }}>
                {isTh
                  ? 'อัปโหลดไฟล์ .mp3 / .wav / .ogg เพื่อทดลองใช้ได้ทันที (บันทึกไว้ในเครื่องด้วย IndexedDB) หรือวางไฟล์ถาวรในโฟลเดอร์ public/sfx/ พร้อมแก้ไข manifest.json'
                  : 'Upload .mp3 / .wav / .ogg files to swap sounds instantly (persisted in IndexedDB), or place files permanently inside public/sfx/ and list them in manifest.json.'}
              </p>
            </div>
            {hasUploaded && (
              <button
                type="button"
                style={{ flex: 'none', padding: '5px 12px', fontSize: '.78rem' }}
                onClick={() => { void customSfx.clearAll(); showToast(isTh ? 'ล้างเสียงที่อัปโหลดทั้งหมดแล้ว' : 'Cleared all uploaded custom SFX') }}
              >
                {isTh ? 'รีเซ็ตทั้งหมด' : 'Reset All'}
              </button>
            )}
          </div>

          <div className="sfx-pack-list">
            {CUSTOM_SFX_SLOTS.map((slot) => {
              const info = customSfx.list[slot.key]
              return (
                <div key={slot.key} className="sfx-row">
                  <div className="sfx-meta">
                    <b>{isTh ? slot.labelTh : slot.labelEn}</b>
                    <span className={`sfx-pill ${info ? 'custom' : ''}`}>
                      {info
                        ? `${info.source === 'upload' ? '★ ' : ''}${info.name}`
                        : (isTh ? 'Default Acoustic' : 'Default Acoustic')}
                    </span>
                  </div>
                  <div className="sfx-actions">
                    <button
                      type="button"
                      title={isTh ? 'ทดลองฟัง' : 'Test'}
                      onClick={() => {
                        const fn = TEST_BY_SLOT[slot.key]
                        if (fn) fn()
                        else playByName(slot.key)
                      }}
                    >
                      <PlayIcon size={11} />
                    </button>
                    <label className="sfx-upload-btn">
                      {isTh ? 'อัปโหลด' : 'Upload'}
                      <input
                        type="file"
                        accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          e.target.value = ''
                          void handleUploadSfx(slot.key, file)
                        }}
                      />
                    </label>
                    {info?.source === 'upload' && (
                      <button
                        type="button"
                        onClick={() => void handleResetSfx(slot.key)}
                        title={isTh ? 'คืนค่าเริ่มต้น' : 'Reset'}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
