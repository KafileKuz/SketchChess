import { useState } from 'react'
import { useSocial } from '../store/social'
import { useAuth } from '../store/auth'
import { submitReport } from '../store/anticheat'
import { showToast } from './Toast'
import { playClick } from '../game/sound'
import { useLang } from '../i18n'
import { FlagIcon } from './Icons'

const QUICK_CHATS = ['GL HF!', 'Nice move!', 'THE ROOOOK!', 'GG!']

export function ChatPanel({ channelId, title, compact = false }: { channelId: string; title?: string; compact?: boolean }) {
  const { lang } = useLang()
  const isTh = lang === 'th'
  const { user } = useAuth()
  const social = useSocial()
  const [text, setText] = useState('')
  const msgs = social.getMessages(channelId)
  const myName = user?.name || 'You'

  const send = (body: string) => {
    if (!body.trim()) return
    social.sendMessage(channelId, myName, body)
    playClick()
    setText('')
  }

  return (
    <div className="chat-panel" style={compact ? { padding: 10 } : undefined}>
      {title && <div className="chat-head"><b>{title}</b></div>}
      <div className="chat-list">
        {msgs.length === 0 ? (
          <div className="hint" style={{ padding: '12px 4px', textAlign: 'center' }}>
            {isTh ? 'ยังไม่มีข้อความ — ทักทายได้เลย!' : 'No messages yet — say hello!'}
          </div>
        ) : (
          msgs.map((m) => (
            <div key={m.id} className={`chat-msg ${m.isMe ? 'me' : ''}`}>
              <div className="chat-meta">
                <b>{m.sender}</b>
                {!m.isMe && (
                  <button
                    className="chat-rep"
                    title={isTh ? 'รายงานแชต' : 'Report chat'}
                    onClick={() => {
                      submitReport(m.sender, 'chat', m.text)
                      showToast(isTh ? `รายงานข้อความของ ${m.sender} แล้ว` : `Reported chat from ${m.sender}`)
                    }}
                  >
                    <FlagIcon size={10} />
                  </button>
                )}
              </div>
              <span>{m.text}</span>
            </div>
          ))
        )}
      </div>

      <div className="chat-chips">
        {QUICK_CHATS.map((q) => (
          <button key={q} type="button" onClick={() => send(q)}>{q}</button>
        ))}
      </div>

      <form className="row" onSubmit={(e) => { e.preventDefault(); send(text) }}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={isTh ? 'พิมพ์ข้อความ…' : 'Type a message…'}
          maxLength={140}
        />
        <button className="on" type="submit" style={{ flex: 'none' }}>{isTh ? 'ส่ง' : 'Send'}</button>
      </form>
    </div>
  )
}
