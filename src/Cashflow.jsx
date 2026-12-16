import React,{useState} from "react";
import FlowCurve from "./FlowCurve";
import {ChartColumnIncreasing,ChartSpline,List} from "lucide-react";
import {money} from "./data";
const compact = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",notation:"compact",maximumFractionDigits:1});

export default function Cashflow({weeks}) {
  const [bars,setBars]=useState(false),[table,setTable]=useState(false),[selected,setSelected]=useState(null);
  const week=weeks[selected];
  const max=Math.max(0,...weeks.flatMap(w=>[w.income,w.expense]));
  const range=w=>w.start===w.end?String(w.start):w.start+"–"+w.end;
  return <div className="flow-content">
    <div className="flow-controls"><div className="flow-key"><span><i/>Income</span><span><i/>Spending</span></div>
      <div className="bp-flow-choice">
      {!table && max>0 && <button className="btn sm flow-switch" aria-label={bars?"Show line chart":"Show bar chart"} title={bars?"Line chart":"Bar chart"} onClick={()=>setBars(!bars)}>{bars?<ChartSpline size={16}/>:<ChartColumnIncreasing size={16}/>}</button>}
      <button className="btn sm flow-switch" aria-label={table?"Show cash flow chart":"Show cash flow table"} onClick={()=>setTable(!table)}>{table?(bars?<ChartColumnIncreasing size={16}/>:<ChartSpline size={16}/>):<List size={16}/>}</button></div></div>
    {table?<div className="pace-table"><table aria-label="Weekly income and spending"><thead><tr><th>Days</th><th>Income</th><th>Spending</th><th>Net</th></tr></thead><tbody>{weeks.map(w=><tr key={w.start}><td>{range(w)}</td><td>{money(w.income/100)}</td><td>{money(w.expense/100)}</td><td>{money((w.income-w.expense)/100)}</td></tr>)}</tbody></table></div>:
      max===0?<div className="flow-empty"><ChartColumnIncreasing size={26}/><p>Record income or an expense to see weekly cash flow.</p></div>:<>
      <div className="flow-chart"><div className="flow-axis">{[1,.5,0].map(f=><span key={f}>{compact.format(max*f/100)}</span>)}</div>
        <div className="flow-bars">{!bars&&<FlowCurve {...{weeks,max,selected}}/>}{weeks.map((w,i)=><button key={w.start} type="button" className={'flow-week'+(i===selected?' selected':'')} aria-pressed={i===selected} aria-label={'Days '+range(w)+', income '+money(w.income/100)+', spending '+money(w.expense/100)} onClick={()=>setSelected(selected===i?null:i)}>
          {bars&&<span className="flow-pair">{['income','expense'].map(k=><i key={k} className={k} style={{height:w[k]/max*100+'%'}}/>)}</span>}<span className="flow-date">{range(w)}</span>
        </button>)}</div></div>
      <div className="flow-detail" aria-live="polite">{week?<><b>Days {range(week)}</b><span>Income {money(week.income/100)}</span><span>Spent {money(week.expense/100)}</span></>:<span>Select a week for exact amounts.</span>}</div></>}
  </div>;
}
