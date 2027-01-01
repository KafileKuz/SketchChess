import { useEffect, useRef, useState } from 'react'
import { Piece, type PieceCode } from '../chess/pieces'
import { useLang } from '../i18n'
import type { Chess } from 'chess.js'
import { playStroke } from '../game/sound'
import './endpaper.css'

export interface Ending {winner:'w'|'b';piece:string;san:string;foil?:boolean;source?:string;uncovered?:boolean}
export function ending(game:Chess,foil=false):Ending|undefined {
 if(!game.isCheckmate())return
 const mv=game.history({verbose:true}).at(-1)
 const king=game.board().flat().find(p=>p?.type==='k'&&p.color===game.turn())
 if(!king||!mv)return
 const hits=game.attackers(king.square,mv.color)
 const source=hits.includes(mv.to)?mv.to:hits[0]
 return {winner:mv.color,piece:game.get(source)?.type||mv.promotion||mv.piece,source,san:mv.san,foil,uncovered:source!==mv.to}
}
const marks:Record<string,[string,string,string,string]>={
 q:['ควีน','Queen','#f79669','M100 5L121 69L168 32L132 80L195 100L132 119L168 168L120 132L100 195L80 132L32 168L69 119L5 100L69 80L32 32L80 68Z'],
 r:['เรือ','Rook','#7dd4c4','M20 72V27H68M132 27H180V72M180 128V173H132M68 173H20V128M5 92H195M5 108H195'],
 b:['บิชอป','Bishop','#d4baff','M20 180Q90 67 180 20Q130 111 20 180ZM8 192L192 8'],
 n:['ม้า','Knight','#8dcdf9','M15 152H169V46H133M15 138H155V46M28 133L15 152L29 166'],
 p:['เบี้ย','Pawn','#bcd690','M100 171Q12 171 16 85Q102 86 100 171Q187 171 184 85Q101 86 100 171M100 170V14L87 34M100 14L113 34'],
 k:['คิง','King','#ffd988','M100 8L192 100L100 192L8 100Z']
}
export const pieceLabel=(piece:string,th:boolean)=>marks[piece]?.[th?0:1]||piece
export function CheckmateCutscene({scene,onFinish,preview=false}:{scene:Ending;onFinish:()=>void;preview?:boolean}){
 const {lang}=useLang(), th=lang==='th'
 const {piece,winner,foil,san}=scene
 const [, ,color,trail]=marks[piece]||marks.q
 const end=useRef(onFinish)
 end.current=onFinish
 useEffect(()=>{
  const done=()=>end.current()
  const timer=setTimeout(done,preview?2900:2130)
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();done()}}
  window.addEventListener('keydown',key,true)
  return ()=>{clearTimeout(timer);window.removeEventListener('keydown',key,true)}
 },[preview])
 return <div className="cutscene ink-film" role="status" data-piece={piece} style={{'--tint':foil?'#ffd88a':color,'--duration':preview?'2.88s':'2.11s'} as React.CSSProperties}>
  <div className={"ink-strip"+(foil?" film-foil":"")}>
   <div className="seal-art">
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true">
     <circle cx="100" cy="100" r="87" strokeDasharray="1 5" strokeWidth="4"/>
     <circle cx="100" cy="100" r="79"/>
     <path d={trail} pathLength="1" strokeWidth="2.5" className="seal-path"/>
     <circle cx="100" cy="100" r="59" fill="#fff0d1" strokeWidth="4"/>
     <circle cx="100" cy="100" r="53" stroke="#4c4136" strokeWidth="1.2"/>
    </svg>
    {scene.uncovered&&<div className="revealing-king"><Piece code={(winner+'k') as PieceCode}/></div>}
    <div className={'film-man film-'+piece}><Piece code={(winner+piece) as PieceCode}/></div>
   </div>
   <div className="film-copy">
    <div>{winner==='w'?(th?'ฝ่ายขาวชนะ':'White wins'):(th?'ฝ่ายดำชนะ':'Black wins')}{foil?'　◇ DEV KUZ':''}</div>
    <strong>{th?'รุกฆาต':'Checkmate'}</strong>
    <svg viewBox="0 0 280 13" preserveAspectRatio="none" aria-hidden="true"><path className="seal-path" pathLength="1" d="M2 10Q112 0 273 5L121 10" fill="none" stroke="currentColor" strokeWidth="3"/></svg>
    <div><b>{san}</b>　{scene.uncovered?(th?'เปิดทางให้':'Revealed '):''}{pieceLabel(piece,th)}{scene.source?' · '+scene.source:''}</div>
   </div>
  </div>
  <button type="button" onClick={onFinish}>{th?'ข้าม':'Skip'}　›</button>
 </div>
}
export function SceneReplay({scene,label}:{scene:Ending;label:string}){
 const [playing,set]=useState(false)
 return <><button className="show-film" type="button" onClick={()=>{playStroke(scene.piece,scene.foil);set(true)}}>▷　{label}</button>
 {playing&&<CheckmateCutscene scene={scene} preview onFinish={()=>set(false)}/>}</>
}
