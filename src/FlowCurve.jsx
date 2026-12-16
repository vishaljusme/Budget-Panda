import React,{useId} from "react";

// The graph and the table share the same paise buckets. Horizontal tangents
// between week centres keep the graph within the values it interpolates.
export default function FlowCurve({weeks,max,selected}) {
  const id=useId().replace(/[^a-z0-9]/gi,"");
  const step=500/weeks.length;
  const x=i=>step*(i+.5);
  return <svg aria-hidden="true" className="flow-curve" viewBox="0 0 500 135" preserveAspectRatio="none">
    {["income","expense"].map(kind=>{
      const y=i=>135*(1-weeks[i][kind]/max);
      const d=weeks.reduce((path,_,i)=>i===0?"M"+x(0)+" "+y(0):path+
        " C"+(i*step)+" "+y(i-1)+" "+(i*step)+" "+y(i)+" "+x(i)+" "+y(i),"");
      return <g key={kind} style={{color:kind==="income"?"var(--chart-1)":"var(--flow-spend)"}}>
        <defs><linearGradient id={id+kind} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".32"/><stop offset="1" stopColor="currentColor" stopOpacity=".02"/>
        </linearGradient></defs>
        <path d={d+" V135 H"+x(0)+" Z"} fill={"url(#"+id+kind+")"}/>
        <path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
        {weeks.map((week,i)=><circle key={week.start} cx={x(i)} cy={y(i)} r={selected===i?5:2.8} fill="currentColor" vectorEffect="non-scaling-stroke"
          stroke={selected===i?"var(--ink)":"var(--white)"} strokeWidth={selected===i?2:1}/>)}
      </g>;
    })}
  </svg>;
}
