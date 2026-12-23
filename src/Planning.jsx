import React,{useMemo,useState} from "react";
import {ArrowDown,ArrowUp,ArrowRight,BarChart3,CalendarDays,Check,ChevronRight,SlidersHorizontal,Plus,TrendingUp,Target,Eye,EyeOff,ArrowUpRight,ArrowDownLeft,Receipt,LayoutGrid} from "lucide-react";
import Modal from "./Modal";
import {monthLabel,monthEnd,money,today,previousMonth,entryOwnerName} from "./data";
import {monthFigures,cents,upcoming} from "./finance-core";
const show=p=>money(p/100);
const pct=(n,m)=>m?Math.round(100*n/m):0;
const labels={flow:"Cash flow",breakdown:"Budget breakdown",health:"Plan and commitments",activity:"Recent activity",calendar:"Spending calendar",goals:"Savings goals",people:"Household activity",bills:"Upcoming bills"};
const defaultLayout=()=>Object.keys(labels).map(id=>({id,show:true,wide:["health","activity"].includes(id)}));
function restore(key){
 try{
  const a=JSON.parse(localStorage.getItem(key));
  if(a.length===Object.keys(labels).length&&new Set(a.map(x=>x.id)).size===a.length&&a.every(x=>Object.hasOwn(labels,x.id)&&typeof x.show==="boolean"&&typeof x.wide==="boolean"))return a;
 }catch{}
 return defaultLayout();
}
export function WidgetBoard({slots,storage}){
 const key="bp.layout3."+storage;
 const [layout,setLayout]=useState(()=>restore(key)),[draft,setDraft]=useState(null);
 const shown=layout.filter(x=>slots[x.id]&&x.show);
 const eligible=(draft||layout).filter(x=>slots[x.id]);
 const drag=React.useRef(null);
 function dragStart(e,x){
   if(e.button!==0||!e.isPrimary)return;
   const row=e.currentTarget.parentElement;
   e.currentTarget.setPointerCapture(e.pointerId);
   drag.current={row,x,y:e.clientY,last:e.clientY,time:e.timeStamp,offset:0};
   row.classList.add("bp-lifted")
 }
 function dragMove(e){
   const d=drag.current;if(!d)return;
   const velocity=(e.clientY-d.last)/Math.max(8,e.timeStamp-d.time);
   d.last=e.clientY;d.time=e.timeStamp;
   const siblings=Array.from(d.row.parentElement.querySelectorAll(".v-order"));
   const index=siblings.indexOf(d.row),step=siblings[1]?siblings[1].offsetTop-siblings[0].offsetTop:1;
   if(step<=0)return;
   const delta=Math.max(-index*step,Math.min(e.clientY-d.y,(siblings.length-1-index)*step));
   d.offset=Math.round(delta/step);
   const tilt=matchMedia("(prefers-reduced-motion:reduce)").matches?0:Math.max(-3,Math.min(3,velocity*2));
   d.row.style.transform="translateY("+delta+"px) rotate("+tilt+"deg)";
 }
 function drop(apply){
   const d=drag.current;if(!d)return;drag.current=null;
   d.row.classList.remove("bp-lifted");d.row.style.removeProperty("transform");
   if(!apply||!d.offset)return;
   const a=[...draft],from=a.indexOf(d.x),to=a.indexOf(eligible[eligible.indexOf(d.x)+d.offset]);
   if(from<0||to<0)return;
   a.splice(from,1);a.splice(to,0,d.x);setDraft(a)
 }
 function move(x,dir){
  const neighbor=eligible[eligible.indexOf(x)+dir];if(!neighbor)return;
  const updated=[...draft],from=draft.indexOf(x),to=draft.indexOf(neighbor);
  [updated[from],updated[to]]=[updated[to],updated[from]];setDraft(updated);
 }
 function change(id,k){setDraft(draft.map(x=>x.id===id?{...x,[k]:!x[k]}:x))}
 function apply(){setLayout(draft);try{localStorage.setItem(key,JSON.stringify(draft))}catch{}setDraft(null)}
 return <>
  <header className="v-board-head"><h2>Monthly snapshot</h2><button className="btn sm" onClick={()=>setDraft(layout)}><SlidersHorizontal size={15}/>Customize</button></header>
  <div className="v-board">{shown.map((a,i)=><div key={a.id} className={"v-slot slot-"+a.id+(a.wide||((i===0||shown[i-1].wide)&&(i===shown.length-1||shown[i+1].wide))?" v-wide":"")}>{slots[a.id]}</div>)}</div>
  {draft&&<Modal title="Customize dashboard" onClose={()=>setDraft(null)}>
    <div className="v-settings"><p>Drag a name or use the arrows to reorder panels. Resize or hide panels on this device. Phone layouts stack them in the same order.</p>
    {eligible.map((x,i)=><div className="v-order" key={x.id}>
      <button aria-pressed={x.show} aria-label={"Show "+labels[x.id]} className="bp-show-switch" onClick={()=>change(x.id,"show")}><span/></button>
      <b className="bp-grip" title="Drag to reorder" onPointerDown={e=>dragStart(e,x)} onPointerMove={dragMove}
       onPointerUp={()=>drop(true)} onPointerCancel={()=>drop(false)} onLostPointerCapture={()=>drop(false)}>{labels[x.id]}</b>
      <button className="btn sm" onClick={()=>change(x.id,"wide")} aria-label={"Resize "+labels[x.id]}>{x.wide?"Full":"Half"}</button>
      <button className="iconbtn" disabled={!i} aria-label={"Move "+labels[x.id]+" up"} onClick={()=>move(x,-1)}><ArrowUp size={16}/></button>
      <button className="iconbtn" disabled={i===eligible.length-1} aria-label={"Move "+labels[x.id]+" down"} onClick={()=>move(x,1)}><ArrowDown size={16}/></button>
    </div>)}
    <div className="v-line"><button className="textlink" onClick={()=>setDraft(defaultLayout())}>Reset layout</button><button className="btn purple" disabled={!eligible.some(x=>x.show)} onClick={apply}>Save layout</button></div></div></Modal>}
 </>
}
export function PlanPulse({rows,docs,month,go}){
 const n=monthFigures(rows,docs,month);
 return <section className="panel v-pulse"><div className="v-pulse-top"><div><small>{n.free<0?"Commitments above income":"Available after commitments"}</small>
 <strong className={n.free<0?"v-warn":""}>{show(Math.abs(n.free))}</strong></div>
 <button className="btn sm" onClick={()=>go("Insights")}>Insights <ArrowRight size={14}/></button></div>
 <div className="v-segments" aria-hidden="true">{[n.spending,n.due,n.remaining,Math.max(0,n.free)].map((a,i)=><i key={i} style={{flex:a,background:["var(--chart-1)","var(--chart-3)","var(--chart-2)","var(--track)"][i]}}/>)}</div>
 <div className="v-keys">{[["Spent",n.spending],["Bills due",n.due],["Reserved",n.remaining]].map(([l,v],i)=><span key={l}><i style={{background:["var(--chart-1)","var(--chart-3)","var(--chart-2)"][i]}}/>{l} <b>{show(v)}</b></span>)}</div>
 <details><summary>How this is calculated</summary><p>Income less spending, unpaid bills through month-end and unused category budgets. Bills with matching category names use that budget first. Recurring bills appear in their scheduled month. This estimate excludes bank balances.</p></details>
 </section>;
}
export function SpendingCalendar({rows,docs,month,go,edit,addOnDay}){
 const [day,setDay]=useState(null);
 const [year,number]=month.split("-").map(Number);
 const offset=(new Date(year,number-1,1).getDay()+6)%7;
 const daily=useMemo(()=>{
  const a=Array.from({length:+monthEnd(month).slice(-2)},(_,i)=>({date:month+"-"+String(i+1).padStart(2,"0"),items:[],amount:0,income:0,bills:[]}));
  for(const r of rows)if(r.date.startsWith(month)&&a[+r.date.slice(-2)-1]){
    const d=a[+r.date.slice(-2)-1];d.items.push(r);
    if(r.kind==="expense")d.amount+=cents(r.amount);
    if(r.kind==="income")d.income+=cents(r.amount);
  }
  for(const b of upcoming(docs,month))if(b.date.startsWith(month))a[+b.date.slice(-2)-1]?.bills.push(b);
  return a;
 },[rows,docs,month]);
 const max=Math.max(1,...daily.map(a=>a.amount));
 const selected=daily[day-1];
 return <section className="panel v-month"><div className="cardtitle"><h2>Spending calendar</h2><CalendarDays size={18}/></div>
 <div className="v-days">{["M","T","W","T","F","S","S"].map((s,i)=><span key={i}>{s}</span>)}
 {daily.map((d,i)=><button type="button" key={i} style={{gridColumnStart:i===0?offset+1:undefined,"--shade":(d.amount?12+57*d.amount/max:0)+"%"}} className={d.date===today()?"today":""}
 aria-label={"Day "+(i+1)+" · "+d.date+" · "+show(d.amount)+" spent · "+d.bills.length+" due"} aria-pressed={i+1===day} onClick={()=>setDay(i+1===day?null:i+1)}>{i+1}<small>{!!d.income&&<i/>}{!!d.bills.length&&<i className="due"/>}{!!d.items.length&&!d.amount&&!d.income&&<i className="other"/>}</small></button>)}</div>
 <div className="v-keys"><span><i/>Spending</span><span><i className="credit"/>Income</span><span><i className="due"/>Bill due</span></div>
 {selected&&<div className="v-day-info"><div className="v-line"><b>{day} {monthLabel(month)}</b><button className="btn sm" onClick={()=>addOnDay(selected.date)}><Plus size={14}/>Expense</button></div>
 {selected.items.map(r=><button className="v-list-row" key={r.id} onClick={()=>edit(r)}><span>{r.category} · {r.kind==="plan"?"Budget":r.kind}</span><b>{money(r.amount)}</b></button>)}
 {selected.bills.map((b,i)=><button key={i} className="v-list-row" onClick={()=>go("Upcoming")}><span>{b.name} · due</span><b>{money(b.amount)}</b></button>)}
 {!selected.items.length&&!selected.bills.length&&<p>No entries for this day.</p>}</div>}</section>
}
export function Insights({rows,month,previous,docs,go,master,edit,addOnDay}){
 const n=monthFigures(rows,docs,month),prior=previous&&monthFigures(previous,[],previousMonth(month));
 const change=prior?n.spending-prior.spending:0;
 const category=n.categories[0],rate=pct(n.income-n.spending,n.income);
 const due=upcoming(docs,month);
 const peak=n.categories.filter(c=>c.plan&&c.spent>=.8*c.plan);
 const oldMap=new Map(prior?.categories.map(c=>[c.name.toLowerCase().trim(),c.spent]));
 return <div className="v-page">
 <div className="v-insight-row">
 {[[TrendingUp,"Income retained",n.income?rate+"%":"—",n.income?show(n.income-n.spending)+" after spending":"Add income to see a rate"],
 [BarChart3,"Spending change",!prior||!previous.length?"—":(change>0?"+":"")+show(change),"Compared with "+monthLabel(previousMonth(month))],
 [Receipt,"Largest expense category",category?.spent?category.name:"—",category?.spent?show(category.spent)+" · "+pct(category.spent,n.spending)+"% of spend":"No spending recorded"]].map(([Icon,title,value,description])=>
 <article key={title} className="panel"><span><Icon size={18}/>{title}</span><strong>{value}</strong><small>{description}</small></article>)}
 </div>
 <div className="v-insights"><div className="v-page">
 <section className="panel v-notes"><div className="cardtitle"><h2>Worth a look</h2><span className="v-icon"><TrendingUp size={19}/></span></div>
 {peak.slice(0,4).map(c=><button key={c.name} className="v-list-row" onClick={()=>go("Budget plan",{who:"all",category:c.name})}><span>{c.name} has used {pct(c.spent,c.plan)}% of its plan.</span><ChevronRight size={16}/></button>)}
 {master&&due.length>0&&<button className="v-list-row" onClick={()=>go("Upcoming")}><span>{due.length} unpaid {due.length===1?"bill":"bills"} through month-end · {show(n.due)}</span><ChevronRight size={16}/></button>}
 {!peak.length&&!due.length&&<p>{n.planned?"No category has reached 80% of its plan.":"Set a budget to see category alerts here."}</p>}
 {master&&<button className="textlink" onClick={()=>go("Month-end review")}>Open month-end review <ArrowRight size={14}/></button>}</section>
 <section className="panel v-notes"><div className="cardtitle"><h2>Category trends</h2><small>vs. last month</small></div>
 {n.categories.filter(c=>c.spent>0).map(c=>{
 const last=oldMap.get(c.name.toLowerCase().trim())||0;
 return <div className="v-trend" key={c.name}><div className="v-line"><b>{c.name}</b><span>{show(c.spent)}</span><small>{!last?"—":(last<c.spent?"+":"")+pct(c.spent-last,last)+"%"}</small></div><progress value={c.spent} max={category.spent}/></div>})}
 {!n.spending&&<p>Record an expense to start comparing categories.</p>}</section>
 </div><SpendingCalendar {...{rows,docs,month,go,edit,addOnDay}}/></div></div>
}
export function SearchPanel({close,rows,members,sections,edit,go,month,loadMonth}){
 const [term,setTerm]=useState(""),[extra,setExtra]=useState([]),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 const q=term.toLowerCase().trim();
 const results=q?[...rows,...extra].filter(r=>[r.category,r.type,r.date,r.notes,String(r.amount),entryOwnerName(members,r)].some(s=>String(s).toLowerCase().includes(q))):[];
 async function extend(){
   setBusy(true);
   try{
    let m=month,all=[];
    for(let i=0;i<11;i++){m=previousMonth(m);setStatus("Searching "+monthLabel(m)+"…");all.push(...await loadMonth(m))}
    setExtra(all);setStatus("12 months through "+monthLabel(month));
   }catch{setStatus("Couldn’t open the earlier months. Try again.");setBusy(false)}
 }
 return <Modal title="Search workspace" onClose={close}><div className="v-settings v-search">
 <input aria-label="Search entries and pages" placeholder="Category, date, amount, note or page" autoFocus value={term} onChange={e=>setTerm(e.target.value)}/>
 <div className="v-line"><small role="status">{status||monthLabel(month)}</small>{!busy&&<button className="textlink" onClick={extend}>Search last 12 months</button>}</div>
 {sections.filter(([name])=>name.toLowerCase().includes(q)).map(([name,Icon])=><button className="v-list-row" key={name} onClick={()=>{close();go(name)}}><Icon size={17}/><span>{name}</span><ChevronRight size={14}/></button>)}
 {q&&<small>{results.length} matching entries</small>}
 {results.slice(0,75).map(r=><button className="v-list-row" key={r.date+r.id} onClick={()=>{close();edit(r)}}><span>{r.category}<small>{r.date} · {entryOwnerName(members,r)}</small></span><b>{money(r.amount)}</b></button>)}
 {results.length>75&&<p>Showing the first 75 entries. Refine the search for more specific results.</p>}
 </div></Modal>
}
