import {scheduleSave} from '../store/player'
import type { Chess } from 'chess.js'
import {getUser} from '../store/auth'
export type RecordEntry={id:string;date:number;mode:string;result:string;san:string;count:number;pgn:string}
const storageKey=()=>'sketch.scores.'+(getUser()?.uid||'practice')
export function records():RecordEntry[]{
 try{return JSON.parse(localStorage.getItem(storageKey())||'[]')}catch{return []}
}
export function archive(g:Chess,mode:string,winner:'w'|'b'|null,id=crypto.randomUUID() as string){
 const result=winner==='w'?'1-0':winner==='b'?'0-1':'1/2-1/2'
 const now=new Date(), moves=g.history()
 g.setHeader('Result',result)
 g.setHeader('Date',now.toISOString().slice(0,10).replaceAll('-','.'))
 g.setHeader('Event','SketchChess '+mode)
 const pgn=g.pgn()
 try{
  const other=records().filter(v=>v.id!==id)
  localStorage.setItem(storageKey(),JSON.stringify([{id,date:+now,mode,result,san:moves.at(-1)||'',count:moves.length,pgn},...other].slice(0,30)))
  scheduleSave()

 }catch{ /* A full browser store must not prevent the result from opening. */ }
}
export function exportScore(pgn:string){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}))
 link.download='SketchChess-'+Date.now()+'.pgn'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
