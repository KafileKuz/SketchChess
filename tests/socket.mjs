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
 const [p,q]=await Promise.all([connect(b,j),connect(c,j)])
 const black=p.state.me==='b'?p:q, view=p===black?q:p
 assert.equal(view.state.me,'watch')
 await w.until(active)
 assert.equal((await live()).some(x=>x.code===id),false)
 console.log('PASS private pairing, racing seats and hidden listing')
 view.act('move','e2e4'); await view.until(x=>x.type==='error')
 black.act('move','e7e5');await black.until(x=>x.error==='turn')
 w.act('move','e2e5');await w.until(x=>x.error==='illegal')
 w.act('move','e2e4');await black.until(x=>x.moves?.[0]==='e4')
 w.close();await black.until(x=>x.present?.w===false)
 black.act('move','e7e5');await black.until(x=>x.moves?.length===2)
 const back=await connect(a,j)
 assert.equal(back.state.me,'w');assert.deepEqual(back.state.moves,['e4','e5'])
 console.log('PASS legality, spectator, turn, disconnect, server history and seat recovery')
 back.act('resign');await black.until(x=>x.winner==='b')
 black.act('again');await back.until(x=>x.again==='b')
 back.act('again');await black.until(x=>x.round===2)
 assert.equal(black.state.me,'w')
 await back.until(x=>x.round===2)
 black.act('draw');await back.until(x=>x.offer==='w')
 back.act('draw');await black.until(x=>x.reason==='agreed')
 console.log('PASS resign, rematch, color swap and draw')
 if(url.startsWith('http://127.')){
  const x=await connect(a,'mode=quick&min=5')
  const y=await connect(b,'mode=quick&min=3')
  assert.notEqual(x.state.code,y.state.code)
  const z=await connect(c,'mode=quick&min=5')
  assert.equal(z.state.code,x.state.code)
  await x.until(active)
  assert.ok((await live()).some(t=>t.code===x.state.code))
  z.act('resign');await x.until(t=>t.status==='over')
  y.act('cancel')
  assert.ok(!(await live()).some(t=>t.code===x.state.code))
  console.log('PASS queue matches by time, real public listing, results removed')
 }
}finally{for(const s of all)s.terminate()}

