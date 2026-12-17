import { useEffect, useState } from 'react'

export type BoardTheme = 'cream' | 'blueprint' | 'washi' | 'midnight'

export const THEMES: { id: BoardTheme; name: { en: string; th: string }; light: string; dark: string }[] = [
  { id: 'cream', name: { en: 'Cream Sketchbook', th: 'กระดาษครีม' }, light: '#fbf6ea', dark: '#d9c9a6' },
  { id: 'blueprint', name: { en: 'Blueprint Draft', th: 'กระดาษเขียนแบบ' }, light: '#f3f7fc', dark: '#b8cae0' },
  { id: 'washi', name: { en: 'Matcha Washi', th: 'กระดาษวาชิชาเขียว' }, light: '#f6f8ef', dark: '#c2cfa9' },
  { id: 'midnight', name: { en: 'Midnight Ink', th: 'สมุดหมึกดำ' }, light: '#e8e0cf', dark: '#5e5347' },
]

const KEY = 'paper.theme'
const VALID: BoardTheme[] = ['cream', 'blueprint', 'washi', 'midnight']

let current: BoardTheme = (() => {
  try {
    const v = localStorage.getItem(KEY) as BoardTheme
    return VALID.includes(v) ? v : 'cream'
  } catch { return 'cream' }
})()

const apply = (t: BoardTheme) => { document.documentElement.dataset.theme = t }
apply(current)

const subs = new Set<() => void>()
export const setTheme = (t: BoardTheme) => {
  current = t
  localStorage.setItem(KEY, t)
  apply(t)
  subs.forEach((f) => f())
}

export function useTheme() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return { theme: current, setTheme }
}
