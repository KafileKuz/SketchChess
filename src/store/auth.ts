import {openSave} from './player'
import {useSyncExternalStore} from 'react'

export interface UserProfile {
  uid:string
  name:string
  username?:string
  isGuest:boolean
  avatar?:string
  banner?:string
}
export const accountUrl='https://id.crafticalstudio.com/profile?client=chess'
const subs=new Set<()=>void>()
function subscribe(fn:()=>void){subs.add(fn);return ()=>{subs.delete(fn)}}
function guest():UserProfile|null{
  try{
    const g=JSON.parse(localStorage.getItem('sketch.guest')||'null')
    if(g?.isGuest===true && typeof g.name==='string' && /^guest-[\da-f-]{36}$/.test(g.uid))return g
  }catch{}
  return null
}
let user:UserProfile|null=guest()
export const getUser=()=>user
function show(next:UserProfile|null){
  user=next
  if(user && !user.isGuest)localStorage.removeItem('sketch.guest')
  subs.forEach(f=>f())
}
let refreshId=0,boot=true
export async function syncAccount(){
  const id=++refreshId
  if(location.hostname!=='sketchchess.crafticalstudio.com')return
  try{
    const res=await fetch('/api/session',{cache:'no-store',signal:AbortSignal.timeout(4500)})
    if(!res.ok)throw Error()
    const {user:u}=await res.json()
    if(id!==refreshId)return
    if(!boot&&(user&&!user.isGuest?user.uid:null)!==(u?.id??null)){location.reload();return}
    if(boot&&u)await openSave(u.id)
    boot=false
    show(u?{uid:u.id,name:u.displayName,username:u.username,isGuest:false,avatar:u.avatar,banner:u.banner}:guest())
  }catch{if(id===refreshId&&boot){boot=false;show(guest())}}
}
window.addEventListener('pageshow',event=>{if(event.persisted)void syncAccount()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void syncAccount()})
export function craftHref(signup=false){
  const back=/^#\/(login|signup)/.test(location.hash)?sessionStorage.getItem('craft.return')||'/#/home':location.pathname+location.search+location.hash
  return '/craft/start?mode='+(signup?'signup':'login')+'&returnTo='+encodeURIComponent(back)
}
export async function continueAsGuest(displayName?:string){
  const g={uid:'guest-'+crypto.randomUUID(),name:displayName?.trim().slice(0,32)||'Guest',isGuest:true}
  localStorage.setItem('sketch.guest',JSON.stringify(g))
  show(g)
  return g
}
export function updateUserName(name:string){
  if(!user?.isGuest || !name.trim())return
  const g={...user,name:name.trim().slice(0,32)}
  localStorage.setItem('sketch.guest',JSON.stringify(g))
  show(g)
}
export async function logOut(){
  if(user && !user.isGuest){
    location.assign('https://id.crafticalstudio.com/logout?client=chess')
    return
  }
  localStorage.removeItem('sketch.guest')
  show(null)
}
export function useAuth(){
  return {user:useSyncExternalStore(subscribe,getUser),continueAsGuest,logOut,updateUserName}
}
