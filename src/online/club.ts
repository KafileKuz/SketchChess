import { useEffect, useRef, useState } from 'react'

export type Color = 'w' | 'b'
export type SideChoice = 'w' | 'b' | 'r'
export type Snapshot = {
  type: 'state'
  code: string
  listed: boolean
  minutes: number
  round: number
  moves: string[]
  me: Color | 'watch'
  status: 'playing' | 'over' | 'waiting'
  left: Record<Color, number>
  turn: Color
  due: number
  now: number
  winner: Color | null
  reason: string | null
  offer: Color | null
  again: Color | null
  present: Record<Color, boolean>
  watchers: number
  names?: Record<Color, string>
}
export type RequestMode = 'create' | 'join' | 'quick' | 'watch'
export const codePattern = /^[A-HJ-NP-Z2-9]{8}$/
export const recent = 'sketch.lastRoom.v1'

export function useClub(
  mode: RequestMode,
  code: string,
  minutes: number,
  opts?: { side?: SideChoice; name?: string },
) {
  const [state, setState] = useState<Snapshot | null>(null)
  const [online, setOnline] = useState(false)
  const [fatal, setFatal] = useState('')
  const [error, setError] = useState('')
  const [chat, append] = useState<{ by: Color | 'watch'; text: string; round: number }[]>([])
  const [signal, setSignal] = useState<{ index: number; by: Color } | null>(null)
  const [pending, setPending] = useState(false)
  const socket = useRef<WebSocket | null>(null)
  const offset = useRef(0)
  const current = useRef(code)
  const sideOpt = opts?.side
  const nameOpt = opts?.name || ''

  useEffect(() => {
    const initialHash = location.hash
    let dead = false, retry = 0, attempt = 0, heartbeat = 0, received = 0, clear = 0

    function again() {
      if (dead) return
      setOnline(false)
      setPending(false)
      clearInterval(heartbeat)
      retry = window.setTimeout(connect, Math.min(12000, 650 * 2 ** Math.min(attempt++, 5)))
    }

    async function connect() {
      try {
        const session = await fetch('/api/chess/session', { method: 'POST', signal: AbortSignal.timeout(9000) })
        if (dead) return
        if (!session.ok) throw Error()
        const url = new URL('/api/chess/socket', location.href)
        url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
        const params = new URLSearchParams({
          mode: current.current ? (mode === 'watch' ? 'watch' : 'join') : mode,
          room: current.current,
          min: String(minutes),
        })
        if (mode === 'create' && sideOpt && !current.current) params.set('side', sideOpt)
        if (nameOpt.trim()) params.set('name', nameOpt.trim().slice(0, 24))
        url.search = params.toString()

        const ws = new WebSocket(url)
        socket.current = ws
        received = Date.now()
        heartbeat = window.setInterval(() => {
          if (Date.now() - received > 35000) { ws.close(); return }
          if (ws.readyState === 1) ws.send('{"type":"ping"}')
        }, 15000)

        ws.onmessage = e => {
          if (dead) return
          received = Date.now()
          const msg = JSON.parse(e.data)
          if (msg.now) offset.current = msg.now - received
          if (msg.type === 'chat') { append(old => [...old.slice(-39), msg]); return }
          if (msg.type === 'signal') {
            setSignal(msg); clearTimeout(clear); clear = window.setTimeout(() => setSignal(null), 3000)
          } else if (msg.type === 'state') {
            attempt = 0
            setOnline(true); setPending(false); setError('')
            current.current = msg.code
            const route = '#/online?room=' + msg.code + (mode === 'watch' ? '&watch=1' : '')
            if (!code && location.hash === initialHash) history.replaceState(null, '', route)
            try { if (msg.me !== 'watch') localStorage.setItem(recent, msg.code) } catch { /* cookies still retain the seat */ }
            setState(msg)
          } else if (msg.type === 'error') { setPending(false); setError(msg.error) }
        }

        ws.onclose = e => {
          if (dead) return
          clearInterval(heartbeat)
          if (e.code === 4004 || e.code === 4008) {
            setOnline(false); setFatal(e.reason || 'missing')
            try { if (localStorage.getItem(recent) === current.current) localStorage.removeItem(recent) } catch {}
          } else again()
        }
      } catch { again() }
    }

    const initial = window.setTimeout(connect, 0)
    const wake = () => { if (!document.hidden && Date.now() - received > 35000) socket.current?.close() }
    addEventListener('online', wake); document.addEventListener('visibilitychange', wake)
    return () => {
      dead = true
      removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake)
      clearTimeout(initial); clearTimeout(clear); clearTimeout(retry); clearInterval(heartbeat)
      socket.current?.close()
    }
  }, [mode, code, minutes, sideOpt, nameOpt])

  function send(type: string, extra: Record<string, unknown> = {}) {
    if (!online || !state || socket.current?.readyState !== 1 || pending) return false
    if (type === 'move') setPending(true)
    socket.current.send(JSON.stringify({ type, ply: state.moves.length, round: state.round, ...extra }))
    return true
  }

  return { state, online, pending, fatal, error, signal, send, offset, chat }
}
