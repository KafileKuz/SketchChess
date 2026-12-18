import { Piece } from '../chess/pieces'
import { useLang } from '../i18n'

export function KuzAwakenCutscene() {
  const { lang } = useLang()
  const isTh = lang === 'th'

  return (
    <div className="kuz-cutscene" aria-hidden>
      <div className="cut-halftone" />
      <div className="kuz-prism-beam" />
      <div className="cut-speedlines" />
      <div className="kuz-band">
        <div className="kuz-icon-wrap">
          <svg className="kuz-sacred-ring" viewBox="0 0 140 140" width="136" height="136">
            <circle cx="70" cy="70" r="62" fill="none" stroke="url(#prismatic-grad)" strokeWidth="2.5" strokeDasharray="8 6" />
            <circle cx="70" cy="70" r="50" fill="none" stroke="#ffd166" strokeWidth="1.5" strokeDasharray="24 8 4 8" />
            <polygon points="70,8 124,102 16,102" fill="none" stroke="#4cc9f0" strokeWidth="1.3" opacity=".7" />
            <polygon points="70,132 16,38 124,38" fill="none" stroke="#ff5f87" strokeWidth="1.3" opacity=".6" />
          </svg>
          <div className="kuz-piece-core">
            <Piece code="bk" size={92} />
          </div>
        </div>
        <div className="cut-text">
          <div className="kuz-eyebrow">
            {isTh ? 'KAFILE ถอดหน้ากาก • โหมดลับ CRAFTICAL STUDIO' : 'KAFILE SHATTERS THE MASK · SECRET BOSS PROTOCOL'}
          </div>
          <div className="kuz-big">KUZ HAS AWAKENED!</div>
          <div className="cut-sub">
            {isTh
              ? 'รีเซ็ตกระดานใหม่ · คุณได้เล่นฝ่ายขาว · โค่น Kuz เพื่อรับ Lifetime Premium ฟรีตลอดบัญชี!'
              : 'BOARD RESET · OPPONENT PLAYS WHITE · DEFEAT KUZ FOR LIFETIME PREMIUM!'}
          </div>
        </div>
        <div className="kuz-seal">BOSS</div>
      </div>
    </div>
  )
}
