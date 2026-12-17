import type { Square } from 'chess.js'
import type { Fx } from './tactics'
import {
  getEquippedCaptureFx,
  getEquippedFinisher,
  getEquippedMoveFx,
  type CaptureFxId,
  type FinisherId,
  type MoveFxId,
} from '../store/shop'

type C = (sq: Square) => { x: number; y: number }

function HandCrown({ s, y = 0 }: { s: number; y?: number }) {
  return (
    <path
      d={`M${-s * .28} ${y + s * .1}L${-s * .32} ${y - s * .18}L${-s * .12} ${y}L0 ${y - s * .25}L${s * .12} ${y}L${s * .32} ${y - s * .18}L${s * .28} ${y + s * .1}Z`}
      fill="#e8c35a" stroke="#2a2420" strokeWidth="2.5" strokeLinejoin="round"
    />
  )
}

function SniperRifle({ src, target, s, col }: { src: { x: number; y: number }; target: { x: number; y: number }; s: number; col: string }) {
  const ang = Math.atan2(target.y - src.y, target.x - src.x) * 180 / Math.PI
  const len = s * 0.72
  return (
    <g transform={`translate(${src.x} ${src.y}) rotate(${ang})`}>
      <g className="fx-aim">
        <path
          d={`M${-s * 0.16} ${s * 0.08} L${-s * 0.34} ${s * 0.14} L${-s * 0.34} ${-s * 0.04} L${s * 0.15} ${-s * 0.06} L${s * 0.18} ${s * 0.06} Z`}
          fill="#4a392c" stroke="#2a2420" strokeWidth="2.2" strokeLinejoin="round"
        />
        <line x1={s * 0.14} y1={0} x2={len} y2={0} stroke="#2a2420" strokeWidth="3.8" strokeLinecap="round" />
        <rect x={-s * 0.06} y={-s * 0.19} width={s * 0.32} height={s * 0.09} rx="2" fill="#2a2420" />
        <line x1={0} y1={-s * 0.1} x2={0} y2={-s * 0.04} stroke="#2a2420" strokeWidth="2.2" />
        <line x1={s * 0.18} y1={-s * 0.1} x2={s * 0.18} y2={-s * 0.04} stroke="#2a2420" strokeWidth="2.2" />
        <line x1={len} y1={0} x2={s * 9} y2={0} stroke={col} strokeWidth="1.6" strokeDasharray="5 4" opacity=".75" />
      </g>
    </g>
  )
}

/* ==================== 16 HAND-DRAWN MOVE OUTLINE & TRAIL FX ==================== */
export function MoveFxLayer({ from, to, moveFx, prismatic, c, s }: { from: Square; to: Square; moveFx?: MoveFxId; prismatic?: boolean; c: C; s: number }) {
  const active = moveFx ?? getEquippedMoveFx()
  const A = c(from), B = c(to)
  const h = s * 0.44
  let art: React.ReactNode = null

  if (prismatic) {
    const mx = (A.x + B.x) / 2 + (B.y - A.y) * 0.1, my = (A.y + B.y) / 2 - (B.x - A.x) * 0.1
    art = (
      <g>
        <path className="fx-draw" d={`M${A.x} ${A.y}Q${mx} ${my} ${B.x} ${B.y}`} fill="none" stroke="url(#prismatic-grad)" strokeWidth={s * 0.14} strokeLinecap="round" opacity=".82" pathLength={1} />
        <g transform={`translate(${B.x} ${B.y})`}>
          <rect className="fx-outline" x={-h} y={-h} width={h * 2} height={h * 2} rx="6" fill="none" stroke="url(#prismatic-grad)" strokeWidth="3.8" />
          {[0, 1].map((i) => (
            <circle key={i} className="fx-ring" r={s * (0.34 + i * 0.18)} fill="none" stroke="url(#prismatic-grad)" strokeWidth="2.4" style={{ animationDelay: `${i * 0.08}s` }} />
          ))}
        </g>
      </g>
    )
    return <svg className="fx" width={s * 8} height={s * 8}>{art}</svg>
  }

  switch (active) {
    case 'ink_outline':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <rect className="fx-outline" x={-h} y={-h} width={h * 2} height={h * 2} rx="4" fill="none" stroke="#2a2420" strokeWidth="3" />
          <rect className="fx-outline" x={-h * 0.86} y={-h * 0.86} width={h * 1.72} height={h * 1.72} rx="3" fill="none" stroke="#b8452f" strokeWidth="1.6" strokeDasharray="6 4" />
        </g>
      ); break
    case 'pencil_scribble':
      art = (
        <g transform={`translate(${B.x} ${B.y})`} opacity=".7">
          {[-0.3, -0.1, 0.1, 0.3].map((d, i) => (
            <line key={i} className="fx-draw" x1={-h} y1={d * s} x2={h} y2={(d - 0.15) * s} stroke="#555" strokeWidth="2" pathLength={1} />
          ))}
        </g>
      ); break
    case 'calligraphy_trail': {
      const mx = (A.x + B.x) / 2 + (B.y - A.y) * 0.12, my = (A.y + B.y) / 2 - (B.x - A.x) * 0.12
      art = <path className="fx-draw" d={`M${A.x} ${A.y}Q${mx} ${my} ${B.x} ${B.y}`} fill="none" stroke="#2a2420" strokeWidth={s * 0.18} strokeLinecap="round" opacity=".35" pathLength={1} />
      break
    }
    case 'chalk_dust':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          {[0, 1, 2].map((i) => <circle key={i} className="fx-ring" r={s * (0.28 + i * 0.14)} fill="none" stroke="#fffaf0" strokeWidth="3" style={{ animationDelay: `${i * 0.06}s` }} />)}
        </g>
      ); break
    case 'crosshatch_glow':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <rect className="fx-outline" x={-h} y={-h} width={h * 2} height={h * 2} fill="none" stroke="#2a2420" strokeWidth="2.4" />
          <path className="fx-draw" d={`M${-h} ${-h}L${h} ${h}M${h} ${-h}L${-h} ${h}`} stroke="#2a2420" strokeWidth="1.2" opacity=".35" pathLength={1} />
        </g>
      ); break
    case 'dotted_path':
      art = (
        <>
          <line className="fx-draw" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#2f5d9a" strokeWidth="2.8" strokeDasharray="5 6" pathLength={1} />
          <circle className="fx-ring" cx={B.x} cy={B.y} r={h * 0.9} fill="none" stroke="#2f5d9a" strokeWidth="2.4" strokeDasharray="4 4" />
        </>
      ); break
    case 'ink_ripple':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          {[0, 1].map((i) => <circle key={i} className="fx-ring" r={s * (0.35 + i * 0.2)} fill="none" stroke="#2a2420" strokeWidth="2.6" style={{ animationDelay: `${i * 0.1}s` }} />)}
        </g>
      ); break
    case 'quill_feather':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <path className="fx-draw" d={`M${-h} ${h * 0.5} C${-h} ${-h}, ${h} ${-h}, ${h} ${h * 0.5} C${h} ${h}, ${-h * 0.4} ${h}, 0 0`} fill="none" stroke="#4a392c" strokeWidth="2.8" strokeLinecap="round" pathLength={1} />
        </g>
      ); break
    case 'speed_lines': {
      const ang = Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI
      art = (
        <g transform={`translate(${B.x} ${B.y}) rotate(${ang})`}>
          {[-0.28, 0, 0.28].map((dy, i) => (
            <line key={i} className="fx-draw" x1={-s * 1.1} y1={dy * s} x2={-s * 0.2} y2={dy * s} stroke="#2a2420" strokeWidth="2.6" strokeLinecap="round" pathLength={1} />
          ))}
        </g>
      ); break
    }
    case 'paper_fold':
      art = (
        <g transform={`translate(${B.x} ${B.y})`} className="fx-outline">
          <polygon points={`${h},${-h} ${h * 0.45},${-h} ${h},${-h * 0.45}`} fill="#e8dbbd" stroke="#2a2420" strokeWidth="2" />
          <polygon points={`${-h},${h} ${-h * 0.45},${h} ${-h},${h * 0.45}`} fill="#e8dbbd" stroke="#2a2420" strokeWidth="2" />
        </g>
      ); break
    case 'gold_leaf':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <rect className="fx-outline" x={-h} y={-h} width={h * 2} height={h * 2} rx="5" fill="none" stroke="#e8c35a" strokeWidth="4" />
          <rect className="fx-outline" x={-h} y={-h} width={h * 2} height={h * 2} rx="5" fill="none" stroke="#2a2420" strokeWidth="1.2" />
        </g>
      ); break
    case 'crimson_ink':
      art = (
        <g transform={`translate(${B.x} ${B.y})`} className="fx-outline">
          <path d={`M${-h * 0.5} ${-h}H${-h}V${-h * 0.5}M${h * 0.5} ${-h}H${h}V${-h * 0.5}M${-h * 0.5} ${h}H${-h}V${h * 0.5}M${h * 0.5} ${h}H${h}V${h * 0.5}`} fill="none" stroke="#b8452f" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ); break
    case 'charcoal_smudge':
      art = <line className="fx-draw" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#2a2420" strokeWidth={s * 0.34} strokeLinecap="round" opacity=".18" pathLength={1} />
      break
    case 'compass_arc':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <circle className="fx-outline" r={h * 0.96} fill="none" stroke="#2f5d9a" strokeWidth="2.2" strokeDasharray="12 5" />
          <circle r="3" fill="#2f5d9a" />
        </g>
      ); break
    case 'wax_seal':
      art = (
        <g transform={`translate(${B.x} ${B.y})`}>
          <circle className="fx-outline" r={h * 0.92} fill="none" stroke="#b8452f" strokeWidth="4.2" opacity=".75" />
          <circle className="fx-outline" r={h * 0.78} fill="none" stroke="#b8452f" strokeWidth="1.4" opacity=".75" />
        </g>
      ); break
    case 'sketch_frame':
      art = (
        <g transform={`translate(${B.x} ${B.y})`} className="fx-outline">
          <line x1={-h * 1.15} y1={-h} x2={h * 1.15} y2={-h} stroke="#2a2420" strokeWidth="2" />
          <line x1={-h * 1.15} y1={h} x2={h * 1.15} y2={h} stroke="#2a2420" strokeWidth="2" />
          <line x1={-h} y1={-h * 1.15} x2={-h} y2={h * 1.15} stroke="#2a2420" strokeWidth="2" />
          <line x1={h} y1={-h * 1.15} x2={h} y2={h * 1.15} stroke="#2a2420" strokeWidth="2" />
        </g>
      ); break
  }

  return (
    <svg className="fx fx-move" width={s * 8} height={s * 8}>
      <g filter="url(#ink)">{art}</g>
    </svg>
  )
}

/* ==================== 10 HAND-DRAWN CAPTURE FX ==================== */
export function CaptureFxLayer({ sq, captureFx, prismatic, c, s }: { sq: Square; captureFx?: CaptureFxId; prismatic?: boolean; c: C; s: number }) {
  const active = captureFx ?? getEquippedCaptureFx()
  const T = c(sq)
  const h = s * 0.46
  let art: React.ReactNode = null

  if (prismatic) {
    art = (
      <g transform={`translate(${T.x} ${T.y})`}>
        <circle className="fx-ring" r={s * 0.56} fill="none" stroke="url(#prismatic-grad)" strokeWidth="4.5" />
        <circle className="fx-ring" r={s * 0.84} fill="none" stroke="url(#prismatic-grad)" strokeWidth="2.2" style={{ animationDelay: '0.07s' }} />
        {Array.from({ length: 12 }, (_, i) => (
          <polygon
            key={i}
            className="fx-shard"
            points="0,-9 6,6 -6,6"
            fill="url(#prismatic-grad)"
            stroke="#2a2420"
            strokeWidth="1.1"
            style={{ ['--dx' as string]: `${Math.cos((i * Math.PI) / 6) * s * 1.35}px`, ['--dy' as string]: `${Math.sin((i * Math.PI) / 6) * s * 1.35}px`, animationDelay: `${i * 0.015}s` }}
          />
        ))}
      </g>
    )
    return <svg className="fx" width={s * 8} height={s * 8}>{art}</svg>
  }

  switch (active) {
    case 'cap_paper_rip':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <polygon className="fx-rip-gap" points={`0,${-h} ${s * 0.16},0 0,${h} ${-s * 0.16},0`} fill="#2a2420" />
          <g className="fx-rip-left">
            <path d={`M${-h} ${-h} H0 L${-s * 0.06} ${-h * 0.4} L${s * 0.05} 0 L${-s * 0.07} ${h * 0.45} L0 ${h} H${-h} Z`} fill="#fbf6ea" stroke="#2a2420" strokeWidth="2.4" />
          </g>
          <g className="fx-rip-right">
            <path d={`M0 ${-h} H${h} V${h} H0 L${-s * 0.07} ${h * 0.45} L${s * 0.05} 0 L${-s * 0.06} ${-h * 0.4} Z`} fill="#efe5cf" stroke="#2a2420" strokeWidth="2.4" />
          </g>
          {Array.from({ length: 6 }, (_, i) => (
            <polygon key={i} className="fx-shard" points="0,-5 5,4 -4,4" fill={i % 2 === 0 ? '#fbf6ea' : '#b8452f'} stroke="#2a2420" strokeWidth="1"
              style={{ ['--dx' as string]: `${Math.cos(i * 1.05) * s * 0.9}px`, ['--dy' as string]: `${Math.sin(i * 1.05) * s * 0.9}px` }} />
          ))}
        </g>
      ); break
    case 'cap_ink_slash':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <path className="fx-draw" d={`M${-h} ${-h}L${h} ${h}`} stroke="#2a2420" strokeWidth="8" strokeLinecap="round" pathLength={1} />
          <path className="fx-draw" d={`M${-h} ${-h}L${h} ${h}`} stroke="#b8452f" strokeWidth="3.5" strokeLinecap="round" pathLength={1} />
        </g>
      ); break
    case 'cap_scissors':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <line className="fx-draw" x1={-h} y1={0} x2={h} y2={0} stroke="#2a2420" strokeWidth="2.5" strokeDasharray="4 4" pathLength={1} />
          <g className="fx-scissors">
            <circle cx={-h * 0.7} cy={-h * 0.3} r={s * 0.1} fill="none" stroke="#2a2420" strokeWidth="2.5" />
            <circle cx={-h * 0.7} cy={h * 0.3} r={s * 0.1} fill="none" stroke="#2a2420" strokeWidth="2.5" />
            <line x1={-h * 0.55} y1={-h * 0.25} x2={h * 0.65} y2={h * 0.2} stroke="#2a2420" strokeWidth="3" />
            <line x1={-h * 0.55} y1={h * 0.25} x2={h * 0.65} y2={-h * 0.2} stroke="#2a2420" strokeWidth="3" />
          </g>
        </g>
      ); break
    case 'cap_eraser':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          {[-0.2, 0, 0.2].map((y, i) => (
            <path key={i} className="fx-draw" d={`M${-h} ${y * s} Q0 ${(y - 0.12) * s} ${h} ${y * s}`} fill="none" stroke="#e49b90" strokeWidth="8" strokeLinecap="round" opacity=".8" pathLength={1} />
          ))}
        </g>
      ); break
    case 'cap_stamp_out':
      art = (
        <g transform={`translate(${T.x} ${T.y}) rotate(-14)`} className="fx-pop">
          <rect x={-h * 0.9} y={-s * 0.2} width={h * 1.8} height={s * 0.4} rx="4" fill="rgba(200,50,30,.15)" stroke="#c8321e" strokeWidth="3" />
          <text textAnchor="middle" y={s * 0.09} fontSize={s * 0.24} fontWeight="800" fill="#c8321e">VOID</text>
        </g>
      ); break
    case 'cap_crumple':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <polygon className="fx-pop" points={`${-h * .6},${-h * .4} ${h * .3},${-h * .7} ${h * .7},${h * .2} ${-h * .1},${h * .7} ${-h * .7},${h * .3}`} fill="#efe5cf" stroke="#2a2420" strokeWidth="2.5" />
          <path d={`M${-h * .4} ${-h * .2}L${h * .2} ${h * .3}M${h * .2} ${-h * .4}L${-h * .3} ${h * .3}`} stroke="#2a2420" strokeWidth="1.6" />
        </g>
      ); break
    case 'cap_cross_out':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <line className="fx-draw" x1={-h * 0.8} y1={-h * 0.8} x2={h * 0.8} y2={h * 0.8} stroke="#c8321e" strokeWidth="5" strokeLinecap="round" pathLength={1} />
          <line className="fx-draw" x1={h * 0.8} y1={-h * 0.8} x2={-h * 0.8} y2={h * 0.8} stroke="#c8321e" strokeWidth="5" strokeLinecap="round" pathLength={1} />
        </g>
      ); break
    case 'cap_ink_blot':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          {Array.from({ length: 7 }, (_, i) => (
            <circle key={i} className="fx-splat" cx={Math.cos(i * 0.9) * s * 0.22} cy={Math.sin(i * 0.9) * s * 0.22} r={s * (0.14 + (i % 3) * 0.05)} fill="#2a2420" opacity=".82" />
          ))}
        </g>
      ); break
    case 'cap_confetti_scrap':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} className="fx-shard" x="-4" y="-3" width="8" height="6" fill={['#b8452f', '#e8c35a', '#3b6fb6', '#5f9a3a'][i % 4]} stroke="#2a2420" strokeWidth="1"
              style={{ ['--dx' as string]: `${Math.cos(i * 0.63) * s * 0.95}px`, ['--dy' as string]: `${Math.sin(i * 0.63) * s * 0.95}px` }} />
          ))}
        </g>
      ); break
    case 'cap_spiral_void':
      art = (
        <g transform={`translate(${T.x} ${T.y})`}>
          <circle className="fx-vortex" r={s * 0.42} fill="none" stroke="#2a2420" strokeWidth="4" strokeDasharray="10 6" />
          <circle className="fx-vortex" r={s * 0.22} fill="none" stroke="#b8452f" strokeWidth="3" strokeDasharray="6 4" />
        </g>
      ); break
  }

  return (
    <svg className="fx fx-cap" width={s * 8} height={s * 8}>
      <g filter="url(#ink)">{art}</g>
    </svg>
  )
}

/* ==================== 10 CHECKMATE FINISHERS ==================== */
function CheckmateArt({ fin, src, target, s, col }: { fin: FinisherId; src: { x: number; y: number }; target: { x: number; y: number }; s: number; col: string }) {
  switch (fin) {
    case 'paper_rip': {
      const h = s * 0.52
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <polygon className="fx-rip-gap" points={`0,${-h} ${s * 0.22},0 0,${h} ${-s * 0.22},0`} fill="#2a2420" />
          <g className="fx-rip-left">
            <path d={`M${-h} ${-h} H${s * 0.04} L${-s * 0.08} ${-h * 0.45} L${s * 0.06} 0 L${-s * 0.09} ${h * 0.48} L${s * 0.03} ${h} H${-h} Z`} fill="#fbf6ea" stroke="#2a2420" strokeWidth="2.6" strokeLinejoin="round" />
            <path d={`M${-s * 0.22} ${-s * 0.28}v${s * 0.56}h${s * 0.18}`} fill="none" stroke="#8b1e10" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
          </g>
          <g className="fx-rip-right">
            <path d={`M${s * 0.04} ${-h} H${h} V${h} H${s * 0.03} L${-s * 0.09} ${h * 0.48} L${s * 0.06} 0 L${-s * 0.08} ${-h * 0.45} Z`} fill="#efe5cf" stroke="#2a2420" strokeWidth="2.6" strokeLinejoin="round" />
          </g>
          {Array.from({ length: 8 }, (_, i) => (
            <polygon key={i} className="fx-shard" points="0,-6 6,4 -5,5" fill={i % 2 === 0 ? '#fbf6ea' : '#c8321e'} stroke="#2a2420" strokeWidth="1.2"
              style={{ ['--dx' as string]: `${Math.cos(i * 0.78) * s * 1.15}px`, ['--dy' as string]: `${Math.sin(i * 0.78) * s * 1.15}px`, animationDelay: `${0.08 + i * 0.03}s` }} />
          ))}
        </g>
      )
    }
    case 'meteor_mate':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <g className="fx-meteor">
            <path d={`M${-s * 1.4} ${-s * 2.2} L0 0`} stroke="#e07b2c" strokeWidth={s * 0.35} strokeLinecap="round" opacity=".55" />
            <circle r={s * 0.38} fill="#c8321e" stroke="#2a2420" strokeWidth="3" />
            <circle cx={-s * 0.1} cy={-s * 0.1} r={s * 0.15} fill="#f6c453" />
          </g>
          {[0, 1, 2].map((i) => <circle key={i} className="fx-ring" r={s * (0.45 + i * 0.28)} fill="none" stroke="#c8321e" strokeWidth="4" style={{ animationDelay: `${0.28 + i * 0.12}s` }} />)}
        </g>
      )
    case 'sniper_mate':
      return (
        <g>
          <SniperRifle src={src} target={target} s={s} col="#c8321e" />
          <g transform={`translate(${target.x} ${target.y})`}>
            <g className="fx-scope">
              <circle r={s * 0.65} fill="none" stroke="#c8321e" strokeWidth="3.5" />
              <circle r={s * 0.35} fill="none" stroke="#c8321e" strokeWidth="1.5" />
              <path d={`M${-s * .85} 0H${-s * .2}M${s * .2} 0H${s * .85}M0 ${-s * .85}V${-s * .2}M0 ${s * .2}V${s * .85}`} stroke="#c8321e" strokeWidth="3" />
              <circle r="4" fill="#c8321e" />
            </g>
          </g>
          <circle className="fx-ring" cx={target.x} cy={target.y} r={s * 0.85} fill="none" stroke="#2a2420" strokeWidth="4" style={{ animationDelay: '.45s' }} />
        </g>
      )
    case 'lightning_mate':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <path className="fx-bolt" d={`M${s * 0.3} ${-s * 3.5} L${-s * 0.25} ${-s * 1.4} L${s * 0.22} ${-s * 1.3} L${-s * 0.15} ${s * 0.15}`} fill="none" stroke="#e8b931" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
          <path className="fx-bolt" d={`M${s * 0.3} ${-s * 3.5} L${-s * 0.25} ${-s * 1.4} L${s * 0.22} ${-s * 1.3} L${-s * 0.15} ${s * 0.15}`} fill="none" stroke="#2a2420" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          <circle className="fx-ring" r={s * 0.65} fill="none" stroke="#e8b931" strokeWidth="5" />
          <circle className="fx-ring" r={s * 0.9} fill="none" stroke="#2a2420" strokeWidth="3" style={{ animationDelay: '.15s' }} />
        </g>
      )
    case 'crown_shatter':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          {Array.from({ length: 10 }, (_, i) => (
            <polygon key={i} className="fx-shard" points="0,-9 8,6 -8,6" fill={i % 2 === 0 ? '#e8c35a' : '#b8862b'} stroke="#2a2420" strokeWidth="1.5"
              style={{ ['--dx' as string]: `${Math.cos(i * 0.63) * s * 1.1}px`, ['--dy' as string]: `${Math.sin(i * 0.63) * s * 1.1}px`, animationDelay: `${i * .03}s` }} />
          ))}
          <circle className="fx-ring" r={s * 0.7} fill="none" stroke="#b8862b" strokeWidth="5" />
        </g>
      )
    case 'guillotine_paper':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <g className="fx-guillotine">
            <polygon points={`${-s * 0.7},${-s * 0.4} ${s * 0.7},${-s * 0.1} ${s * 0.7},${s * 0.25} ${-s * 0.7},${s * 0.25}`} fill="#dcd5c5" stroke="#2a2420" strokeWidth="3" />
          </g>
          <line className="fx-draw" x1={-s * 0.7} y1={0} x2={s * 0.7} y2={0} stroke="#c8321e" strokeWidth="4" pathLength={1} />
        </g>
      )
    case 'black_hole_ink':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <circle className="fx-vortex" r={s * 0.65} fill="rgba(42,36,32,.25)" stroke="#2a2420" strokeWidth="5" strokeDasharray="12 6" />
          <circle className="fx-vortex" r={s * 0.35} fill="#2a2420" stroke="#fbf6ea" strokeWidth="2" strokeDasharray="6 4" />
        </g>
      )
    case 'burn_edge':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          <circle className="fx-burn" r={s * 0.58} fill="rgba(139,30,16,.2)" stroke="#5c2a14" strokeWidth="7" strokeDasharray="8 4" />
          <circle className="fx-burn" r={s * 0.42} fill="none" stroke="#e07b2c" strokeWidth="3" />
        </g>
      )
    case 'origami_crush':
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <polygon className="fx-origami" points={`0,0 ${-s * 0.45},${-s * 0.7} ${s * 0.45},${-s * 0.7}`} fill="#efe5cf" stroke="#2a2420" strokeWidth="2.5" />
            </g>
          ))}
        </g>
      )
    case 'ink_splat':
    default:
      return (
        <g transform={`translate(${target.x} ${target.y})`}>
          {Array.from({ length: 9 }, (_, i) => {
            const a = i * 40 * Math.PI / 180, r = s * (0.5 + (i % 3) * .2)
            return <circle key={i} className="fx-splat" cx={Math.cos(a) * r} cy={Math.sin(a) * r} r={s * (0.06 + (i % 4) * .03)} fill="#2a2420" style={{ animationDelay: `${i * .03}s` }} />
          })}
          <path className="fx-draw" d={`M${-s * .1} ${-s * .5}l${s * .12} ${s * .3}l${-s * .14} ${s * .2}l${s * .16} ${s * .4}`} stroke="#2a2420" strokeWidth="4" fill="none" pathLength={1} />
          <circle className="fx-ring" r={s * .7} fill="none" stroke={col} strokeWidth="5" />
        </g>
      )
  }
}

/** Hand-inked overlay animation for one tactic. Re-mounts (via key) for every new move. */
export function FxLayer({ fx, c, s, finisher }: { fx: Fx; c: C; s: number; finisher?: FinisherId }) {
  const src = c(fx.src), T = fx.targets.map(c)
  const col = fx.color
  const activeFinisher = finisher ?? getEquippedFinisher()
  const ring = (p: { x: number; y: number }, i: number, r = 0.55) => (
    <circle key={'r' + i} className="fx-ring" cx={p.x} cy={p.y} r={s * r} fill="none" stroke={col} strokeWidth="3.5" style={{ animationDelay: `${0.12 * i}s` }} />
  )
  const line = (a: { x: number; y: number }, b: { x: number; y: number }, i: number, dash = '') => (
    <line key={'l' + i} className="fx-draw" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={col} strokeWidth="4" strokeLinecap="round" strokeDasharray={dash || undefined} pathLength={1} />
  )
  let art: React.ReactNode = null
  switch (fx.kind) {
    case 'sniper':
      art = <>
        <SniperRifle src={src} target={T[0]} s={s} col={col} />
        <g transform={`translate(${T[0].x} ${T[0].y})`}>
          <g className="fx-scope">
            <circle r={s * 0.62} fill="none" stroke={col} strokeWidth="3" />
            <circle r={s * 0.36} fill="none" stroke={col} strokeWidth="1.5" />
            <path d={`M${-s * .8} 0H${-s * .2}M${s * .2} 0H${s * .8}M0 ${-s * .8}V${-s * .2}M0 ${s * .2}V${s * .8}`} stroke={col} strokeWidth="3" strokeLinecap="round" />
            <circle r="3" fill={col} />
          </g>
        </g>
      </>; break
    case 'ram':
      art = <>{[0, 1, 2].map((i) => <line key={i} className="fx-draw" x1={src.x} y1={src.y} x2={T[0].x} y2={T[0].y} stroke={col} strokeWidth={10 - i * 3} opacity={0.3 + i * .3} pathLength={1} />)}{[0, 1, 2].map((i) => ring(T[0], i, 0.35 + i * 0.25))}</>; break
    case 'gaze':
      art = <>
        <path className="fx-draw" d={`M${src.x} ${src.y}L${T[0].x} ${T[0].y}`} stroke={col} strokeWidth={s * 0.3} opacity=".25" strokeLinecap="round" pathLength={1} />
        <g className="fx-pop" transform={`translate(${src.x} ${src.y - s * .7})`}>
          <path d={`M${-s * .4} 0Q0 ${-s * .35} ${s * .4} 0Q0 ${s * .35} ${-s * .4} 0Z`} fill="#fffaf0" stroke={col} strokeWidth="3" />
          <circle r={s * .13} fill={col} />
        </g>{ring(T[0], 0)}
      </>; break
    case 'fork': case 'royalfork':
      art = <>
        {T.map((t, i) => {
          const mx = (src.x + t.x) / 2 + (t.y - src.y) * 0.18, my = (src.y + t.y) / 2 - (t.x - src.x) * 0.18
          return <path key={i} className="fx-draw" d={`M${src.x} ${src.y}Q${mx} ${my} ${t.x} ${t.y}`} stroke={col} strokeWidth="5" fill="none" strokeLinecap="round" pathLength={1} style={{ animationDelay: `${i * .1}s` }} />
        })}
        {T.map((t, i) => <g key={'x' + i} className="fx-shake" style={{ transformOrigin: `${t.x}px ${t.y}px` }}>{ring(t, i)}</g>)}
        <g className="fx-pop" transform={`translate(${src.x} ${src.y})`}>
          {fx.piece === 'n'
            ? <path d={`M${-s * .3} ${-s * .05}a${s * .3} ${s * .32} 0 1 0 ${s * .6} 0`} fill="none" stroke={fx.kind === 'royalfork' ? '#b8862b' : col} strokeWidth="7" strokeLinecap="round" transform={`translate(0 ${-s * .62})`} />
            : <path d={`M${-s * .25} ${-s * .9}v${s * .25}h${s * .5}v${-s * .25}M0 ${-s * .9}v${s * .4}`} stroke={col} strokeWidth="4" fill="none" strokeLinecap="round" />}
          {fx.kind === 'royalfork' && <HandCrown s={s} y={-s * .95} />}
        </g>
      </>; break
    case 'pin':
      art = <>{line(src, T[1], 0, '0.025 0.015')}
        <g className="fx-pop" transform={`translate(${T[0].x} ${T[0].y})`}>
          <path d={`M0 ${-s * .55}V${s * .25}`} stroke="#3a3a3a" strokeWidth="6" strokeLinecap="round" />
          <path d={`M${-s * .2} ${-s * .55}H${s * .2}`} stroke="#3a3a3a" strokeWidth="8" strokeLinecap="round" />
        </g>{ring(T[1], 1)}</>; break
    case 'skewer':
      art = <>{line(src, T[1], 0)}
        <polygon className="fx-pop" points={`0,-12 26,0 0,12`} fill={col} transform={`translate(${T[1].x} ${T[1].y}) rotate(${Math.atan2(T[1].y - src.y, T[1].x - src.x) * 180 / Math.PI})`} />
        {ring(T[0], 0, .45)}{ring(T[1], 1, .45)}</>; break
    case 'discovered': case 'doublecheck':
      art = <>{(fx.kind === 'doublecheck' ? [src, ...T.slice(1)] : [src]).map((a, i) => (
        <line key={i} className="fx-beam" x1={a.x} y1={a.y} x2={T[0].x} y2={T[0].y} stroke={col} strokeWidth="7" strokeLinecap="round" />
      ))}{ring(T[0], 0)}{ring(T[0], 1, .8)}</>; break
    case 'mate': case 'smothered': case 'backrank': case 'scholars': case 'fools':
      art = <CheckmateArt fin={activeFinisher} src={src} target={T[0]} s={s} col={col} />; break
    case 'underpromotion':
      art = <g className="fx-pop" transform={`translate(${T[0].x} ${T[0].y - s * .55})`}>
        <path d={`M0 0 Q${-s * .5} ${-s * .45} ${-s * .65} ${-s * .1} Q${-s * .35} ${s * .05} 0 0 Q${s * .5} ${-s * .45} ${s * .65} ${-s * .1} Q${s * .35} ${s * .05} 0 0Z`} fill="#dbe8f8" stroke={col} strokeWidth="2.8" strokeLinejoin="round" />
        <circle r="4" fill={col} />
      </g>; break
    case 'kingwalk':
      art = <g transform={`translate(${T[0].x} ${T[0].y})`}>
        {[-0.22, 0.22].map((dx, i) => (
          <ellipse key={i} className="fx-pop" cx={dx * s} cy={(i === 0 ? -0.18 : 0.15) * s} rx={s * 0.11} ry={s * 0.16} fill="#8b5e34" opacity=".65" style={{ animationDelay: `${i * 0.12}s` }} />
        ))}
        {ring(T[0], 0)}
      </g>; break
    case 'promotion':
      art = <g className="fx-pop" transform={`translate(${T[0].x} ${T[0].y - s * .6})`}>
        <HandCrown s={s * 1.15} />
        {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} className="fx-spark" cx={Math.cos(i) * s * .6} cy={Math.sin(i) * s * .5} r="3" fill="#e8c35a" style={{ animationDelay: `${i * .08}s` }} />)}
      </g>; break
    case 'queenfall':
      art = <g transform={`translate(${T[0].x} ${T[0].y})`}>
        <path className="fx-draw" d={`M${-s * .45} ${-s * .45}L${s * .45} ${s * .45}`} stroke="#2a2420" strokeWidth="7" strokeLinecap="round" pathLength={1} />
        <path className="fx-draw" d={`M${-s * .45} ${-s * .45}L${s * .45} ${s * .45}`} stroke={col} strokeWidth="3.5" strokeLinecap="round" pathLength={1} />
        {Array.from({ length: 8 }, (_, i) => (
          <polygon key={i} className="fx-shard" points="0,-7 6,5 -6,5" fill={col} style={{ ['--dx' as string]: `${Math.cos(i * .8) * s}px`, ['--dy' as string]: `${Math.sin(i * .8) * s}px`, animationDelay: `${i * .02}s` }} />
        ))}{ring(T[0], 0)}</g>; break
    case 'david':
      art = <g transform={`translate(${T[0].x} ${T[0].y})`}>
        <path className="fx-draw" d={`M${-s * .4} ${s * .4}L${s * .4} ${-s * .4}`} stroke={col} strokeWidth="5" strokeLinecap="round" pathLength={1} />
        {ring(T[0], 0)}{ring(T[0], 1, .8)}
      </g>; break
    case 'enpassant':
      art = <g className="fx-ghost" transform={`translate(${T[0].x} ${T[0].y + (fx.src[1] === '6' ? s : -s)})`}>
        <path d={`M${-s * .25} ${s * .3}V${-s * .05}a${s * .25} ${s * .25} 0 0 1 ${s * .5} 0V${s * .3}l${-s * .1} ${-s * .08}l${-s * .08} ${s * .08}l${-s * .08} ${-s * .08}l${-s * .08} ${s * .08}z`} fill="#fffaf0" stroke="#6b6ab0" strokeWidth="3" />
        <circle cx={-s * .08} cy={-s * .05} r="3" fill="#2a2420" /><circle cx={s * .08} cy={-s * .05} r="3" fill="#2a2420" />
      </g>; break
    case 'castle':
      art = <g className="fx-pop" transform={`translate(${T[0].x} ${T[0].y})`}>
        <path d={`M0 ${-s * .55}L${s * .42} ${-s * .4}V0Q${s * .42} ${s * .4} 0 ${s * .55}Q${-s * .42} ${s * .4} ${-s * .42} 0V${-s * .4}Z`} fill="rgba(85,96,110,.18)" stroke={col} strokeWidth="4" />
      </g>; break
    case 'bongcloud':
      art = <g className="fx-cloud" transform={`translate(${T[0].x} ${T[0].y - s * .3})`}>
        {[-0.35, 0, 0.35].map((dx, i) => (
          <circle key={i} cx={dx * s} cy={(i % 2 ? -0.15 : 0) * s} r={s * (0.26 + (i === 1 ? 0.08 : 0))} fill="#fffaf0" stroke="#5b8c5a" strokeWidth="2.5" opacity=".9" />
        ))}
      </g>; break
    case 'botez':
      art = <g transform={`translate(${T[0].x} ${T[0].y})`}>
        <path className="fx-draw" d={`M${-s * .35} ${-s * .35}L${s * .35} ${s * .35}M${s * .35} ${-s * .35}L${-s * .35} ${s * .35}`} stroke={col} strokeWidth="5" strokeLinecap="round" pathLength={1} />
        <g className="fx-ghost" transform={`translate(0 ${-s * .15})`}><HandCrown s={s} /></g>
      </g>; break
    case 'pig': case 'stalemate':
      art = <>{ring(T[0], 0)}{ring(T[0], 1, .8)}</>; break
  }
  return (
    <svg className="fx" width={s * 8} height={s * 8}>
      <g filter="url(#ink)">{art}</g>
    </svg>
  )
}

export function FxBanner({ fx }: { fx: Fx }) {
  return (
    <div className="fx-banner" style={{ ['--c' as string]: fx.color }}>
      <div className="t">{fx.title}</div>
      <div className="s">{fx.sub}</div>
    </div>
  )
}
