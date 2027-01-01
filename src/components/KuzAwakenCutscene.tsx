import { useLang } from '../i18n'
export function KuzAwakenCutscene(){
  const { lang } = useLang()
  return <div className="ink-seal" role="status">◇　DEV KUZ　·　{lang==='th'?'เดินฝ่ายดำ':'Black'}</div>
}
