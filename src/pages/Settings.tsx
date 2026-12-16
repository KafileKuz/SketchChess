import { useEffect, useState } from 'react'
import { settings } from '../game/useBoardGame'
import { LANGS, useLang, type Lang } from '../i18n'
import { playBrilliant, playPaperRip } from '../game/sound'
import { GlobeIcon, SparkIcon } from '../components/Icons'

export default function Settings() {
  const { lang, setLang, t } = useLang()
  const [premoveOn, setPremoveOn] = useState(settings.get('premove', true))
  const [coach, setCoach] = useState(settings.get('coach', true))
  const [effects, setEffects] = useState(settings.get('effects', true))
  const [sound, setSound] = useState(settings.get('sound', true))
  const [animMs, setAnimMs] = useState(settings.get('anim', 220))

  useEffect(() => {
    settings.set('premove', premoveOn)
    settings.set('coach', coach)
    settings.set('effects', effects)
    settings.set('sound', sound)
    settings.set('anim', animMs)
  }, [premoveOn, coach, effects, sound, animMs])

  return (
    <div className="page" style={{ maxWidth: 660 }}>
      <h2 className="hand" style={{ marginTop: 0 }}>{t('settings')}</h2>

      <div className="shop-card" style={{ gap: 14 }}>
        <label>
          <b><GlobeIcon size={16} /> {lang === 'th' ? 'ภาษา (Language)' : 'Language'}</b>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} style={{ marginTop: 6 }}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </label>

        <label><input type="checkbox" checked={premoveOn} onChange={(e) => setPremoveOn(e.target.checked)} /> {t('set_premove')}</label>
        <label><input type="checkbox" checked={coach} onChange={(e) => setCoach(e.target.checked)} /> {t('set_coach')}</label>
        <label><input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> {t('set_fx')}</label>
        <label><input type="checkbox" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t('set_sound')}</label>

        <label>{t('set_anim')}: <b>{animMs}ms</b>
          <input type="range" min={80} max={600} step={20} value={animMs} onChange={(e) => setAnimMs(+e.target.value)} />
        </label>

        <div className="row">
          <button onClick={() => playPaperRip()}><SparkIcon size={14} /> {lang === 'th' ? 'ทดสอบเสียงฉีกกระดาษ' : 'Test Paper-Rip Sound'}</button>
          <button onClick={() => playBrilliant()}><SparkIcon size={14} /> {lang === 'th' ? 'ทดสอบเสียง Brilliant' : 'Test Brilliant Chime'}</button>
        </div>
      </div>
    </div>
  )
}
