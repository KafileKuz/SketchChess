// Original two-ink illustration. The chessboard uses a single vanishing point.
export function KnightPrint(){
 const rows=[352,363,376,392,412,438,472,518,582]
 const x=(i:number,y:number)=>260+(i-4)*(y-225)*.28
 return <svg className="knight-print" viewBox="0 0 520 520" fill="none" aria-hidden="true">
  <defs>
   <pattern id="etch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><path stroke="#202d42" strokeWidth="1.6" d="M1 0v5"/></pattern>
   <pattern id="dawn" width="5" height="6" patternUnits="userSpaceOnUse"><path stroke="#ffbd79" strokeWidth="1" d="M0 1h5"/></pattern>
   <path id="glint" d="M0 -13Q1 -1 10 0Q1 1 0 13Q-1 1 -10 0Q-1 -1 0 -13" fill="#ffda96"/>
   <clipPath id="skyDisc"><circle cx="254" cy="218" r="151"/></clipPath>
  </defs>
  <g stroke="#f9ddaf" opacity=".55"><circle cx="254" cy="218" r="167" strokeDasharray="2 6"/><circle cx="254" cy="218" r="177" strokeWidth=".7"/><path d="M38 218h438M254 26v343" strokeDasharray="17 4 3 4"/></g>
  <g clipPath="url(#skyDisc)"><path fill="#ee8356" d="M66 50h360v340H66z"/><path fill="url(#dawn)" d="M60 70h380v310H60z"/>
  <path fill="#253651" d="M80 275l38 -18 24 6 49 -31 123 28 51 -34 20 13 48 -35v170H62Z"/>
  <path fill="#405879" d="M80 297l52 -16 34 4 47 -23 142 25 32 -9 53 27v66H64Z"/>
  </g>
  <g fill="#f5e0b7">{[[72,126],[129,62],[418,139],[453,242],[101,318],[380,51],[48,287],[396,306],[471,172]].map(([a,b],i)=><use key={i} href="#glint" transform={'translate('+a+' '+b+') scale('+(i%3===0?1.1:.57)+')'}/>)}</g>
  <g stroke="#efdab7" opacity=".52"><path d="M63 178q38 -4 81 0m-104 9h67m236 114h112m-29 -9h47M94 333h349M55 343h420"/>
  {rows.slice(1).map((bottom,r)=>Array.from({length:18},(_,i)=>{const top=rows[r],c=i-5;return <polygon key={c} points={x(c,top)+','+top+' '+x(c+1,top)+','+top+' '+x(c+1,bottom)+','+bottom+' '+x(c,bottom)+','+bottom} fill={(r+i)%2?'#19283e':'#9cabb9'}/>}))}
  </g>
  <ellipse cx="263" cy="422" rx="149" ry="19" fill="#102037" opacity=".8"/>
  <g stroke="#1a2538" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="#fff1ce">
   <path d="M235 98Q350 85 381 243Q387 303 355 356L303 351 243 127Z"/>
   <path fill="url(#etch)" d="M248 104Q365 94 380 259Q383 318 352 349L309 339 257 126Z"/>
   <path d="M178 361C174 289 268 263 256 199Q241 229 201 235L178 258Q167 266 140 250L124 228Q122 217 146 194L179 148Q181 124 204 111L197 64Q221 75 233 100L257 59Q269 83 264 106C365 139 349 250 358 295Q365 329 344 361Z"/>
   <path fill="url(#etch)" strokeWidth="2" d="M251 115Q332 135 331 262L344 352H202Q257 323 274 290C303 237 265 204 274 163Q269 131 251 115ZM138 239Q155 249 166 230L203 215Q237 210 256 191Q250 217 204 233L177 257Q155 261 138 239Z"/>
   <path d="M204 110Q230 107 237 119M221 128Q203 126 182 151M237 106L254 79 249 105M181 197L160 212M185 238Q166 253 148 242M220 223Q251 204 256 179M274 182Q289 236 244 278M253 123Q306 149 305 201" fill="none" strokeWidth="3"/>
   <path fill="#16283a" d="M189 161Q193 146 210 149Q204 162 189 161ZM143 224q0 -10 11 -9l-5 10z" strokeWidth="2"/>
   <circle cx="199" cy="153" r="2.1" fill="#fff5ce" stroke="none"/>
   <path d="M215 348Q279 312 299 258M326 200Q339 286 313 334M278 122Q319 147 328 184" fill="none" strokeWidth="3"/>
   {Array.from({length:9},(_,i)=><path key={i} strokeWidth="2" d={'M'+(332+i*3-i*i*.31)+' '+(168+i*19)+'l'+(22+i)+' -11'}/>)}
   <path d="M180 346H344Q361 346 353 362H170Q162 346 180 346Z"/>
   <path d="M176 362H348Q344 382 376 393H147Q182 380 176 362Z"/>
   <path fill="url(#etch)" strokeWidth="2.5" d="M174 368H349L357 381H166Z"/>
   <path d="M151 387H371Q382 387 384 397L388 415Q388 422 380 422H140Q132 422 134 413L138 396Q140 387 151 387Z"/>
   <path fill="url(#etch)" d="M136 408H386L388 422H133Z" strokeWidth="3"/>
   <path d="M242 395H371M150 395h35" strokeWidth="2"/>
  </g>
  <g className="print-orbit" stroke="#ffdc94" strokeWidth="2" strokeLinecap="round"><path pathLength="1" d="M104 266C-83 455 497 287 452 171Q446 159 407 163"/><path d="M419 155l-13 8 15 6"/></g>
  <use href="#glint" x="385" y="274" className="print-star"/>
 </svg>
}
