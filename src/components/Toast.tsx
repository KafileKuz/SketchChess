import { useEffect, useState } from 'react'

const listeners = new Set<(msg: string) => void>()

export function showToast(msg: string) {
  listeners.forEach((fn) => fn(msg))
}

export function ToastHost() {
  const [msg, setMsg] = useState('')
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let t = 0
    const handler = (m: string) => {
      setMsg(m)
      setVisible(true)
      clearTimeout(t)
      t = window.setTimeout(() => setVisible(false), 2200)
    }
    listeners.add(handler)
    return () => {
      listeners.delete(handler)
      clearTimeout(t)
    }
  }, [])

  return <div className={`toast ${visible ? 'show' : ''}`} role="status" aria-live="polite">{msg}</div>
}
