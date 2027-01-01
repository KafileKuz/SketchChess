import { Chess } from 'chess.js'

const hour = 3600_000
export const other = side => side === 'w' ? 'b' : 'w'
export const hostOf = room => room.w || room.b
export const seat = (room, id) => room.w === id ? 'w' : room.b === id ? 'b' : 'watch'

export function newRoom(code, id, minutes, listed, now, side = 'w', name = '') {
  const hostSide = side === 'b' ? 'b' : 'w'
  return {
    code,
    w: hostSide === 'w' ? id : null,
    b: hostSide === 'b' ? id : null,
    names: {
      w: hostSide === 'w' ? name : '',
      b: hostSide === 'b' ? name : '',
    },
    listed,
    minutes,
    round: 1,
    moves: [],
    turn: 'w',
    left: { w: minutes * 60000, b: minutes * 60000 },
    since: now,
    due: now + 15 * 60000,
    status: 'waiting',
    winner: null,
    reason: null,
    offer: null,
    again: null,
  }
}

export function join(room, id, now, name = '') {
  if (room.status !== 'waiting' || room.w === id || room.b === id || room.due <= now) return false
  const guestSide = room.w ? 'b' : 'w'
  room[guestSide] = id
  if (!room.names) room.names = { w: '', b: '' }
  if (name) room.names[guestSide] = name
  room.status = 'playing'
  room.since = now
  room.due = now + (room.minutes ? room.left.w : 24 * hour)
  return true
}

function end(r, winner, reason, now) {
  if (r.minutes) r.left[r.turn] = Math.max(0, r.due - now)
  Object.assign(r, { status: 'over', winner, reason, offer: null, due: now + 6 * hour })
}

export function board(r) {
  const g = new Chess()
  for (const move of r.moves) g.move(move, { strict: true })
  return g
}

export function expire(r, now) {
  if (now < r.due) return false
  if (r.status === 'playing' && r.minutes) {
    const opponent = other(r.turn)
    const pieces = board(r).board().flat().filter(p => p?.color === opponent && p.type !== 'k')
    end(r, pieces.length ? opponent : null, 'time', now)
    return true
  }
  return 'remove'
}

export function act(r, id, m, now) {
  const side = seat(r, id)
  if (side === 'watch' || m.round !== r.round || m.ply !== r.moves.length || now >= r.due) return 'stale'
  if (m.type === 'again' && r.status === 'over') {
    if (!r.again || r.again === side) r.again = side
    else {
      const prevNames = r.names || { w: '', b: '' }
      const next = newRoom(r.code, r.b, r.minutes, r.listed, now, 'w', prevNames.b)
      next.round = r.round + 1
      join(next, r.w, now, prevNames.w)
      Object.assign(r, next)
    }
    return
  }
  if (r.status !== 'playing') return 'inactive'
  if (m.type === 'resign') return end(r, other(side), 'resign', now)
  if (m.type === 'draw') {
    if (r.offer === other(side)) return end(r, null, 'agreed', now)
    r.offer = side
    return
  }
  if (m.type === 'decline') { r.offer = null; return }
  if (m.type !== 'move' || side !== r.turn) return 'turn'
  if (typeof m.uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.uci)) return 'illegal'
  const g = board(r)
  const from = m.uci.slice(0, 2), to = m.uci.slice(2, 4), promotion = m.uci[4]
  if (!!promotion !== (g.get(from)?.type === 'p' && /[18]$/.test(to))) return 'illegal'
  let mv
  try { mv = g.move({ from, to, promotion }) } catch { return 'illegal' }
  r.preview = g.fen().split(' ')[0]
  r.moves.push(mv.san)
  if (r.offer !== side) r.offer = null
  if (g.isCheckmate()) return end(r, side, 'mate', now)
  if (g.isDraw() || r.moves.length >= 600) {
    return end(r, null, g.isStalemate() ? 'stalemate' : g.isThreefoldRepetition() ? 'repeat' : g.isInsufficientMaterial() ? 'material' : g.isDraw() ? 'fifty' : 'limit', now)
  }
  if (r.minutes) r.left[side] = r.due - now
  r.turn = other(side)
  r.since = now
  r.due = now + (r.minutes ? r.left[r.turn] : 24 * hour)
}
