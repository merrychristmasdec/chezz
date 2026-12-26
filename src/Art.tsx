import { useId } from 'react'

export const characters=['Nacho the cat','Sir Ribbit','Ducky G','Boo Barry','Cosmic Bean','Captain Ham','Trash Panda','Honey Bear']
const colors=['#ffbc68','#99dcab','#88cbff','#c4adff','#94d8e7','#fb94b5','#f7db73','#c9d28a']
const ink='#211e23'
function Eyes({y=45,x=29,angry=false}:{y?:number,x?:number,angry?:boolean}){
  return <g fill={ink}><ellipse cx={x} cy={y} rx="2.7" ry="5"/><ellipse cx={80-x} cy={y} rx="2.7" ry="5"/>
    {angry&&<path d="M21 35l12 5m14 0 12-5" fill="none" strokeWidth="4"/>}</g>
}
function Shades(){
  return <g fill={ink}><path d="M9 37h62l-3 4c-1 16-20 19-25 6l-2-5h-2l-2 5c-5 13-24 10-25-6Z"/>
  <path stroke="#fff" strokeWidth="2.6" d="m19 45 5-5m0 7 7-7m19 5 5-5m0 7 7-7"/></g>
}
export function Avatar({id,size=48}:{id:number,size?:number}){
  const clip=useId()
  return <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={{borderRadius:'50%',background:colors[id],flexShrink:0}}>
    <defs><clipPath id={clip}><circle cx="40" cy="40" r="40"/></clipPath></defs>
    <g clipPath={'url(#'+clip+')'} stroke={ink} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
    {id===0&&<g transform="rotate(-7 40 40)">
      <path fill="#f48532" d="M13 78Q4 61 12 39L12 14Q14 8 30 24Q40 21 50 24Q67 8 68 15L68 39Q76 60 67 78Z"/>
      <path fill="#ffbab2" stroke="none" d="m17 20 1 12 8-6m37-6-1 12-8-6"/>
      <path fill="#fff1cb" stroke="none" d="M16 80Q23 55 40 54Q57 55 65 80"/>
      <path d="M35 25l1 6m7-6-1 6M8 50l10 2m-9 6 10-2m52-6-9 2m8 6-8-2"/>
      <Eyes angry/><path fill="none" d="M32 54q5 6 8-1 4 7 8 1"/><path d="m37 50 3 3 3-3Z"/>
    </g>}
    {id===1&&<g>
      <path fill="#80ca49" d="M7 55q0-9 6-14C7 22 27 15 35 30h10c9-15 28-6 23 11q6 6 6 14C74 82 7 82 7 55Z"/>
      <g fill="white"><circle cx="24" cy="36" r="10"/><circle cx="56" cy="36" r="10"/></g>
      <Eyes x={26} y={37}/><path fill="#ffcd43" d="m29 26-2-13 8 5 5-11 5 11 8-5-2 13Z"/>
      <path d="M23 54q20 9 34-1" fill="none"/><path fill="#fc9198" d="M40 58v4q6 11 10-5Z"/>
    </g>}
    {id===2&&<g transform="rotate(7 40 40)">
      <path fill="#ffd43e" d="M13 84q-3-12 6-18C1 42 17 22 32 20l-4-9q9 0 12 8l8-8-1 10q26 6 20 34L61 66q9 6 6 18"/>
      <path fill="#ff8839" d="M28 54q8-9 21-2l13 4q4 6-5 7-17 7-29-1-6-4 0-8Z"/>
      <path d="M32 58q12 3 23-1" fill="none"/><Shades/>
    </g>}
    {id===3&&<g transform="rotate(9 40 40)">
      <path fill="#fffaf0" d="M11 71V42a29 29 0 0 1 58 0v30q-3 7-12-3-10 16-17 1-9 12-15-2-10 10-14 3Z"/>
      <Eyes y={39} x={27}/><path d="M38 45q5 3 11-2" fill="none"/><path fill="#fa8b96" d="M40 46q3 16 9-2Z"/>
      <path stroke="#ffadad" strokeWidth="5" d="M18 47h4m34 0h4"/>
    </g>}
    {id===4&&<g><path fill="#92eb8b" d="M40 75C25 75 7 51 9 33c4-31 58-31 62 0 2 18-17 42-31 42Z"/>
      <path fill={ink} d="M19 34q18 1 15 19-16-2-15-19Zm42 0Q43 35 46 53q16-2 15-19Z"/>
      <path stroke="white" d="M23 39l3 3m26 0 3-3"/><path fill="none" d="M36 60q4 3 8 0"/>
      <path fill="#bd85fd" d="M16 25Q30 0 57 15l-5 10q-22-3-36 4Z"/></g>}
    {id===5&&<g><path fill="#ffacc2" d="M16 31Q4 6 30 21q10-3 20 0 27-15 14 10c30 55-78 55-48 0Z"/>
      <Eyes angry y={43}/><ellipse fill="#fa778e" cx="40" cy="54" rx="13" ry="9"/>
      <path strokeWidth="4" d="M35 53v3m10-3v3"/><path d="M19 24l3 2m36 0 3-2"/></g>}
    {id===6&&<g transform="rotate(-8 40 40)"><path fill="#9a9cad" d="M9 49Q4 4 22 14l9 8h18l9-8q18-8 13 35-4 23-31 25Q13 72 9 49Z"/>
      <path fill="#fff8e1" d="M10 55Q40 27 70 55 58 74 40 74T10 55Z"/>
      <path fill={ink} d="M11 46q6-17 22-7 9 19-22 17Zm58 0q-6-17-22-7-9 19 22 17Z"/>
      <path stroke="white" d="m21 44 7 3m24 0 7-3"/><path fill={ink} d="m35 55 10 0-5 5Z"/><path fill="none" d="M37 64q6 2 9-2"/></g>}
    {id===7&&<g><g fill="#b67a53"><circle cx="17" cy="25" r="11"/><circle cx="63" cy="25" r="11"/><circle cx="40" cy="47" r="30"/></g>
      <ellipse fill="#ffe0ae" cx="40" cy="56" rx="14" ry="11"/><path d="m35 51 10 0-5 5Z"/><path d="M33 60h14"/><Eyes y={40} x={26}/></g>}
    </g>
  </svg>
}

export function Hero(){
  return <svg className="hero-art" viewBox="0 0 540 362" role="img" aria-label="A smug knight wearing sunglasses surprises a startled black pawn on a chessboard.">
    <defs>
      <linearGradient id="ivory" x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#fffef3"/><stop offset="1" stopColor="#f7eac8"/></linearGradient>
      <linearGradient id="black" x1="0" y1="0" x2=".7" y2="1"><stop stopColor="#555562"/><stop offset="1" stopColor="#252731"/></linearGradient>
    </defs>
    <ellipse cx="268" cy="304" rx="233" ry="31" fill="#060906" opacity=".54"/>
    <g fill="none" stroke="#899586" strokeWidth="2.4" strokeLinecap="round" opacity=".6">
      <path strokeDasharray="6 8" d="M49 205Q-9 90 70 98c44 5 7 41-4 2S121 42 152 54M456 194c95-28 47-70 22-49-17 15 16 41 35 9"/>
    </g>
    <g stroke="#101211" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M16 265 213 186l298 53-1 19-196 93-298-67Z" fill="#58794a"/>
      <path d="m314 334 196-94v17l-196 94Z" fill="#324835"/>
      {Array.from({length:30},(_,i)=>{
        const x=i%6,y=Math.floor(i/6)
        return <path key={i} d={'M'+(16+49.65*x+39.4*y)+' '+(265+11.5*x-15.8*y)+'l49.8 11.6 39.5-15.9-49.8-11.6Z'} fill={(x+y)%2?'#eee6be':'#84b767'} strokeWidth=".55" stroke={(x+y)%2?'#eee6be':'#84b767'}/>
      })}
      <path d="M16 265 213 186l298 53-197 95Z" fill="none"/>
      <ellipse cx="209" cy="264" rx="117" ry="21" fill="#13190e" stroke="none" opacity=".36"/>
      <ellipse cx="379" cy="276" rx="75" ry="13" fill="#13190e" stroke="none" opacity=".4"/>
      <g transform="rotate(-8 194 205)">
        <path fill="#a1a189" d="M126 222q-20-30-8-73l-19 4q-1-21 23-49l-19-2q15-29 42-36l-15-12q18-13 52-4l-1-18q36 1 53 34l-33 166Z"/>
        <path fill="url(#ivory)" d="M131 222q-17-68 24-116l-6-18 28-9q1-40-8-52 35 6 48 40l17-1-1-29q23 14 24 40l16 14-4 16 39 41q10 17-2 35l-12 12q-11 10-30-1l-38-22q-10 24 21 56Z"/>
        <path fill="#d5c6a7" stroke="none" d="M135 218q-10-52 18-101-13 61 12 101Zm81-64 51 31 23 11q-10 2-25-5l-39-23q-9 10 3 33-22-23-13-47Z"/>
        <path fill="#ffb095" strokeWidth="3" d="M182 45q15 8 20 23l-13 4Z"/>
        <path d="M167 127q-11 22-10 43m29-81 13-8m43 2 9 5" fill="none" strokeWidth="4"/>
        <path fill="#161821" d="m160 102 112-3 4 11-5 1q-2 26-22 23-8-1-15-18l-6 1q-2 27-22 25-16-1-21-28l-25-4Z"/>
        <path d="m195 120 9-10m-2 16 13-16m29 7 7-8m-1 14 12-14" stroke="#fff" strokeWidth="4"/>
        <ellipse cx="289" cy="157" rx="4" ry="7" transform="rotate(-34 289 157)" fill="#121415" stroke="none"/>
        <path d="M250 171q14 12 28 6m-30-2 4-7" fill="none" strokeWidth="4.5"/>
        <path fill="#fb8393" d="M261 178q0 27 18 19 9-6 1-20-8 4-19 1Z" strokeWidth="4"/>
        <path d="m271 181 2 6" strokeWidth="2.5"/>
        <path d="M121 229q-8-20 11-20l112 6q15 1 10 20l14 11q14 21-6 26L111 264q-20-5-4-23Z" fill="url(#ivory)"/>
        <path d="m119 229 135 6m-145 9 125 7" fill="none" strokeWidth="4"/>
        <path d="m112 255 150 8" stroke="#c9b898" strokeWidth="6"/>
      </g>
      <g transform="rotate(12 390 219)">
        <path d="M337 270q-4-10 7-18 24-14 23-54h48q-6 29 22 54 12 12 5 20-20 8-105-2Z" fill="url(#black)"/>
        <rect x="328" y="261" width="122" height="22" rx="10" fill="#3b3b47"/>
        <rect x="350" y="196" width="81" height="18" rx="9" fill="#484957"/>
        <circle cx="390" cy="152" r="51" fill="url(#black)"/>
        <path d="M356 124q11-14 29-14m-17 139 7-17m-35 37h23" stroke="#797987" fill="none" strokeWidth="5"/>
        <g fill="#fff8e3" strokeWidth="3.5">
          <ellipse cx="368" cy="153" rx="12" ry="17"/><ellipse cx="397" cy="150" rx="13" ry="19"/>
        </g>
        <ellipse cx="363" cy="153" rx="4" ry="7" fill="#17151c" stroke="none"/><ellipse cx="392" cy="150" rx="4" ry="7" fill="#17151c" stroke="none"/>
        <path d="m353 132 14-6m25-5 15 6" fill="none" strokeWidth="4"/>
        <ellipse cx="381" cy="181" rx="7" ry="9" fill="#15151b" strokeWidth="3"/>
        <path fill="#84d8ff" d="M421 145q-17 22 0 23 14-2 0-23Z" strokeWidth="3"/>
      </g>
      <path d="M406 81l10-37 13 6-16 32Zm20 10 25-28 10 12-28 21Z" fill="#ffbb59" strokeWidth="3"/>
      <path d="M77 149q1 19 20 23-18 4-20 23-5-21-22-23 18-4 22-23ZM305 31q3 22 23 25-20 3-23 23-3-20-22-23 19-3 22-25Z" fill="#bdf469" strokeWidth="3"/>
      <path d="M479 176q3 14 15 17-12 2-15 17-2-14-14-17 12-3 14-17Z" fill="#fff2bb" strokeWidth="3"/>
    </g>
  </svg>
}
