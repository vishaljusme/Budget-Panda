import React,{useRef,useState} from "react";
export function holdPreference(){
 try{return localStorage.getItem("bp.holdDelete")==="on"}catch{return false}
}
export function HoldSetting(){
 const [active,set]=useState(holdPreference),[failed,error]=useState(false);
 return <div><div className="bp-hold-setting">Hold to confirm entry deletion
   <button type="button" className="bp-show-switch" aria-pressed={active} aria-label="Hold to confirm entry deletion"
    onClick={()=>{try{localStorage.setItem("bp.holdDelete",active?"off":"on");set(!active);error(false)}catch{error(true)}}}><span/></button></div>
   {failed&&<small role="alert">This browser could not save your choice.</small>}</div>;
}
// Optional pointer guard after the existing review step. Nothing deletes on a timer.
// Keyboard and screen-reader activation use the explicit review button as before.
export default function EntryAction({busy,confirm,children}){
 const start=useRef(null),allowed=useRef(false),[hold]=useState(holdPreference);
 function cancel(e){
  e.currentTarget.removeAttribute("data-holding");
  start.current=null;allowed.current=false;
 }
 const extra=confirm&&hold?{
  onPointerDown:e=>{
    if(!e.isPrimary||e.button!==0)return;
    start.current=performance.now();allowed.current=false;
    e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.setAttribute("data-holding","");
  },
  onPointerMove:e=>{
    if(start.current===null)return;
    const a=e.currentTarget.getBoundingClientRect();
    if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)cancel(e)
  },
  onPointerCancel:cancel,onBlur:cancel,onContextMenu:e=>e.preventDefault(),
  onPointerUp:e=>{
    allowed.current=start.current!==null&&performance.now()-start.current>=750;
    start.current=null;e.currentTarget.removeAttribute("data-holding")
  },
  onClick:e=>{if(e.detail>0&&!allowed.current)e.preventDefault();allowed.current=false}
 }:{};
 return <button type="submit" className={"btn "+(confirm?"danger":"purple")+(hold&&confirm?" bp-hold":"")} disabled={busy} aria-busy={busy} {...extra}>
   {hold&&confirm&&!busy?"Hold to confirm · ":""}{children}
 </button>
}
