import { SceneReplay } from '../components/CheckmateCutscene'
import { useState } from 'react'
import type { Square } from 'chess.js'
import { Piece, type PieceCode } from '../chess/pieces'
import { playStroke } from '../game/sound'
import './stroke.css'

export type Strike = {piece:string, square:Square, king:Square}
const marks: Record<string,[string,string,string,Square,Square]> = {
  q:['ควีน','Queen','#a44255','b2','g7'],
  r:['เรือ','Rook','#226a70','d2','d7'],
  b:['บิชอป','Bishop','#80569e','f3','b7'],
  n:['ม้า','Knight','#325b94','c4','e5'],
  p:['เบี้ย','Pawn','#437342','d4','e5'],
  k:['คิงเปิดทาง','King reveal','#94601d','d4','d7']
}
function center(s:Square,flip=false){
  const x=s.charCodeAt(0)-96.5,y=8.5-Number(s[1])
  return flip ? [800-100*x,800-100*y] : [x*100,y*100]
}

export function LastStroke({strike,flip=false,foil=false,still=false,seal=false}:{strike:Strike,flip?:boolean,foil?:boolean,still?:boolean,seal?:boolean}){
  const {piece,king,square}=strike
  const [x,y]=center(square,flip),[a,b]=center(king,flip)
  const dx=a-x,dy=b-y, d=Math.hypot(dx,dy),end=d-43
  const turn=Math.atan2(dy,dx)*180/Math.PI
  const hop=Math.abs(dx)>Math.abs(dy)
  const path=piece==='n' ? hop ?
    'M'+Math.sign(dx)*40+' 0 H'+dx+' V'+(dy-Math.sign(dy)*43) :
    'M0 '+Math.sign(dy)*40+' V'+dy+' H'+(dx-Math.sign(dx)*43)
    : piece==='r' ? 'M40 -6 H'+end+' M40 6 H'+end :
    piece==='b' ? 'M40 0 Q'+d/2+' -16 '+end+' 0 Q'+d/2+' 9 40 0' :
    'M40 0 H'+end
  const color=foil?'#28466b':marks[piece][2]
  const gold=foil?'#ffcf71':'#fff2ce'
  return <svg className={'last-stroke'+(still?' still':'')} data-piece={piece} viewBox="0 0 800 800" aria-hidden="true" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
    <g transform={'translate('+x+' '+y+') rotate('+(piece==='n'?0:turn)+')'}>
      <path className="ink" d={path} stroke={gold} strokeWidth="10" pathLength="1"/>
      <path className="ink" d={path} pathLength="1"/>
      {piece==='n' && <circle cx={hop?dx:0} cy={hop?0:dy} r="8" fill={gold}/>}
      <circle r="41" strokeDasharray="10 11.47" strokeWidth="4"/>
    </g>
    <g transform={'translate('+a+' '+b+')'}>
      <g className="imprint">
        <circle r="41" stroke={gold} strokeWidth="10"/>
        <circle r="41"/>
        {piece==='q' && Array.from({length:8},(_,i)=><path key={i} transform={'rotate('+45*i+')'} d="M-5 -42 L0 -57 5 -42Z" fill={gold} strokeWidth="3"/>)}
        {piece==='r' && [0,90,180,270].map(r=><path key={r} transform={'rotate('+r+')'} d="M-21 -37V-46H-10V-40H10V-46H21V-37"/>)}
        {piece==='b' && <path d="M-39 -18 Q-48 -37 -27 -44 M39 18 Q48 37 27 44 M-33 -28 L-45 -40 M33 28 L45 40"/>}
        {piece==='n' && <path d="M-22 -45H-44V-23M44 23V45H22"/>}
        {piece==='p' && <path d="M0 -40Q-18 -38 -21 -54Q-3 -56 0 -40Q18 -38 21 -54Q3 -56 0 -40Z" fill={gold} strokeWidth="3"/>}
      </g>
    </g>
    {(foil||seal) && <g transform={'translate('+(x+(x>400?-34:34))+' '+(y+(y>400?-34:34))+')'}><circle r="16" fill={color} stroke={gold} strokeWidth="3"/><path d="M0 -10L4 0L0 10L-4 0Z" fill={gold} stroke="none"/></g>}
  </svg>
}

export function StrokeLab({th}:{th:boolean}){
  const [paper,setPaper]=useState(()=>localStorage.getItem('mis.mateSound')==='paper')
  const [choice,set]=useState('q'), [foil,toggle]=useState(false), [key,bump]=useState(0)
  const [,name,,sq,king]=marks[choice], reveal=choice==='k'
  const strike={piece:reveal?'r':choice,square:sq,king}
  function sample(id=choice,f=foil){
    set(id);toggle(f);bump(k=>k+1);playStroke(id==='k'?'r':id,f)
  }
  function token(s:Square,code:PieceCode){
    const [x,y]=center(s)
    return <div style={{position:'absolute',left:(x-50)/8+'%',top:(y-50)/8+'%',width:'12.5%',height:'12.5%'}}><Piece code={code}/></div>
  }
  return <section className="stroke-lab">
    <div className="stroke-sample" aria-label={name}>
      {token(sq,('w'+strike.piece) as PieceCode)}{token(king,'bk')}{reveal&&token('e5','wk')}
      <LastStroke key={key} strike={strike} foil={foil} seal={reveal}/>
    </div>
    <div><small>SKETCHCHESS　 /　 INK 01</small><h3>{th?'ลายเส้นรุกฆาต':'The last stroke'}</h3>
    <p>{reveal?(th?'คิงหลบเปิดทางให้เรือ เส้นรุกจึงเริ่มจากเรือ':'The king steps aside. The rook delivers check.'):(th?'เลือกหมากเพื่อลองภาพและเสียงของโหมด Crisp':'Select a piece to preview Crisp motion and sound.')}</p>
    <div className="row">{Object.keys(marks).map(id=><button key={id} className={id===choice?'on':''} aria-pressed={id===choice} onClick={()=>sample(id)}>{marks[id][th?0:1]}</button>)}</div>
    <div className="row"><SceneReplay scene={{winner:'w',piece:strike.piece,san:reveal?'Ke5#':choice==='p'?'d4#':choice.toUpperCase()+sq+'#',source:sq,uncovered:reveal,foil}} label={th?'ลองคัตซีน':'Play film'}/><button onClick={()=>sample()}>{th?'เล่นซ้ำ':'Replay'}</button>
    <label><input type="checkbox" checked={foil} onChange={e=>sample(choice,e.target.checked)}/>{th?'ดูตัวอย่างตราแอดมิน':'Preview admin seal'}</label></div>
    <div className="row"><label>{th?'เสียงรุกฆาต':'Mate sound'}<select value={paper?'paper':'ink'} onChange={e=>{localStorage.setItem('mis.mateSound',e.target.value);setPaper(e.target.value==='paper');sample()}}><option value="ink">{th?'แยกตามหมาก':'Piece signature'}</option><option value="paper">{th?'กระดาษแบบเดิม':'Classic paper'}</option></select></label></div></div>
  </section>
}
