import React,{useState} from "react";
import {ArrowLeft,Plane} from "lucide-react";
import {moneyText} from "./trip-model";
import {groupType} from "./group-bills";
import "./trip-stories.css";

const hues={Trip:0,Flatmates:75,Meal:142,Event:305,Other:240};
export function Scene({type}){
 if(type==="Meal")return <svg viewBox="0 0 560 124" preserveAspectRatio="xMidYMid slice" className="bp-scene" aria-hidden="true">
  <rect width="560" height="124" fill="#2f2255"/>
  <path fill="#543d82" d="M0 30Q170 86 246 22T560 0V124H0Z"/>
  <path fill="#433369" d="M0 89Q268 42 312 77T560 68V124H0Z"/>
  <g transform="translate(364 59) rotate(13)">
   <circle cy="6" r="62" fill="#21193f" opacity=".5"/><circle r="60" fill="#efdcff"/>
   <circle r="51" fill="none" stroke="#af93dd" strokeWidth="2"/><circle r="44" fill="#d3b9f2"/>
   <g fill="none" stroke="#ffdcac" strokeWidth="5" strokeLinecap="round"><path d="M-86 -34V-9Q-76 -2 -68 -9V-34M-77 -34V37M76 -34Q60 -13 76 7V37M76 -34V7"/></g>
   <path d="M-29 -29Q-8 -49 15 -22T21 20Q-3 35 -29 12T-29 -29" fill="#518e78"/>
   <path d="M30 -16Q15 -5 6 11T-18 19Q-4 -18 30 -16" fill="#87c09d"/>
   {[-20,0,20].map((x,i)=><g key={i} transform={"translate("+x+" "+(-7+11*i)+")"}><circle r="14" fill="#ffb482"/><circle r="9" fill="#de7048"/><path d="M-4 -3L4 4" stroke="#fed4a4" strokeWidth="3" strokeLinecap="round"/></g>)}
  </g>
  <g fill="#f7ce82">{[98,171,477].map((x,i)=><g key={i}><path d={"M"+x+" 0v"+(18+i*7)} stroke="#ecbe97"/><circle cx={x} cy={19+i*7} r="6"/><circle cx={x} cy={19+i*7} r="15" opacity=".15"/></g>)}</g>
 </svg>
 return <svg viewBox="0 0 560 124" preserveAspectRatio="xMidYMid slice" className="bp-scene" aria-hidden="true" style={{filter:"hue-rotate("+(hues[type]||0)+"deg)"}}>
  <rect width="560" height="124" fill="#393472"/>
  <circle cx="388" cy="48" r="33" fill="#ffe2ab"/>
  <path d="M0 79L72 45L168 92L275 31L390 72L463 42L560 85V124H0" fill="#8175ce"/>
  <path d="M218 64L275 31L331 51L286 44L275 49L263 45Z" fill="#e4dffb"/>
  <path d="M0 87Q60 48 164 85T379 83T560 71V124H0" fill="#554994"/>
  <path d="M0 105Q155 75 290 100T560 85V124H0" fill="#241f4c"/>
  {type==="Trip"?<><path d="M38 62Q102 -5 212 28" fill="none" stroke="#fff" strokeDasharray="3 6"/><Plane color="white" x="209" y="18" size={22} transform="rotate(60 220 29)"/></>:
    <path d="M64 104v-34h17v14h7V49h20V29h6v55h13V60h21v27h11V73h23v14h38v22z" fill="#241f4c"/>}
  {[[129,14],[182,51],[331,20],[428,33],[63,25],[466,15],[231,59],[309,30]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.3" fill="white"/>)}
 </svg>
}
export function Cover({trip}){
 const n=trip.participants.length;
 return <div className="bp-cover"><Scene type={groupType(trip)}/>
 <div aria-hidden="true">{trip.participants.slice(0,5).map((p,i)=><span key={p.id} title={p.name} style={{background:"var(--chart-"+(1+i)+")"}}>{Array.from(p.name||"•")[0]?.toUpperCase()}</span>)}{n>5&&<span>+{n-5}</span>}</div></div>
}
const fmt=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric"});
export function TripStories({trip,ledger}){
 const [view,setView]=useState("By category"),[filter,select]=useState(null);
 const {expenses,budget}=trip;
 if(!expenses.length)return null;
 const cats=new Map(),people=new Map(ledger.map(p=>[p.id,p.name]));
 const total=expenses.reduce((s,e)=>{cats.set(e.category,(cats.get(e.category)||0)+e.amount);return s+e.amount},0);
 const bars=(view==="By person"?ledger.map(p=>[p.id,p.paid]):[...cats]).sort((a,b)=>b[1]-a[1]);
 const timeline=expenses.filter(e=>!filter||(filter.by==="By person"?e.payer:e.category)===filter.key).sort((a,b)=>b.date.localeCompare(a.date));
 function change(t,f=null){setView(t);select(f)}
 return <section className="panel trip-panel bp-story">
  <header><h2>Spending details</h2><div className="seg">{["By category","By person","Timeline"].map(t=><button key={t} className={view===t?"active":""} aria-pressed={view===t} onClick={()=>change(t)}>{t}</button>)}</div></header>
  {budget>0&&<div className="bp-ceiling"><strong>{moneyText(Math.abs(budget-total))} {total>budget?"over budget":"left"}</strong><progress aria-label="Group budget spent" value={Math.min(total,budget)} max={budget}/></div>}
  {view==="Timeline"?<>
   {filter&&<button className="textlink" onClick={()=>change(filter.by)}><ArrowLeft size={15}/> {filter.label} · {moneyText(filter.sum)}</button>}
   <ol>{timeline.map((e,i)=><li key={e.id}>
    {(!i||e.date!==timeline[i-1].date)&&<time dateTime={e.date}>{fmt.format(new Date(e.date+"T12:00:00"))}</time>}
    <div className="trip-line"><span>{e.note||e.category}<small>{e.category} · Paid by {people.get(e.payer)}</small></span><b>{moneyText(e.amount)}</b></div></li>)}</ol>
   {!timeline.length&&<p>No payments in this selection.</p>}
  </>:<><small>{view==="By person"?"Choose a payer to see their payments.":"Choose a category to see its expenses."}</small>
   {bars.map(([key,n],i)=>{const label=view==="By person"?people.get(key):key;
    return <button className="bp-bar" key={key} onClick={()=>change("Timeline",{by:view,key,label,sum:n})}><span>{label}</span><span>{moneyText(n)}</span><i><i style={{width:(100*n/(total||1))+"%",background:"var(--chart-"+(1+i%5)+")"}}/></i></button>
   })}</>}
 </section>
}
