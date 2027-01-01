import {useState,useEffect} from 'react'
import {useLang} from '../i18n'
const listeners=new Set<(text:string)=>void>()
export function showToast(msg:string){listeners.forEach(f=>f(msg))}
export function ToastHost(){
 const {lang}=useLang()
 const [queue,push]=useState<string[]>([])
 const [hold,pause]=useState(false)
 const current=queue[0]
 const dismiss=()=>push(q=>q.slice(1))
 useEffect(()=>{
  const append=(text:string)=>push(q=>q.at(-1)===text?q:[...q.slice(0,5),text])
  listeners.add(append)
  return ()=>{listeners.delete(append)}
 },[])
 useEffect(()=>{
  if(!current||hold)return
  const timer=setTimeout(dismiss,Math.min(8500,2900+current.length*36))
  return ()=>clearTimeout(timer)
 },[current,hold])
 return <div aria-live="polite" role="status">{current&&<div key={current} className="toast show inbox-note" onMouseEnter={()=>pause(true)} onMouseLeave={()=>pause(false)}><span>{current}</span>{queue.length>1&&<small>+{queue.length-1}</small>}<button onClick={()=>{pause(false);dismiss()}} aria-label={lang==='th'?'ปิดข้อความ':'Dismiss'}>×</button></div>}</div>
}
