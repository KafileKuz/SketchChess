import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const WebSocket=createRequire(import.meta.url)('ws')
const url=process.argv[2]||'http://127.0.0.1:8797'
const all=[]
async function login(){
 const r=await fetch(url+'/api/chess/session',{method:'POST',headers:{origin:url}})
 assert.equal(r.status,204)
 return r.headers.get('set-cookie').split(';')[0]
}
async function connect(cookie,params){
 const sock=new WebSocket(url.replace('http','ws')+'/api/chess/socket?'+params,{origin:url,headers:{cookie}})
 all.push(sock)
 const frames=[]
 let pending
 sock.on('message',b=>{
   const frame=JSON.parse(b.toString())
   if(frame.type==='state')sock.state=frame
   frames.push(frame)
   pending?.()
 })
 sock.on('error',e=>console.error(e.message))
 sock.on('close',(code,reason)=>{sock.closed=code+' '+reason; pending?.()})
 sock.until=condition=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('no response for '+params+' '+sock.closed)),9000)
   pending=()=>{
     const i=frames.findIndex(condition)
     if(i<0&&!sock.closed)return
     clearTimeout(timer);pending=null
     if(i<0)reject(Error(sock.closed))
     else resolve(frames.splice(0,i+1).at(-1))
   }
   pending()
 })
 sock.act=(type,uci)=>sock.send(JSON.stringify({type,uci,ply:sock.state.moves.length,round:sock.state.round}))
 await sock.until(f=>f.type==='state')
 return sock
}
const live=async()=>await (await fetch(url+'/api/chess/live')).json()
const active=s=>s.status==='playing'
try{
 const [a,b,c]=await Promise.all([login(),login(),login()])
 const w=await connect(a,'mode=create&min=3')
 const id=w.state.code
 assert.equal(w.state.status,'waiting')
 const j='mode=join&room='+id

 const black=await connect(b,j)
 await w.until(active)
 const start=Date.now()
 const r=await new Promise((resolve,reject)=>{
   let keep=setInterval(()=>{for(const s of [w,black])s.send('{"type":"ping"}')},21000)
   let guard=setTimeout(()=>{clearInterval(keep);reject(new Error('alarm timeout'))},210000)
   black.on('message',b=>{const f=JSON.parse(b);if(f.reason==='time'){clearTimeout(guard);clearInterval(keep);resolve(f)}})
 })
 assert.equal(r.status,'over');assert.equal(r.winner,'b');assert.equal(r.left.w,0)
 console.log('PASS live 3-minute clock expiration delivered by server after '+((Date.now()-start)/1000).toFixed(1)+' seconds')
}finally{for(const s of all)s.terminate()}
