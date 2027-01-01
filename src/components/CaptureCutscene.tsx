import { Piece, type PieceCode } from '../chess/pieces'
import type { SpecialCaptureEvent } from '../game/useBoardGame'
import { useLang } from '../i18n'
const copy={queen:['กินควีน','Queen captured'],enpassant:['กินผ่าน','En passant'],sniper:['กินตามแนวทแยง','Diagonal capture'],promo_cap:['กินและเลื่อนขั้น','Capture & promotion']}
export function CaptureCutscene({event,prismatic=false}:{event:SpecialCaptureEvent|null;prismatic?:boolean}){
 const {lang}=useLang()
 if(!event)return null
 return <div key={event.key} className={'capture-slip '+event.kind} role="status">
  <Piece code={(event.color+event.piece) as PieceCode} size={38}/>
  {prismatic?'◇ ':''}{copy[event.kind][lang==='th'?0:1]}
 </div>
}
