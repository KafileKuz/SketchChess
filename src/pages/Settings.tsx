import { useEffect, useState } from 'react'
import { settings } from '../game/useBoardGame'
import { LANGS, useLang, type Lang } from '../i18n'
import {
  getVolume,
  playBrilliant,
  playBurn,
  playCaptureRip,
  playMove,
  playPaperRip,
  playSniper,
  setSoundEnabled,
  setVolume as setAudioVolume,
} from '../game/sound'
import { THEMES, useTheme } from '../store/theme'
import { useElo } from '../store/elo'
import { openFirstTimeGuide } from '../components/FirstTimeGuide'
import { showToast } from '../components/Toast'
import { BookIcon, GlobeIcon, RefreshIcon, SparkIcon } from '../components/Icons'

export default function Settings() {
  const { lang, setLang, t } = useLang()
  const isTh = lang === 'th'
  const { theme, setTheme } = useTheme()
  const elo = useElo()

  const [premoveOn, setPremoveOn] = useState(() => settings.get('premove', true))
  const [autoQueen, setAutoQueen] = useState(() => settings.get('autoQueen', false))
  const [confirmResign, setConfirmResign] = useState(() => settings.get('confirmResign', false))
  const [liveEval, setLiveEval] = useState(() => settings.get('liveEval', false))
  const [cutscenes, setCutscenes] = useState(() => settings.get('cutscenes', true))
  const [fxMode, setFxMode] = useState<'full' | 'minimal' | 'off'>(() => settings.get('fxMode', 'full'))
  const [coords, setCoords] = useState(() => settings.get('coords', true))
  const [highlightLast, setHighlightLast] = useState(() => settings.get('highlightLast', true))
  const [boardShake, setBoardShake] = useState(() => settings.get('boardShake', true))
  const [effects, setEffects] = useState(() => settings.get('effects', true))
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
    settings.set('effects', effects)
    settings.set('sound', sound)
    settings.set('uiSounds', uiSounds)
    settings.set('anim', animMs)
    setSoundEnabled(sound)
    setAudioVolume(volume / 100)
  }, [premoveOn, autoQueen, confirmResign, liveEval, cutscenes, fxMode, coords, highlightLast, boardShake, effects, sound, uiSounds, volume, animMs])

  const handleResetElo = () => {
    if (!window.confirm(isTh ? 'รีเซ็ต Elo กลับเป็น 1000? (เริ่มวัดระดับ 10 เกมใหม่)?' : 'Reset Elo back to 1000? (restart 10-game calibration)?')) return
    elo.resetCalibration()
    showToast(isTh ? 'รีเซ็ต Elo เป็น 1000? แล้ว' : 'Elo calibration reset to 1000?')
  }

  return (
    <div className="page" style={{ maxWidth: 820 }}>
      <h2 className="hand" style={{ marginTop: 0 }}>{t('settings')}</h2>

      <div className="settings-grid">
        <div className="shop-card settings-card">
          <div className="tape" />
          <b>{isTh ? 'ธีมกระดาษ & กระดาน' : 'Sketchbook Theme & Board'}</b>
          <div className="theme-grid">
            {THEMES.map((th) => (
              <button key={th.id} className={theme === th.id ? 'on theme-btn' : 'theme-btn'} onClick={() => setTheme(th.id)}>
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
          <b>{isTh ? 'ระบบเสียงสังเคราะห์ (PaperSFX)' : 'Audio Engine (PaperSFX)'}</b>
          <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t('set_sound')}</label>
          <label><input type="checkbox" checked={uiSounds} onChange={(e) => setUiSounds(e.target.checked)} /> {isTh ? 'เสียงคลิกปุ่มและเปลี่ยนหน้า' : 'UI button & navigation clicks'}</label>
          <label>{isTh ? 'ระดับเสียงหลัก' : 'Master Volume'}: <b>{volume}%</b>
            <input type="range" min={0} max={100} step={5} value={volume} onChange={(e) => setVolume(+e.target.value)} />
          </label>
          <div className="row">
            <button onClick={() => playMove()}>{isTh ? 'เดินหมาก' : 'Move'}</button>
            <button onClick={() => playCaptureRip()}>{isTh ? 'ฉีกกระดาษ' : 'Paper Tear'}</button>
            <button onClick={() => playBurn()}>{isTh ? 'เผาไหม้' : 'Burn'}</button>
            <button onClick={() => playSniper()}><SparkIcon size={14} /> Sniper</button>
            <button onClick={() => playPaperRip()}>{isTh ? 'เช็คเมท' : 'Checkmate'}</button>
            <button onClick={() => playBrilliant()}>Brilliant</button>
          </div>
        </div>

        <div className="shop-card settings-card">
          <b>{isTh ? 'การเล่น & คัตซีนเอฟเฟกต์' : 'Gameplay & Cutscenes'}</b>
          <label><input type="checkbox" checked={premoveOn} onChange={(e) => setPremoveOn(e.target.checked)} /> {t('set_premove')}</label>
          <label><input type="checkbox" checked={autoQueen} onChange={(e) => setAutoQueen(e.target.checked)} /> {isTh ? 'โปรโมตเบี้ยเป็น Queen อัตโนมัติ (Auto-Queen)' : 'Auto-promote pawns to Queen'}</label>
          <label><input type="checkbox" checked={confirmResign} onChange={(e) => setConfirmResign(e.target.checked)} /> {isTh ? 'ถามยืนยันก่อนกดยอมแพ้ (Resign)' : 'Confirm before resigning'}</label>
          <label><input type="checkbox" checked={liveEval} onChange={(e) => setLiveEval(e.target.checked)} /> {isTh ? 'แสดงแถบประเมินพลัง (Eval Bar) ระหว่างเล่น' : 'Show Eval Bar during live match'}</label>
          <label><input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> {t('set_fx')}</label>
          <label><input type="checkbox" checked={cutscenes} onChange={(e) => setCutscenes(e.target.checked)} /> {isTh ? 'คัตซีนเช็คเมท & กินควีน/En Passant' : 'Checkmate & Special Capture Cutscenes'}</label>
          <label>
            {isTh ? 'ความเข้มข้น Canvas PaperFX' : 'Canvas PaperFX Intensity'}
            <select value={fxMode} onChange={(e) => setFxMode(e.target.value as 'full' | 'minimal' | 'off')}>
              <option value="full">{isTh ? 'จัดเต็ม (67 เอฟเฟกต์ + คัตซีน)' : 'Full (Canvas + Cutscenes)'}</option>
              <option value="minimal">{isTh ? 'มินิมอล (เน้นอ่านเกมง่าย)' : 'Minimal (Subtle Ink Only)'}</option>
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
            <button onClick={handleResetElo}><RefreshIcon size={14} /> {isTh ? 'รีเซ็ต Elo เป็น 1000?' : 'Reset Elo to 1000?'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}
