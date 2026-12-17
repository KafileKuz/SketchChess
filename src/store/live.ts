import { useEffect, useState } from 'react'
import { Chess } from 'chess.js'
import type { TitleCode } from './badges'

export interface LiveStream {
  id: string
  title: string
  hostName: string
  hostTitle: TitleCode | null
  hostElo: number
  oppName: string
  oppTitle: TitleCode | null
  oppElo: number
  viewers: number
  moves: string[]
  ply: number
  isMine?: boolean
  spectators: { name: string; elo: number; title: TitleCode | null; inQueue: boolean }[]
}

export interface StageInvite {
  id: string
  fromName: string
  fromTitle: TitleCode | null
  toName: string
  roomCode: string
  ts: number
}

const STREAM_LINES: string[][] = [
  // IM GothamDraft vs GM NakamuraInk (Pirc / Top-level sharp sacrificial attack)
  'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 Nge2 Nbd7 Bh6 Bxh6 Qxh6 Bb7 a3 e5 O-O-O Qe7 Kb1 a6 Nc1 O-O-O Nb3 exd4 Rxd4 c5 Rd1 Nb6 g3 Kb8 Na5 Ba8 Bh3 d5 Qf4+ Ka7'.split(' '),
  // CT BotezCanvas vs FM SiamCheckmate (Opera Attack classic)
  'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' '),
]

const INITIAL_STREAMS: LiveStream[] = [
  {
    id: 'gotham-main',
    title: 'GothamDraft · Top-Server Blitz Arena',
    hostName: 'GothamDraft',
    hostTitle: 'IM',
    hostElo: 2640,
    oppName: 'NakamuraInk',
    oppTitle: 'GM',
    oppElo: 2890,
    viewers: 1420,
    moves: STREAM_LINES[0],
    ply: 14,
    spectators: [
      { name: 'SeoulTactician', elo: 1680, title: null, inQueue: true },
      { name: 'BanglamphuInk', elo: 2145, title: 'NM', inQueue: true },
      { name: 'PencilOpening', elo: 1210, title: null, inQueue: false },
    ],
  },
  {
    id: 'botez-creator',
    title: 'BotezCanvas · Viewer Challenges (CT)',
    hostName: 'BotezCanvas',
    hostTitle: 'CT',
    hostElo: 2380,
    oppName: 'SiamCheckmate',
    oppTitle: 'FM',
    oppElo: 2345,
    viewers: 684,
    moves: STREAM_LINES[1],
    ply: 10,
    spectators: [
      { name: 'ShogiCross', elo: 1940, title: 'CM', inQueue: true },
      { name: 'PencilOpening', elo: 1210, title: null, inQueue: true },
    ],
  },
]

let streams: LiveStream[] = INITIAL_STREAMS
let activeInvite: StageInvite | null = null
let activeId = 'gotham-main'

const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

// Advance featured live streams every 3.5 seconds so the Home & Live boards feel genuinely alive
setInterval(() => {
  streams = streams.map((st) => {
    if (st.isMine) return st
    const nextPly = st.ply >= st.moves.length ? 4 : st.ply + 1
    return { ...st, ply: nextPly }
  })
  notify()
}, 3500)

export function streamFenAt(st: LiveStream): { fen: string; lastMove: [string, string] | null } {
  const g = new Chess()
  let last: [string, string] | null = null
  for (let i = 0; i < Math.min(st.ply, st.moves.length); i++) {
    try {
      const mv = g.move(st.moves[i])
      if (!mv) break
      last = [mv.from, mv.to]
    } catch {
      break
    }
  }
  return { fen: g.fen(), lastMove: last }
}

export function startMyBroadcast(opts: { hostName: string; hostTitle: TitleCode | null; hostElo: number; title: string }) {
  const id = 'live-mine'
  const existing = streams.find((s) => s.id === id)
  const fresh: LiveStream = {
    id,
    title: opts.title || `${opts.hostName} · Live Challenge Stage`,
    hostName: opts.hostName,
    hostTitle: opts.hostTitle,
    hostElo: opts.hostElo,
    oppName: existing?.oppName ?? 'Open Challenger Seat',
    oppTitle: null,
    oppElo: 2050,
    viewers: 38,
    moves: STREAM_LINES[0],
    ply: 6,
    isMine: true,
    spectators: [
      { name: 'GothamDraft', elo: 2640, title: 'IM', inQueue: true },
      { name: 'SiamCheckmate', elo: 2345, title: 'FM', inQueue: true },
      { name: 'SeoulTactician', elo: 1680, title: null, inQueue: true },
    ],
  }
  streams = [fresh, ...streams.filter((s) => s.id !== id)]
  activeId = id
  notify()
}

export function stopMyBroadcast() {
  streams = streams.filter((s) => s.id !== 'live-mine')
  if (activeId === 'live-mine') activeId = streams[0]?.id ?? 'gotham-main'
  notify()
}

export function joinSpectatorQueue(streamId: string, myName: string, myElo: number, myTitle: TitleCode | null) {
  streams = streams.map((st) => {
    if (st.id !== streamId) return st
    const exists = st.spectators.some((x) => x.name === myName)
    const nextSpec = exists
      ? st.spectators.map((x) => (x.name === myName ? { ...x, inQueue: true } : x))
      : [{ name: myName, elo: myElo, title: myTitle, inQueue: true }, ...st.spectators]
    return { ...st, viewers: exists ? st.viewers : st.viewers + 1, spectators: nextSpec }
  })
  notify()
}

export function inviteSpectatorToBoard(streamId: string, spectatorName: string, hostName: string, hostTitle: TitleCode | null) {
  const roomCode = 'LV' + Math.random().toString(36).slice(2, 6).toUpperCase()
  streams = streams.map((st) => (st.id === streamId ? { ...st, oppName: spectatorName } : st))
  activeInvite = {
    id: 'inv-' + Date.now(),
    fromName: hostName,
    fromTitle: hostTitle,
    toName: spectatorName,
    roomCode,
    ts: Date.now(),
  }
  notify()
  return activeInvite
}

export function clearStageInvite() {
  activeInvite = null
  notify()
}

export function selectLiveStream(id: string) {
  activeId = id
  notify()
}

export function useLiveChess() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((x) => x + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  const current = streams.find((s) => s.id === activeId) ?? streams[0]
  return {
    streams,
    activeStream: current,
    activeInvite,
    selectStream: selectLiveStream,
    startMyBroadcast,
    stopMyBroadcast,
    joinQueue: joinSpectatorQueue,
    inviteToBoard: inviteSpectatorToBoard,
    clearInvite: clearStageInvite,
  }
}
