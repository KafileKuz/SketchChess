import type { Fx, FxKind } from './tactics'
import { useLang } from '../i18n'

const copy:Partial<Record<FxKind,[string,string]>>={
 doublecheck:['รุกสองทาง','Double check'],discovered:['เปิดทางรุก','Discovered check'],
 royalfork:['ม้ารุกคิงและควีน','Royal fork'],fork:['โจมตีหลายเป้าหมาย','Fork'],
 skewer:['แทงทะลุ','Skewer'],pin:['ตรึงหมาก','Pin'],sniper:['รุกแนวทแยง','Diagonal check'],
 ram:['เรือรุก','Rook check'],gaze:['ควีนรุก','Queen check'],promotion:['เลื่อนเป็นควีน','Promotion'],
 underpromotion:['เลื่อนขั้น','Underpromotion'],queenfall:['กินควีน','Queen captured'],
 david:['เบี้ยกินหมากใหญ่','Pawn takes a major piece'],enpassant:['กินผ่าน','En passant'],castle:['เข้าป้อม','Castling'],
 pig:['เรือบุกแถวเจ็ด','Rook on the seventh'],bongcloud:['คิงออกเร็ว','Early king move'],botez:['ควีนถูกโจมตี','Queen under attack'],
 kingwalk:['เดินคิง','King move'],stalemate:['เสมอเพราะอับ','Stalemate']
}
export function FxBanner({ fx }: { fx: Fx & { prismatic?: boolean } }) {
 const {lang}=useLang()
 const label=copy[fx.kind]?.[lang==='th'?0:1]||fx.title
 const squares=[...new Set([fx.src,...fx.targets])].slice(0,4)
 return <div className={'fx-banner'+(fx.prismatic?' prismatic':'')} role="status" style={{'--c':fx.color} as React.CSSProperties}>
  <div className="t">{label}</div><div className="s">{squares.join(' · ')}</div>
 </div>
}
