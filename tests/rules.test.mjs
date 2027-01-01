import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newRoom, join, act, expire, seat, hostOf, board } from '../server/rules.mjs'

function start(minutes = 3) {
  const r = newRoom('ABCDEFGH', 'A', minutes, false, 0)
  assert.equal(join(r, 'A', 5), false)
  assert.ok(join(r, 'B', 100))
  assert.equal(join(r, 'C', 120), false)
  return r
}
function send(r, id, type, uci, now = 1000) {
  return act(r, id, { type, uci, round: r.round, ply: r.moves.length }, now)
}
function play(r, line) {
  let t = 2000
  for (const u of line.split(' ')) assert.equal(send(r, r[r.turn], 'move', u, t += 300), undefined, u)
}

test('bound seats, wrong turn, illegal, stale and malformed moves', () => {
  const r = start()
  assert.equal(seat(r, 'C'), 'watch')
  assert.equal(send(r, 'C', 'move', 'e2e4'), 'stale')
  assert.equal(send(r, 'B', 'move', 'e7e5'), 'turn')
  for (const m of ['a1a8', 'e2e4q', 'xxxx', null, []]) assert.equal(send(r, 'A', 'move', m), 'illegal')
  assert.equal(r.moves.length, 0)
  assert.equal(send(r, 'A', 'move', 'e2e4'), undefined)
  assert.equal(act(r, 'B', { type: 'move', uci: 'e7e5', ply: 0, round: 1 }, 1050), 'stale')
  assert.equal(r.left.w, 179100)
  assert.equal(r.due, 181000)
})

test('mate and two-sided rematch swaps seats and names', () => {
  const r = newRoom('NAMES123', 'A', 3, false, 0, 'w', 'Alice')
  assert.ok(join(r, 'B', 100, 'Bob'))
  assert.deepEqual(r.names, { w: 'Alice', b: 'Bob' })
  play(r, 'f2f3 e7e5 g2g4 d8h4')
  assert.equal(r.reason, 'mate'); assert.equal(r.winner, 'b')
  assert.equal(send(r, 'A', 'move', 'e2e4'), 'inactive')
  send(r, 'A', 'again'); send(r, 'A', 'again'); assert.equal(r.round, 1)
  send(r, 'B', 'again')
  assert.equal(r.w, 'B')
  assert.deepEqual(r.names, { w: 'Bob', b: 'Alice' })
  assert.equal(r.round, 2)
  assert.deepEqual(r.moves, [])
})

test('host can choose Black seat and guest gets White', () => {
  const r = newRoom('BLACK234', 'Host', 1, false, 0, 'b', 'Kafile')
  assert.equal(r.w, null)
  assert.equal(r.b, 'Host')
  assert.equal(hostOf(r), 'Host')
  assert.equal(r.left.w, 60000)
  assert.equal(join(r, 'Host', 10), false)
  assert.ok(join(r, 'Guest', 50, 'Ryu'))
  assert.equal(r.w, 'Guest')
  assert.deepEqual(r.names, { w: 'Ryu', b: 'Kafile' })
  assert.equal(send(r, 'Host', 'move', 'e2e4'), 'turn')
  assert.equal(send(r, 'Guest', 'move', 'e2e4'), undefined)
  assert.equal(r.moves[0], 'e4')
})

test('1 and 15 minute clocks initialize properly', () => {
  const bullet = newRoom('BULT2345', 'A', 1, true, 0)
  assert.equal(bullet.left.w, 60000)
  assert.equal(bullet.left.b, 60000)
  const rapid = newRoom('RAPD2345', 'A', 15, true, 0)
  assert.equal(rapid.left.w, 900000)
  assert.equal(rapid.left.b, 900000)
})

test('draw, timeout, resignation and expiry', () => {
  const r = start()
  assert.equal(expire(r, r.due - 1), false)
  assert.equal(expire(r, r.due), true)
  assert.equal(r.winner, 'b'); assert.equal(r.reason, 'time')
  assert.equal(expire(r, r.due), 'remove')
  const s = start(0)
  send(s, 'A', 'draw'); send(s, 'B', 'draw')
  assert.equal(s.reason, 'agreed')
  const z = start(); send(z, 'B', 'resign'); assert.equal(z.winner, 'w')
})

test('history, castling, en passant, underpromotion and repetition', () => {
  const r = start()
  play(r, 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 e1g1')
  assert.equal(board(r).get('f1').type, 'r')
  const s = start()
  play(s, 'e2e4 a7a6 e4e5 d7d5 e5d6')
  assert.equal(board(s).get('d5'), undefined)
  const p = start()
  play(p, 'a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8n')
  assert.equal(board(p).get('a8').type, 'n')
  const z = start()
  play(z, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')
  assert.equal(z.reason, 'repeat')
})
