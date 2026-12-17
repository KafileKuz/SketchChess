import { Piece } from '../chess/pieces'
import { useLang } from '../i18n'

export function KuzAwakenCutscene() {
  const { lang } = useLang()
  const isTh = lang === 'th'

  return (
    <div className="kuz-cutscene" aria-hidden>
      <div className="kuz-prism-beam" />
      <div className="kuz-band">
        <div className="kuz-icon-wrap">
          <Piece code="bk" size={92} />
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
      </div>
    </div>
  )
}
