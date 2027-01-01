import {useEffect,useRef,useState} from 'react'
import type {Chess} from 'chess.js'
import type {MoveClass} from '../engine/stockfish'
import {getRankTier} from '../store/elo'
import {useLang} from '../i18n'
import {CloseIcon,CoinIcon,RefreshIcon,ChartIcon} from './Icons'
import {CheckmateCutscene,ending,pieceLabel} from './CheckmateCutscene'
import {getFxMode,settings} from '../game/useBoardGame'
import {playStroke} from '../game/sound'
import {exportScore} from '../game/records'

interface Props {
 human?:"w"|"b";bot?:string;autoFilm?:boolean;game:Chess;foil?:boolean;title:string;reason:string;coinsEarned:number;rating:number;provisional?:boolean
 gamesPlayed?:number;ratingDelta:number;unrated?:boolean;kuzSlayerBanner?:boolean;classes:(MoveClass|undefined)[]
 onAnalyze:()=>void;onRematch:()=>void;onNewGame:()=>void;onClose:()=>void
}
export function GameOverModal(p:Props){
 const {lang,t}=useLang(), th=lang==='th', game=p.game, scene=ending(game,p.foil)
 const [film,setFilm]=useState(()=>p.autoFilm!==false&&!!scene&&settings.get('effects',true)&&settings.get('cutscenes',true)&&getFxMode()==='cinema'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [replaying,replay]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const element=dialog.current
  if(!element||film)return
  element.showModal()
  return ()=>element.close()
 },[film])
 if(film&&scene)return <CheckmateCutscene scene={scene} preview={replaying} onFinish={()=>setFilm(false)}/>
 const tier=getRankTier(p.rating,!!p.provisional), moves=game.history()
 const result=game.getHeaders().Result
 const score=result==='1/2-1/2'?'½ – ½':result==='1-0'?'1 – 0':result==='0-1'?'0 – 1':''
 const winner=result==='1-0'?'w':result==='0-1'?'b':null
 const seat=(side:'w'|'b')=><div className={winner===side?'victor':''}>
    <strong>{side==='w'?(th?'ขาว':'White'):(th?'ดำ':'Black')}</strong>
    {p.human&&<span>{side===p.human?(th?'คุณ':'You'):p.bot}</span>}
    <small>{winner===null?(th?'เสมอ':'Draw'):winner===side?(th?'ชนะ':'Won'):(th?'แพ้':'Lost')}</small></div>
 return <dialog ref={dialog} className="scorebook" aria-labelledby="scoretitle" onCancel={e=>{e.preventDefault();p.onClose()}} onClick={e=>{if(e.target===e.currentTarget)p.onClose()}}>
  <div>
   <header><span>Sketch<span>Chess</span></span><button aria-label={t('auth_close')} onClick={p.onClose}><CloseIcon size={17}/></button></header>
   <section>
    <div className="score-heading"><h2 id="scoretitle">{p.title}</h2><b>{score}</b></div>
    <p>{scene?(th?'รุกฆาตด้วย':'Checkmate by ')+pieceLabel(scene.piece,th):p.reason}{moves.length>0&&'　·　'+Math.ceil(moves.length/2)+(th?' ตา':' moves')}</p>
    <div className="score-sides">{seat('w')}{seat('b')}</div>
    {game.isCheckmate()&&<div className="mate-seal">{th?'รุกฆาต':'Checkmate'} · {moves.at(-1)}</div>}
    {!!moves.length&&<div className="score-line">{moves.slice(-5).map((san,i)=><span key={i}>{san}</span>)}</div>}
    {scene&&<button className="film-again" onClick={()=>{playStroke(scene.piece,scene.foil);replay(true);setFilm(true)}}>▷　{th?'ดูฉากรุกฆาต':'Replay checkmate'}</button>}
    <div className="score-facts">
     <div><small>{th?'เหรียญหมึก':'Ink coins'}</small><b><CoinIcon size={17}/> +{p.coinsEarned}</b></div>
     {p.unrated?<div><small>{th?'ประเภทเกม':'Format'}</small><b>{th?'ไม่จัดอันดับ':'Unrated'}</b></div>:
      <div><small>{th?tier.nameTh:tier.nameEn} · Elo</small><b>{p.rating}{p.provisional?'?':''} ({p.ratingDelta>=0?'+':''}{p.ratingDelta})</b></div>}
    </div>
    {!p.unrated&&p.provisional&&<small>{th?'เกมวัดระดับ':'Placement'}　{Math.min(10,p.gamesPlayed||0)}/10</small>}
    {p.classes.some(Boolean)&&<small>{th?'ผลประเมินเบื้องต้น · ดูผลละเอียดในรีวิวเกม':'Quick estimate · Open review for a deeper search'}</small>}
    {p.classes.some(Boolean)&&<p className="score-marks">{(['best','great','brilliant'] as const).map((name,i)=><span key={name}>{th?['ดีที่สุด','ยอดเยี่ยม','เฉียบคม'][i]:['Best','Great','Brilliant'][i]}　{p.classes.filter(c=>c===name).length}</span>)}</p>}
    {p.kuzSlayerBanner&&<p>◇ Kuz Slayer · Premium + 1,000 {t('ink_coins')}</p>}
    <button className="score-review" onClick={p.onAnalyze} disabled={!moves.length}><ChartIcon size={18}/> {t('analyze_game')}</button>
    <div className="score-options"><button onClick={p.onRematch}><RefreshIcon size={14}/> {t('rematch')}</button><button onClick={p.onNewGame}>{t('new_game')}</button>
    <button onClick={()=>exportScore(game.pgn())} aria-label={th?'ดาวน์โหลด PGN':'Download PGN'}>↓ PGN</button></div>
   </section>
  </div>
 </dialog>
}
