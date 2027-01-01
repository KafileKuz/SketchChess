import {useSyncExternalStore} from 'react'

// Browser profiles remain separate. The server associates saves with its own session.
let account='',revision=-1,timer=0,dirty=false,sending=false
type Status='local'|'saving'|'saved'|'offline'|'conflict'
let status:Status='local'
const subs=new Set<()=>void>()
const dataSubs=new Set<()=>void>()
export function onPlayerSync(fn:()=>void){dataSubs.add(fn);return ()=>{dataSubs.delete(fn)}}
const emitDataSync=()=>dataSubs.forEach(f=>f())
function notify(s:Status){status=s;subs.forEach(f=>f())}
export function useSaveStatus(){return useSyncExternalStore(f=>{subs.add(f);return ()=>{subs.delete(f)}},()=>status)}
export const scoped=(k:string)=>account?k+'.'+account:k
const keys={elo:'sketch.elo',records:'sketch.scores',coins:'paper.coins',owned:'paper.owned',palette:'paper.palette'}
const defaults={elo:null,records:[],coins:150,owned:[],palette:'classic'}
function snapshot(){
 return Object.fromEntries(Object.entries(keys).map(([k,key])=>[k,JSON.parse(localStorage.getItem(scoped(key))||'null')??defaults[k as keyof typeof defaults]]))
}
export async function openSave(uid:string){
 account=uid
 emitDataSync()
 const pendingKey=scoped('sketch.pending')
 try{
  const res=await fetch('/api/player',{cache:'no-store',signal:AbortSignal.timeout(4500)})
  if(!res.ok)throw Error()
  const current=await res.json()
  if(uid!==account||current.uid!==uid)return
  localStorage.setItem(scoped('sketch.version'),String(current.revision))
  const pending=localStorage.getItem(pendingKey)
  if(pending!==null&&+pending!==current.revision&&!(pending==='-1'&&!current.revision)){notify('conflict');return}
  revision=current.revision
  if(pending!==null){dirty=true;void flush();return}
  if(revision===0){scheduleSave();return}
  for(const [name,key] of Object.entries(keys)){
    if(current.data[name]===null)localStorage.removeItem(scoped(key))
    else localStorage.setItem(scoped(key),JSON.stringify(current.data[name]))
  }
  emitDataSync()
  notify('saved')
 }catch{revision=Number(localStorage.getItem(scoped('sketch.version'))??-1);notify('offline')}
}
export function scheduleSave(){
 if(!account||status==='conflict')return
 clearTimeout(timer)
 dirty=true
 try{localStorage.setItem(scoped('sketch.pending'),String(revision))}catch{notify('offline');return}
 if(revision<0)return
 notify('saving')
 timer=window.setTimeout(flush,250)
}
async function flush(){
 if(!account||!dirty||sending||status==='conflict'||revision<0)return
 sending=true;dirty=false
 try{
  const body=JSON.stringify({uid:account,revision,data:snapshot()})
  const res=await fetch('/api/player',{method:'POST',body,headers:{'content-type':'application/json'},keepalive:new Blob([body]).size<60000,signal:AbortSignal.timeout(9000)})
  if(res.status===409){notify('conflict');return}
  if(!res.ok)throw Error()
  revision=(await res.json()).revision
  localStorage.setItem(scoped('sketch.version'),String(revision))
  if(dirty)scheduleSave()
  else{localStorage.removeItem(scoped('sketch.pending'));notify('saved')}
 }catch{dirty=true;notify('offline')}
 finally{sending=false}
}
window.addEventListener('online',()=>void flush())
window.addEventListener('pagehide',()=>void flush())
document.addEventListener('visibilitychange',()=>{if(document.hidden)void flush()})
export function backupSave(){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:'application/json'}))
 link.download='SketchChess-practice.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
