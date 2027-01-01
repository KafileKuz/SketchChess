import { useEffect, useState } from 'react'

export type Route =
  | 'home' | 'bot' | 'local' | 'puzzle' | 'analysis'
  | 'online' | 'live' | 'learn' | 'shop' | 'leaderboard' | 'login' | 'signup'
  | 'profile' | 'premium' | 'settings'
export const go = (r: Route, q = '') => { location.hash = '/' + r + (q ? '?' + q : '') }
export function useRoute(): [Route, URLSearchParams] {
  const parse = (): [Route, URLSearchParams] => {
    if(!/^#\/(login|signup)/.test(location.hash))sessionStorage.setItem('craft.return', location.pathname+location.search+location.hash)
    const [p, q] = location.hash.replace(/^#\/?/, '').split('?')
    const pages: Route[] = ['home','bot','local','puzzle','analysis','online','live','learn','shop','leaderboard','login','signup','profile','premium','settings']
    if (p && !pages.includes(p as Route)) {
      history.replaceState(null,'',location.pathname+location.search+'#/home')
      return ['home',new URLSearchParams()]
    }
    return [(p||'home') as Route,new URLSearchParams(q)]
  }
  const [r, setR] = useState(parse)
  useEffect(() => { const f = () => { setR(parse()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}

