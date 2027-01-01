import { useEffect, useState } from 'react'

export type BoardTheme = 'cream' | 'ivory' | 'dusk' | 'blueprint' | 'midnight'

export const THEMES: { id: BoardTheme; name: { en: string; th: string }; light: string; dark: string }[] = [
  { id: 'cream', name: { en: 'Craftical Cream', th: 'ครีมสตูดิโอ' }, light: '#fffdf7', dark: '#d5c29f' },
  { id: 'ivory', name: { en: 'Pure Ivory', th: 'ขาวงาช้าง' }, light: '#ffffff', dark: '#c7cfd9' },
  { id: 'dusk', name: { en: 'Sage & Cream', th: 'ครีมใบชา' }, light: '#fbf6e8', dark: '#98b29e' },
  { id: 'blueprint', name: { en: 'Blueprint Draft', th: 'กระดาษเขียนแบบ' }, light: '#f4f8fd', dark: '#b3c6de' },
  { id: 'midnight', name: { en: 'Walnut Ink', th: 'หมึกวอลนัท' }, light: '#ece3d2', dark: '#6e6051' },
]

const KEY = 'paper.theme'
const VALID: BoardTheme[] = ['cream', 'ivory', 'dusk', 'blueprint', 'midnight']

let current: BoardTheme = (() => {
  try {
    const v = localStorage.getItem(KEY) as BoardTheme
    return VALID.includes(v) ? v : 'cream'
  } catch {
    return 'cream'
  }
})()

const apply = (t: BoardTheme) => {
  const root = document.documentElement
  const spec = THEMES.find((v) => v.id === t) ?? THEMES[0]
  root.dataset.theme = spec.id
  root.style.setProperty('--light', spec.light)
  root.style.setProperty('--dark', spec.dark)
}
apply(current)

const subs = new Set<() => void>()
export const setTheme = (t: BoardTheme) => {
  current = VALID.includes(t) ? t : 'cream'
  try { localStorage.setItem(KEY, current) } catch {}
  apply(current)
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
