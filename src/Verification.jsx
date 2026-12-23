import React, {useId,useRef,useState} from "react";
import {ShieldCheck} from "lucide-react";

// The provider owns verification. The visual cells mirror one ordinary, autofillable input.
export function Verification({label,value,onChange,state="idle",max=10,onVerify}){
 const id=useId(), input=useRef(null),[selection,select]=useState([0,0]);
 const n=Math.max(6,value.length), split=Math.ceil(n/2);
 const sync=e=>select([e.target.selectionStart||0,e.target.selectionEnd||0]);
 const dots=(start,end)=>Array.from({length:end-start},(_,j)=>{
   const i=start+j, selected=selection[0]===selection[1]?i===Math.min(n-1,selection[0]):i>=selection[0]&&i<selection[1];
   return <span key={i} className={selected?"cursor":""}>{value[i]||<i/>}</span>;
 });
 function update(e){
   const raw=e.target.value, next=raw.replace(/[^0-9]/g,"");
   if(next.length>max){e.target.value=value;return}
   const at=raw.slice(0,e.target.selectionStart).replace(/[^0-9]/g,"").length;
   onChange(next);select([at,at]);
   if(raw!==next)requestAnimationFrame(()=>input.current?.setSelectionRange(at,at));
 }
 return <div className="bp-verify" data-phase={state}>
   <label htmlFor={id}><ShieldCheck size={16} aria-hidden="true"/>{label}</label>
   <div className="bp-cells" style={{"--digits":n}}>
     <input id={id} ref={input} aria-label={label} aria-invalid={state==="error"} autoComplete="one-time-code"
       type="text" inputMode="numeric" spellCheck={false} autoCapitalize="off" readOnly={state==="checking"}
       value={value} onChange={update} onSelect={sync} onFocus={sync} onClick={e=>{
         const nodes=[...e.currentTarget.parentElement.querySelectorAll(".bp-half>span")];
         if(!e.detail||e.currentTarget.selectionStart!==e.currentTarget.selectionEnd)return;
         const i=nodes.findIndex(el=>{const b=el.getBoundingClientRect();return b.left+b.width*.65>e.clientX});
         const at=Math.min(i<0?n:i,value.length);e.currentTarget.setSelectionRange(at,at);select([at,at])
       }} onKeyDown={e=>{if(e.key==="Enter"&&onVerify&&!e.nativeEvent.isComposing){e.preventDefault();onVerify()}}}/>
     <div className="bp-digit-rail" aria-hidden="true">
       <div className="bp-half">{dots(0,split)}</div>
       <span className="bp-seam">{state==="error"?"!":"–"}</span>
       <div className="bp-half">{dots(split,n)}</div>
     </div>
   </div>
   <span role="status" className="screen-only-label">{state==="checking"?"Checking code":state==="error"?"Code could not be verified":""}</span>
 </div>
}

// Authentication events may replace the login view before the promise settles.
// Keep the short, non-blocking acknowledgement outside that view. Never copy the code.
export function acknowledgeCode(){
 const el=document.createElement("div");el.className="bp-verified";el.setAttribute("role","status");
 const icon=document.createElement("span");icon.setAttribute("aria-hidden","true");el.append(icon,"Verified");
 document.body.append(el);setTimeout(()=>el.remove(),1600);
}
