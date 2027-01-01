import {useState,useEffect,useRef} from 'react'
import {useSocial,type ChatMessage} from '../store/social'
import {useAuth} from '../store/auth'
import {getFirebase} from '../online/firebase'
import {submitReport} from '../store/anticheat'
import {showToast} from './Toast'
import {playClick} from '../game/sound'
import {useLang} from '../i18n'
import {FlagIcon} from './Icons'
import './messages.css'

type Props={channelId:string;title?:string;compact?:boolean}
export function ChatPanel(p:Props){
 const {user}=useAuth()
 return <Thread key={JSON.stringify([user?.uid,p.channelId])} {...p}/>
}
function Thread({channelId,title,compact}:Props){
 const {lang}=useLang(),th=lang==='th'
 const {user}=useAuth()
 const social=useSocial()
 const remote=channelId.startsWith('room-'), room=channelId.slice(5)
 const draft='sketch.draft.'+JSON.stringify([user?.uid,channelId])
 const [text,set]=useState(()=>sessionStorage.getItem(draft)||'')
 const [stream,update]=useState<ChatMessage[]>([])
 const [state,status]=useState<'loading'|'ready'|'offline'|'error'>('loading')
 const [busy,wait]=useState(false)
 const [filter,find]=useState(''),[search,toggle]=useState(false)
 const [muted,mute]=useState(false),[retry,refresh]=useState(0)
 const [newer,show]=useState(0)
 const log=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null),pinned=useRef(true)
 const msg=(a:string,b:string)=>th?a:b
 const me=user?.name||msg('ฉัน','Me')
 const messages=remote?stream:social.getMessages(channelId)
 const view=messages.filter(m=>(!muted||m.isMe)&&m.text.toLowerCase().includes(filter.trim().toLowerCase()))
 function type(value:string){set(value);if(value)sessionStorage.setItem(draft,value);else sessionStorage.removeItem(draft)}
 useEffect(()=>{
  if(!remote||!user)return
  let closed=false,stop=()=>{}
  const failed=()=>{if(!closed)status('error')}
  getFirebase().then(({fs,db})=>{
   if(closed)return
   const q=fs.query(fs.collection(db,'rooms',room,'messages'),fs.orderBy('created','desc'),fs.limit(100))
   stop=fs.onSnapshot(q,{includeMetadataChanges:true},(snap:{metadata:{fromCache:boolean};docs:Array<{id:string;data:()=>{text:string;uid:string;created?:{toMillis:()=>number}}}>})=>{
    if(closed)return
    status(snap.metadata.fromCache?'offline':'ready')
    update(snap.docs.map(d=>{
     const m=d.data(),isMe=m.uid===user.uid
     return {id:d.id,sender:isMe?me:msg('คู่แข่ง','Opponent'),text:m.text,ts:m.created?.toMillis()||0,isMe}
    }).reverse())
   },failed)
  }).catch(failed)
  return ()=>{closed=true;stop()}
 },[room,remote,user,me,lang,retry])
 useEffect(()=>{
  if(!log.current||filter)return
  if(pinned.current||messages.at(-1)?.isMe){log.current.scrollTop=log.current.scrollHeight;show(0)}
  else if(!muted)show(n=>n+1)
 },[messages.at(-1)?.id,filter,muted])
 async function send(value:string,quick=false){
  const clean=value.trim()
  if(!clean||busy||remote&&state!=='ready')return
  wait(true)
  try{
   if(remote){
    const {fs,db}=await getFirebase()
    await fs.addDoc(fs.collection(db,'rooms',room,'messages'),{uid:user!.uid,text:clean,created:fs.serverTimestamp()})
   }else social.sendMessage(channelId,me,clean)
   if(!quick)type('')
   find('');toggle(false);pinned.current=true;playClick()
  }catch{showToast(msg('บันทึกข้อความไม่สำเร็จ ลองอีกครั้ง','Message failed. Please retry.'))}
  finally{wait(false)}
 }
 const ready=!remote||state==='ready'
 return <section className={'chat-panel thread'+(compact?' compact':'')}>
  <div className="thread-head"><b>{title}</b>
   <button type="button" aria-pressed={search} onClick={()=>{toggle(!search);find('')}}>{msg('ค้นหา','Search')}</button>
   {remote&&<button onClick={()=>mute(!muted)}>{muted?msg('แสดง','Show'):msg('ซ่อนคู่แข่ง','Mute')}</button>}
  </div>
  <small>{!remote?msg('บันทึกในเบราว์เซอร์นี้เท่านั้น · ไม่ส่งถึงคนอื่น','Local notes · not delivered to others'):
   state==='ready'?msg('เชื่อมต่อแล้ว · เฉพาะผู้เล่นสองฝ่าย','Connected · Players only'):state==='loading'?msg('กำลังเชื่อมต่อ…','Connecting…'):state==='offline'?msg('ออฟไลน์','Offline'):msg('เชื่อมต่อไม่ได้','Unavailable')}
   {remote&&state==='error'&&<button onClick={()=>{status('loading');refresh(n=>n+1)}}>{msg('ลองอีกครั้ง','Retry')}</button>}</small>
  {search&&<input autoFocus type="search" value={filter} onChange={e=>find(e.target.value)} placeholder={msg('ค้นหาในข้อความล่าสุด','Search recent messages')}/>}
  <div className="chat-list" role="log" aria-label={title} ref={log} onScroll={e=>{const l=e.currentTarget;pinned.current=l.scrollHeight-l.clientHeight-l.scrollTop<32;if(pinned.current)show(0)}}>
   {!view.length&&<p>{filter?msg('ไม่พบข้อความ','No matches'):msg('ยังไม่มีข้อความ','No messages yet')}</p>}
   {view.map(m=><article key={m.id} className={m.isMe?'mine':''}>
    <div><b>{m.sender}</b><time>{m.ts?new Date(m.ts).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit'}):'…'}</time></div>
    <span>{m.text}</span>
    <footer><button onClick={()=>{type(('› '+m.text.slice(0,55)+' — '+text).slice(0,240));input.current?.focus()}}>{msg('อ้างอิง','Quote')}</button>
     {!m.isMe&&<button aria-label={msg('บันทึกรายงาน','Log report')} onClick={()=>{submitReport(channelId+' '+m.id,'chat',m.text);showToast(msg('บันทึกรายงานไว้ในเครื่องแล้ว','Report saved on device'))}}><FlagIcon size={12}/></button>}
    </footer>
   </article>)}
  </div>
  {!!newer&&<button onClick={()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;show(0)}}>↓ {newer} {msg('ข้อความใหม่','new')}</button>}
  <div className="chat-chips">{(remote?(th?['ขอให้สนุก','เดินสวยมาก','ขอบคุณ','เล่นอีกไหม?']:['Good luck!','Nice move!','Good game','Rematch?']):(th?['เปิดเกม','กลางเกม','ท้ายเกม']:['Opening','Middlegame','Endgame'])).map(q=><button key={q} disabled={!ready||busy} onClick={()=>{if(remote)send(q,true);else{type((q+' · '+text).slice(0,240));input.current?.focus()}}}>{q}</button>)}</div>
  <form onSubmit={e=>{e.preventDefault();if(!busy)send(text)}}>
   <input ref={input} value={text} maxLength={240} onChange={e=>type(e.target.value)} disabled={busy} placeholder={remote?msg('พิมพ์ข้อความ…','Message…'):msg('เขียนบันทึก…','Write a note…')}/>
   <button disabled={busy||!text.trim()||!ready}>{remote?msg('ส่ง','Send'):msg('เก็บ','Save')}</button>
  </form>
  {text.length>175&&<small>{text.length}/240</small>}
 </section>
}
