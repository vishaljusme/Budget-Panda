import React,{useState} from "react";
import {Wallet,Landmark,CreditCard,Target,CalendarDays,Repeat2,Coins,TrendingUp,ArrowRight,Plus,Pencil,Archive,RotateCcw,Check,ArrowUpRight} from "lucide-react";
import {money,uid,monthLabel,today} from "./data";
import {classes,assetTypes,liability,recurringTypes,itemDocs,validItem,portfolio,cents,paymentInfo} from "./finance-core";
import Modal from "./Modal";
import Lumen from "./Lumen";
const glyph={Bank:Landmark,Wallet,"Credit card":CreditCard,Loan:Coins,Goal:Target,Subscription:Repeat2,EMI:CalendarDays};
const cash=v=>money(v/100);
function NumberField({label,value,set,min=0,required=true}){
  return <label>{label} (₹)<input required={required} inputMode="decimal" type="number" min={min} step=".01" max="999999999.99" value={value} onChange={e=>set(e.target.value)}/></label>
}
function EditItem({item,options,month,members,submit,close}){
 const original=item?.body;
 const [form,setForm]=useState(()=>({name:"",type:options[0],day:1,start:month,member:members[0]?.id||"",end:"",...original,amount:original?original.amount/100:"",target:original?.target/100||"",limit:original?.limit/100||""}));
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const set=k=>v=>setForm(f=>({...f,[k]:v}));
 const field=k=>({value:form[k],onChange:e=>set(k)(e.target.value)});
 const recurring=recurringTypes.includes(form.type), goal=form.type==="Goal";
 async function save(e){
  e.preventDefault();setError("");setBusy(true);
  try{
   const b={kind:"bp3",name:form.name.trim(),type:form.type,amount:cents(form.amount),updated:today()};
   if(goal&&Number.isSafeInteger(original?.monthlySaving))b.monthlySaving=original.monthlySaving;
   if(liability(b.type)&&Number.isSafeInteger(original?.payment)&&Number.isSafeInteger(original?.aprBps))
     Object.assign(b,{payment:original.payment,aprBps:original.aprBps});
   if(recurring)Object.assign(b,{day:Number(form.day),start:form.start,end:form.end,member:form.member});
   if(goal)Object.assign(b,{target:cents(form.target),end:form.end});
   if(b.type==="Credit card"&&form.limit!=="")b.limit=cents(form.limit);
   if(!validItem(b)||recurring&&!members.some(m=>m.id===b.member))throw Error("Check the name, amounts, dates and assigned member.");
   await submit(b);
  }catch(err){setError(err.message);setBusy(false)}
 }
 return <Modal title={(item?"Edit ":"New ")+(goal?"savings goal":recurring?"payment schedule":"account")} onClose={()=>!busy&&close()}>
 <form className="formcontent" onSubmit={save}><fieldset disabled={busy}>
 {options.length>1&&<label>Type<select {...field("type")} disabled={!!item}>{options.map(t=><option key={t}>{t}</option>)}</select></label>}
 <label>{goal?"Goal name":recurring?"Payment name":"Account nickname"}<input autoFocus required maxLength={64} {...field("name")} placeholder={goal?"Emergency fund":recurring?"Internet plan":"Everyday account"}/></label>
 {!goal&&!recurring&&<p className="fieldnote">Use a nickname only. Keep card numbers, PINs and bank credentials out of this tracker.</p>}
 <NumberField label={goal?"Already saved":recurring?"Monthly amount":liability(form.type)?"Outstanding balance":"Current balance"} value={form.amount} min={recurring?.01:0} set={set("amount")}/>
 {form.type==="Credit card"&&<NumberField label="Credit limit" required={false} value={form.limit} set={set("limit")}/>}
 {goal&&<><NumberField label="Target amount" min={.01} value={form.target} set={set("target")}/><label>Target month (optional)<input type="month" min="1900-01" max="9999-12" {...field("end")}/></label></>}
 {recurring&&<><div className="formgrid">
 <label>Start month<input type="month" required min="1900-01" max="9999-12" {...field("start")}/></label>
 <label>End month (inclusive)<input type="month" min={form.start} max="9999-12" {...field("end")}/></label>
 <label>Day of month<input type="number" required min="1" max="31" {...field("day")}/></label>
 <label>Assigned to<select required {...field("member")}>{!members.some(m=>m.id===form.member)&&<option value="">Select a member</option>}{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
 </div><p className="fieldnote">Each active month shows one bill in Upcoming. Short months use the last day. Only marking a bill paid adds an expense. Edited or paid installments keep their original details.</p></>}
 </fieldset>
 {error&&<p role="alert" className="feedback bad">{error}</p>}
 <div className="formbuttons"><button className="btn" type="button" disabled={busy} onClick={close}>Cancel</button><button className="btn purple" disabled={busy}>Save {goal?"goal":recurring?"schedule":"account"}</button></div>
 </form></Modal>
}
export function GoalProgress({item}){
 const {name,target,amount,end}=item.body,frac=Math.round(100*amount/target);
 return <div className="v-goal"><div><b className="bp-goal-label"><span className="bp-liquid" aria-hidden="true"><i style={{height:Math.min(100,frac)+"%"}}/></span>{name}</b><span>{amount>=target?<><Check size={15}/> Reached</>:Math.min(99,frac)+"%"}</span></div>
  <progress value={Math.min(amount,target)} max={target} aria-label={name+" savings"}/>
  <small>{cash(amount)} of {cash(target)}{end?" · "+monthLabel(end):""}</small></div>;
}
export function GoalWidget({docs,go}){
 const goals=itemDocs(docs,["Goal"]);
 return <section className="panel v-goal-panel"><div className="cardtitle"><h2>Savings goals</h2><button className="btn sm" onClick={()=>go("Goals")}>{goals.length?"All goals":"Create goal"} <ArrowRight size={14}/></button></div>
 {goals.slice(0,3).map(g=><GoalProgress key={g.id} item={g}/>)}
 {!goals.length&&<div className="v-muted"><Target size={24}/><p>Set a target and track how much you’ve saved.</p></div>}</section>;
}
export default function Portfolio({docs,rows,members,month,save,go,tab,notice}){
 const goals=tab==="Goals",repeat=tab==="Subscriptions",opts=goals?["Goal"]:repeat?recurringTypes:assetTypes;
 const [editor,setEditor]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const items=itemDocs(docs,opts),archive=docs.filter(d=>d.body?.archived&&validItem(d.body)&&opts.includes(d.body.type));
 const {assets,debt,net}=portfolio(docs);
 const active=items.filter(({body:b})=>!repeat||members.some(m=>m.id===b.member)&&b.start<=month&&(!b.end||b.end>=month));
 const usage=React.useMemo(()=>{
  const totals=new Map();
  if(!goals&&!repeat)for(const r of rows)if(r.kind==="expense"){
    const k=paymentInfo(r.notes).method;
    if(k)totals.set(k,(totals.get(k)||0)+cents(r.amount));
  }
  return totals;
 },[rows,goals,repeat]);
 const sum=k=>active.reduce((n,{body:b})=>n+b[k],0);
 async function write(d,b){
  if(!b.archived&&items.some(x=>x.id!==d?.id&&x.body.name.toLowerCase()===b.name.toLowerCase()))throw Error("Choose a distinct name.");
  await save(d?.id||uid(),d?.revision||0,b);setEditor(null);notice(b.archived?"Archived":"Changes saved");
 }
 async function toggle(d){
  setBusy(true);setError("");
  try {await write(d,{...d.body,archived:!d.body.archived})}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 const action=goals?"Add goal":repeat?"Add schedule":"Add account";
 return <div className="v-page">
 <div className="v-hero"><Lumen/><div><span>{goals?"Saved towards goals":repeat?"Scheduled in "+monthLabel(month):"Net worth"}</span>
 <strong>{cash(goals||repeat?sum("amount"):net)}</strong>
 <p>{goals?"Target "+cash(sum("target")):repeat?active.length+" active payments":"Assets "+cash(assets)+" · Liabilities "+cash(debt)}</p></div>
 <button className="btn" onClick={()=>setEditor({})}><Plus size={17}/>{action}</button></div>
 <div className="v-caption"><p>{goals?"Update your saved amount as you make progress. Goals track a target separately from account balances.":repeat?"Manage monthly EMIs and subscriptions. Open each month in Upcoming to review its installments.":"Manual balances across all months. Update each balance when it changes. Payment labels show activity without changing your snapshot."}</p>
 {repeat&&<button className="btn" onClick={()=>go("Upcoming")}>View bills <ArrowRight size={15}/></button>}</div>
 <div className="v-tiles">{items.map((d,i)=>{
   const b=d.body,Icon=glyph[b.type];
   const used=usage.get(b.name)||0;
   return <article key={d.id} className="panel v-item" style={{"--tint":"var(--chart-"+(1+i%7)+")"}}>
   <div className="v-line"><span className="v-icon"><Icon size={20}/></span><span>{b.type}</span>
   <button className="iconbtn" aria-label={"Edit "+b.name} onClick={()=>setEditor({d})}><Pencil size={16}/></button></div>
   {goals?<GoalProgress item={d}/>:<><h2>{b.name}</h2><strong>{cash(b.amount)}</strong></>}
   {repeat?<p>{active.includes(d)?"Active":"Inactive"} · Day {b.day} · {b.start} → {b.end||"Ongoing"}{!members.some(m=>m.id===b.member)&&" · Reassign member"}</p>:!goals&&<p>{b.limit?"Limit "+cash(b.limit)+" · ":""}{b.type==="Loan"?(b.updated?"Updated "+b.updated:"Outstanding balance"):cash(used)+" spent via this label in "+monthLabel(month)}</p>}
   <div className="v-line"><button className="textlink" onClick={()=>setEditor({d})}>{goals?"Update savings":repeat?"Edit schedule":"Update balance"} <ArrowUpRight size={14}/></button>
   <button className="iconbtn" title="Archive" aria-label={"Archive "+b.name} disabled={busy} onClick={()=>toggle(d)}><Archive size={16}/></button></div>
   </article>})}</div>
 {!items.length&&<section className="panel v-blank"><span className="v-icon">{goals?<Target/>:repeat?<CalendarDays/>:<Wallet/>}</span><h2>{goals?"What are you saving for?":repeat?"Keep track of repeat payments":"Bring your balances together"}</h2>
 <p>{goals?"Start with a goal, a target and what you already have.":repeat?"Schedule a loan installment or a subscription without posting a payment early.":"Add bank accounts, cash wallets, credit cards or loans to see your estimated net worth."}</p></section>}
 {error&&<p role="alert" className="feedback bad">{error}</p>}
 {!!archive.length&&<details className="panel"><summary>Archived ({archive.length})</summary>{archive.map(d=><div className="v-line" key={d.id}>{d.body.name}<button disabled={busy} className="btn sm" onClick={()=>toggle(d)}><RotateCcw size={15}/>Restore</button></div>)}</details>}
 {editor&&<EditItem item={editor.d} {...{month,members}} options={opts} close={()=>setEditor(null)} submit={b=>write(editor.d,b)}/>}
 </div>
}
