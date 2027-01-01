import { craftHref } from '../store/auth'
import { useLang } from '../i18n'
import { CloseIcon, UserIcon } from './Icons'

export function AuthModal({ onClose }: { onClose: () => void }) {
  const { lang } = useLang()
  const isTh = lang === 'th'
  return (
    <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="identity-card" role="dialog" aria-label="CraftID" style={{ position: 'relative' }}>
        <button type="button" className="torn-close" aria-label={isTh ? 'ปิด' : 'Close'} onClick={onClose}>
          <CloseIcon size={18} />
        </button>
        <h1>{isTh ? 'เข้าสู่ระบบด้วย CraftID' : 'Sign in with CraftID'}</h1>
        <p>{isTh ? 'ใช้บัญชี Craftical Studio เพื่อซิงก์ข้อมูลข้ามอุปกรณ์' : 'Use your Craftical Studio account to sync progress across devices.'}</p>
        <a className="identity-action btn-accent" href={craftHref()}>
          <UserIcon size={17} /> {isTh ? 'เข้าสู่ระบบด้วย CraftID' : 'Continue with CraftID'}
        </a>
      </div>
    </div>
  )
}
