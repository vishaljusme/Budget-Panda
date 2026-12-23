import React,{useState,useRef,useId} from "react";
import {cash} from "./PlannerShortcut";

export function Amount({label,value,onChange,max=999999999.99,min=0,unit="₹",...rest}){
  return <label>{label} ({unit})<input required type="number" inputMode="decimal" step=".01"
    value={value} min={min} max={max} onChange={e=>onChange(e.target.value)} {...rest}/></label>;
}
export function useWrite(){
  const lock=useRef(false);
  const [busy,setBusy]=useState(false),[error,show]=useState("");
  async function write(action){
    if(lock.current)return;
    lock.current=true;setBusy(true);show("");
    try{await action()}catch(e){show(e.message||"Couldn’t save. Refresh and try again.")}
    finally{lock.current=false;setBusy(false)}
  }
  return {write,busy,warning:error?<p role="alert" className="feedback bad">{error}</p>:null};
}
export function Trend({series,label,format,compare}){
  const [hover,inspect]=useState(null);
  const key="mp"+useId().replace(/[^a-z0-9]/gi,"");
  const length=Math.max(series.length,compare?.length||0);
  const at=Math.min(length-1,hover??length-1);
  const high=Math.max(1,...series,...(compare||[])),low=Math.min(0,...series,...(compare||[]));
  const x=i=>4+392*i/Math.max(1,length-1);
  const y=n=>7+(high-n)*91/(high-low);
  const path=values=>Array.from({length},(_,i)=>(i?"L":"M")+x(i)+","+y(values[i]??0)).join(" ");
  const points=path(series);
  return <div className="mp-trend">
    <div className="mp-top"><span>{format(at)}</span><b>{cash(series[at]??0)}</b></div>
    <div className="mp-plot">
      <svg viewBox="0 0 400 106" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={key} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".29"/><stop offset="1" stopColor="currentColor" stopOpacity=".01"/>
        </linearGradient></defs>
        {[8,38,68,98].map(n=><path key={n} d={"M4,"+n+"H396"} stroke="currentColor" opacity=".18" strokeDasharray="3 4"/>)}
        {low<0&&<path d={"M4,"+y(0)+"H396"} stroke="var(--negative)" strokeDasharray="3 3"/>}
        <path fill={"url(#"+key+")"} d={points+"L396,104H4Z"}/>
        {compare&&<path d={path(compare)} stroke="var(--soft)" fill="none" strokeDasharray="4 5" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>}
        <path d={points} stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
        <path d={"M"+x(at)+",6V102"} stroke="currentColor" opacity=".6" strokeDasharray="3 3"/>
      </svg>
      <i style={{left:x(at)/4+"%",top:y(series[at]??0)/1.06+"%"}}/>
      <input type="range" aria-label={label} aria-valuetext={format(at)+" "+cash(series[at]??0)} min="0" max={length-1} value={at}
        onChange={e=>inspect(+e.target.value)} onPointerMove={e=>{if(e.pointerType==="mouse"){const r=e.currentTarget.getBoundingClientRect();inspect(Math.round((e.clientX-r.left)*(length-1)/r.width))}}}
        onPointerLeave={e=>{if(e.pointerType==="mouse")inspect(null)}}/>
    </div>
    <div className="mp-top"><small>{format(0)}</small><small>{format(length-1)}</small></div>
  </div>
}
