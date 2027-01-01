import { DurableObject } from 'cloudflare:workers'
import { newRoom, join, seat, hostOf, act, expire } from './rules.mjs'

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const fail = (status, error) => Response.json({ error }, { status, headers })
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join('')
const valid = /^[A-Z2-9]{8}$/
const validMinutes = [0, 1, 3, 5, 10, 15]
const local = h => h === 'localhost' || h === '127.0.0.1'
const cleanName = raw => typeof raw === 'string'
  ? raw.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/https?:\S+|www\.\S+|@\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 24)
  : ''

export default {
  async fetch(req, env) {
    const u = new URL(req.url)
    if (['/craft/start', '/craft/callback', '/api/session', '/api/player'].includes(u.pathname)) {
      if (!env.IDENTITY || u.origin !== 'https://sketchchess.crafticalstudio.com') return fail(503, 'identity')
      if (req.method !== 'GET' && !(u.pathname === '/api/player' && req.method === 'POST')) return fail(405, 'method')
      return env.IDENTITY.fetch(req)
    }
    if (!u.pathname.startsWith('/api/chess/')) return env.ASSETS.fetch(req)
    const secure = !local(u.hostname)
    if (secure && (u.hostname !== 'sketchchess.crafticalstudio.com' || u.protocol !== 'https:')) return fail(403, 'host')
    const lobby = env.CLUB.getByName('atelier-v1')
    if (u.pathname === '/api/chess/live' && req.method === 'GET') return lobby.fetch('https://club/live')
    if (u.pathname === '/api/chess/lobby' && req.method === 'GET') return lobby.fetch('https://club/lobby')
    if (req.headers.get('Origin') !== u.origin) return fail(403, 'origin')
    const cookie = secure ? '__Host-sketchseat' : 'sketchseat'
    const id = req.headers.get('Cookie')?.split(/;\s*/).find(x => x.startsWith(cookie + '='))?.slice(cookie.length + 1)
    const known = !!id && /^[A-Z2-9]{48}$/.test(id)
    if (u.pathname === '/api/chess/session' && req.method === 'POST') {
      const h = new Headers(headers)
      if (!known) h.set('Set-Cookie', cookie + '=' + random(48) + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000' + (secure ? '; Secure' : ''))
      return new Response(null, { status: 204, headers: h })
    }
    if (!known) return fail(401, 'cookies')
    if (u.pathname !== '/api/chess/socket' || req.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return fail(400, 'upgrade')
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id))
    const player = Array.from(new Uint8Array(digest), v => v.toString(16).padStart(2, '0')).join('')
    const h = new Headers(req.headers)
    h.delete('Cookie')
    h.set('X-Player', player)
    return lobby.fetch(new Request(req, { headers: h }))
  },
}

// One SQLite-backed coordinator serializes seat allocation and legal moves.
// No await inside a read/validate/write sequence. Socket tags survive hibernation.
export class ChessClub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.run('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, state TEXT, due INTEGER, pool INTEGER, white TEXT, black TEXT, touched INTEGER)')
    this.run('CREATE INDEX IF NOT EXISTS wake ON rooms(due)')
    this.run('CREATE INDEX IF NOT EXISTS queue ON rooms(pool,touched)')
    this.run('CREATE INDEX IF NOT EXISTS hosts ON rooms(white)')
    this.run('CREATE INDEX IF NOT EXISTS guests ON rooms(black)')
    this.next = 0
    this.rates = new Map()
  }
  run(q, ...args) { return this.sql.exec(q, ...args).toArray() }
  read(code) { const row = this.run('SELECT state FROM rooms WHERE code=?', code)[0]; return row ? JSON.parse(row.state) : null }
  sockets(code) { return this.ctx.getWebSockets(code).filter(s => s.readyState === 1) }
  save(r) {
    const pool = !r.listed || r.status === 'over' ? -1 : r.status === 'playing' ? -2 : r.minutes
    this.run('INSERT OR REPLACE INTO rooms VALUES(?,?,?,?,?,?,?)', r.code, JSON.stringify(r), r.due, pool, r.w, r.b, Date.now())
    if (!this.next || r.due < this.next) this.schedule()
  }
  schedule() {
    this.next = this.run('SELECT min(due) as at FROM rooms')[0].at || 0
    if (this.next) this.ctx.waitUntil(this.ctx.storage.setAlarm(this.next))
  }
  remove(code) {
    this.run('DELETE FROM rooms WHERE code=?', code)
    for (const ws of this.sockets(code)) ws.close(4004, 'expired')
  }
  alarm() {
    const now = Date.now()
    for (const row of this.run('SELECT state FROM rooms WHERE due<=? LIMIT 64', now)) {
      const r = JSON.parse(row.state)
      if (expire(r, now) === 'remove') this.remove(r.code)
      else { this.save(r); this.broadcast(r) }
    }
    this.schedule()
  }
  broadcast(r) {
    const { w, b, ...state } = r
    const all = this.sockets(r.code).map(ws => ({ ws, ...ws.deserializeAttachment() }))
    const present = { w: !!w && all.some(p => p.id === w), b: !!b && all.some(p => p.id === b) }
    const watchers = all.filter(p => seat(r, p.id) === 'watch').length
    for (const { ws, id } of all) {
      try { ws.send(JSON.stringify({ type: 'state', ...state, names: r.names || { w: '', b: '' }, me: seat(r, id), present, watchers, now: Date.now() })) } catch {}
    }
  }
  liveList(now, limit = 12) {
    return this.run('SELECT state FROM rooms WHERE pool=-2 AND due>? ORDER BY touched DESC LIMIT ?', now, limit).map(row => {
      const r = JSON.parse(row.state)
      return { code: r.code, minutes: r.minutes, fen: r.preview, ply: r.moves.length, last: r.moves.at(-1), turn: r.turn, names: r.names || { w: '', b: '' } }
    })
  }
  fetch(req) {
    const u = new URL(req.url), now = Date.now()
    if (u.pathname === '/live') {
      return Response.json(this.liveList(now, 12), { headers })
    }
    if (u.pathname === '/lobby') {
      const waiting = this.run('SELECT state FROM rooms WHERE pool>=0 AND due>? ORDER BY touched DESC LIMIT 16', now)
        .map(row => JSON.parse(row.state))
        .filter(r => {
          const host = hostOf(r)
          return host && this.sockets(r.code).some(s => s.deserializeAttachment().id === host)
        })
        .map(r => ({ code: r.code, minutes: r.minutes, hostName: r.names?.w || r.names?.b || '', since: r.since }))
      return Response.json({ waiting, live: this.liveList(now, 8) }, { headers })
    }
    const q = u.searchParams, id = req.headers.get('X-Player'), mode = q.get('mode')
    const min = Number(q.get('min')), code = q.get('room') || ''
    const name = cleanName(q.get('name'))
    const rawSide = q.get('side')
    const hostSide = mode === 'create'
      ? (rawSide === 'b' ? 'b' : rawSide === 'r' ? ((crypto.getRandomValues(new Uint8Array(1))[0] & 1) ? 'b' : 'w') : 'w')
      : 'w'
    const pair = new WebSocketPair(), [client, ws] = Object.values(pair)
    const upgrade = () => new Response(null, { status: 101, webSocket: client })
    const deny = reason => { ws.accept(); ws.close(4004, reason); return upgrade() }
    const ip = req.headers.get('CF-Connecting-IP') || 'local'
    if (this.rates.size > 4096) this.rates.clear()
    const limit = this.rates.get(ip)
    if (!limit || now >= limit.until) this.rates.set(ip, { until: now + 60000, count: 1 })
    else if (++limit.count > 90) return deny('busy')
    let r, dirty = false
    if (mode === 'create' || mode === 'quick') {
      if (!validMinutes.includes(min)) return deny('invalid')
      // Resume a waiting seat if the first handshake was lost.
      const my = this.run('SELECT state FROM rooms WHERE (white=? OR black=?) AND due>? ORDER BY touched DESC LIMIT 32', id, id, now)
        .map(x => JSON.parse(x.state))
        .filter(x => x.status !== 'over')
      r = my.find(x => x.status === 'waiting' && x.listed === (mode === 'quick') && x.minutes === min)
      if (!r && my.length >= 6) return deny('busy')
      if (!r && mode === 'quick') {
        const waiting = this.run('SELECT state FROM rooms WHERE pool=? AND due>? ORDER BY touched ASC LIMIT 64', min, now)
        for (const row of waiting) {
          const candidate = JSON.parse(row.state)
          if (candidate.w === id || candidate.b === id) continue
          const host = hostOf(candidate)
          if (host && this.sockets(candidate.code).some(s => s.deserializeAttachment().id === host)) {
            r = candidate; join(r, id, now, name); dirty = true; break
          }
        }
      }
      if (!r) {
        let key = random(8)
        while (this.read(key)) key = random(8)
        r = newRoom(key, id, min, mode === 'quick', now, hostSide, name)
        dirty = true
      }
    } else {
      if (!valid.test(code)) return deny('missing')
      r = this.read(code)
      if (!r) return deny('missing')
      const expired = expire(r, now)
      if (expired === 'remove') { this.remove(code); return deny('expired') }
      dirty = !!expired
      if (r.status === 'waiting' && r.w !== id && r.b !== id) {
        if (mode !== 'join') return deny('missing')
        const host = hostOf(r)
        if (!host || !this.sockets(r.code).some(s => s.deserializeAttachment().id === host)) return deny('away')
        dirty = join(r, id, now, name) || dirty
      }
    }
    const mySeat = seat(r, id)
    if (name && (mySeat === 'w' || mySeat === 'b')) {
      const prevNames = r.names || { w: '', b: '' }
      if (prevNames[mySeat] !== name) {
        r.names = { ...prevNames, [mySeat]: name }
        dirty = true
      }
    }
    const peers = this.sockets(r.code)
    if (peers.length >= 66 && mySeat === 'watch') return deny('busy')
    if (peers.filter(s => s.deserializeAttachment().id === id).length >= 4) return deny('busy')
    this.ctx.acceptWebSocket(ws, [r.code])
    ws.serializeAttachment({ id, code: r.code, start: now, count: 0, lastSignal: 0 })
    if (dirty) this.save(r)
    this.broadcast(r)
    return upgrade()
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 1024) return ws.close(1009, 'size')
    const a = ws.deserializeAttachment(), now = Date.now()
    if (now - a.start >= 3000) { a.start = now; a.count = 0 }
    if (++a.count > 24) return ws.close(4008, 'busy')
    ws.serializeAttachment(a)
    let m
    try { m = JSON.parse(raw) } catch { return }
    if (!m || typeof m.type !== 'string') return
    const r = this.read(a.code)
    if (!r) return ws.close(4004, 'expired')
    const expired = expire(r, now)
    if (expired === 'remove') return this.remove(a.code)
    if (expired) { this.save(r); this.broadcast(r); return }
    if (m.type === 'ping') return ws.send(JSON.stringify({ type: 'pong', now }))
    if (m.type === 'cancel' && r.status === 'waiting' && (r.w === a.id || r.b === a.id)) return this.remove(r.code)
    if (m.type === 'chat') {
      if (typeof m.text !== 'string' || m.round !== r.round || r.status === 'waiting' || now - (a.lastChat || 0) < 1600) return
      const text = m.text.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim()
      if (!text || text.length > 140 || /https?:|www\.|@/i.test(text)) return
      a.lastChat = now
      ws.serializeAttachment(a)
      const by = seat(r, a.id)
      const packet = JSON.stringify({ type: 'chat', text, by, round: r.round })
      for (const peer of this.sockets(r.code)) {
        const recipient = seat(r, peer.deserializeAttachment().id)
        if ((by === 'watch') !== (recipient === 'watch')) continue
        try { peer.send(packet) } catch {}
      }
      return
    }
    if (m.type === 'signal') {
      if (seat(r, a.id) === 'watch' || now - a.lastSignal < 2000 || ![0, 1, 2, 3].includes(m.index)) return
      a.lastSignal = now; ws.serializeAttachment(a)
      for (const client of this.sockets(r.code)) client.send(JSON.stringify({ type: 'signal', index: m.index, by: seat(r, a.id) }))
      return
    }
    const error = act(r, a.id, m, now)
    if (error) { ws.send(JSON.stringify({ type: 'error', error })); return }
    this.save(r)
    this.broadcast(r)
  }
  webSocketClose(ws) {
    if (ws.readyState === 2) ws.close(1000, 'bye')
    const a = ws.deserializeAttachment()
    if (!a) return
    const r = this.read(a.code)
    if (r) this.broadcast(r)
  }
  webSocketError(ws) { this.webSocketClose(ws) }
}
