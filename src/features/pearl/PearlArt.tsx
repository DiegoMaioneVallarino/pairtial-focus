import { useId } from 'react';
/** Original vector artwork, responsive and independent of the data/UI. */
export function PearlArt({color='#a48af1',variant=0,className='',landscape='default'}:{color?:string;variant?:number;className?:string;landscape?:'default'|'ribbon'|'streak'}) {
 const id=useId().replace(/:/g,'');
 if(landscape!=='default') return <svg className={`pf-art ${className}`} viewBox={landscape==='ribbon'?'0 0 240 400':'0 0 340 190'} preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <linearGradient id={`${id}warm1`} x1="0" y1="1" x2=".85" y2="0"><stop stopColor="#fff3e7"/><stop offset=".5" stopColor="#ffd1ad"/><stop offset="1" stopColor="#ffad71"/></linearGradient>
 <linearGradient id={`${id}warm2`} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#ffe9d6"/><stop offset=".52" stopColor="#ffae65"/><stop offset="1" stopColor="#ff8b37"/></linearGradient>
 <linearGradient id={`${id}warm3`} x1="0" y1="1" x2=".9" y2="0"><stop stopColor="#fff8f2"/><stop offset=".55" stopColor="#ffc38b"/><stop offset="1" stopColor="#ffb261"/></linearGradient>
 <linearGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" stopOpacity="0"/><stop offset=".64" stopColor="#fff" stopOpacity=".88"/><stop offset="1" stopColor="#fff"/></linearGradient>
 </defs>
 {landscape==='ribbon'?<g stroke="#fff" strokeWidth="1.1" strokeOpacity=".8">
 <path d="M-12 250 C43 246 77 146 119 164 S177 201 250 110 L250 410 H-12Z" fill={`url(#${id}warm1)`} opacity=".8"/>
 <path d="M-15 290 C48 267 87 182 132 201 S190 236 250 158 L250 410 H-15Z" fill={`url(#${id}warm2)`}/>
 <path d="M-12 321 C50 282 111 304 157 239 S213 183 250 199 L250 410 H-12Z" fill={`url(#${id}warm3)`}/>
 <path d="M-10 351 C57 328 119 315 169 274 S221 242 250 221 L250 410 H-10Z" fill={`url(#${id}warm2)`} opacity=".45"/>
 <rect y="262" width="240" height="138" fill={`url(#${id}fade)`} stroke="none"/>
 </g>:<>
 <path d="M32 150 C89 149 122 124 157 106 C181 94 194 61 217 68 C236 73 243 101 261 66 C278 32 288 19 308 30 C327 40 335 53 350 54 V190 H32Z" fill={`url(#${id}warm1)`}/>
 <path d="M98 158 C150 144 179 104 204 112 C229 120 249 101 270 77 C295 50 310 59 350 88 V190 H98Z" fill={`url(#${id}warm2)`} stroke="#fff9"/>
 <path d="M120 170 C169 150 203 136 235 120 S306 93 350 112 V190 H120Z" fill={`url(#${id}warm3)`}/>
 <rect y="70" width="340" height="120" fill={`url(#${id}fade)`}/>
 </>}
 </svg>;
 return <svg className={`pf-art ${className}`} viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs><linearGradient id={`${id}sky`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff"/><stop offset=".5" stopColor={color} stopOpacity=".13"/><stop offset="1" stopColor="#fff2eb"/></linearGradient><linearGradient id={`${id}ridge`} x1="0" y1="0" x2=".2" y2="1"><stop stopColor={color} stopOpacity=".64"/><stop offset="1" stopColor="#fff" stopOpacity=".42"/></linearGradient><linearGradient id={`${id}warm`}><stop stopColor="#ffbc84" stopOpacity=".65"/><stop offset="1" stopColor={color} stopOpacity=".24"/></linearGradient><filter id={`${id}blur`}><feGaussianBlur stdDeviation="13"/></filter></defs>
 <rect width="900" height="360" fill={`url(#${id}sky)`}/>
 {variant%3===1 ? <g fill={`url(#${id}ridge)`} stroke="#fff" strokeOpacity=".6">{[0,1,2,3,4,5].map((n)=><g key={n} transform={`translate(${n*164-40} ${80+(n%2)*45})`}><path d="M0 50 75 0 150 45 75 96Z"/><path d="M0 50 75 96 75 143 0 97Z" opacity=".7"/><path d="M75 96 150 45 150 92 75 143Z" opacity=".9"/></g>)}</g>:variant%3===2?<g stroke="#fff" fill="none" strokeOpacity=".72"><ellipse cx="450" cy="355" rx="365" ry="285" fill={`url(#${id}ridge)`}/>{[0,1,2,3,4].map(n=><ellipse key={n} cx="450" cy="355" rx={75+n*70} ry="285"/>)}{[0,1,2,3,4].map(n=><ellipse key={n} cx="450" cy={110+n*60} rx={150+n*46} ry="31"/>)}</g>:<><path d="M0 265 110 153 172 186 267 87 338 144 414 104 490 180 600 66 690 143 790 35 900 115V360H0Z" fill={`url(#${id}ridge)`} opacity=".55"/><path d="M0 285 138 198 210 234 330 119 435 213 540 180 645 235 789 35 900 150V360H0Z" fill={`url(#${id}ridge)`}/><g fill="#fff" opacity=".42"><path d="m330 119 105 94-93-34-40 14Z"/><path d="m789 35 111 115-96-54-47 18Z"/><path d="m600 66 90 77-68-28-45 13Z"/></g><path d="M0 300 Q145 190 300 270T600 245T900 170V360H0Z" fill={`url(#${id}warm)`}/><path d="M0 300 Q145 190 300 270T600 245T900 170" stroke="#fff" strokeWidth="2" fill="none"/><path d="M0 335 Q200 220 390 320T900 280V360H0Z" fill="#fff" opacity=".6" filter={`url(#${id}blur)`}/></>}
 </svg>;
}
