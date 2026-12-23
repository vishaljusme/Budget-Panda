import React,{useMemo,useState,useId} from "react";
import {ArrowRight,ArrowUpRight,CalendarDays,CalendarRange,ChartSpline,Check,ChevronRight,Landmark,Pencil,RefreshCw,Wallet,Zap} from "lucide-react";
import Modal from "./Modal";
import Lumen from "./Lumen";
import ThemePicker from "./ThemePicker";
import {monthLabel} from "./data.js";
import {allowedTab,convertReport} from "./platform.js";
import {portfolio} from "./finance-core.js";
import {categorySuggestions} from "./money-tools-core.js";
import {amountOf,bookedBalance,parseExpense,planId,plusDays,validPlan,validAmount,monthly} from "./payday.js";
import {cash,dateText} from "./PlannerShortcut";
import {GoalPlan,DebtPlan,MoveBudget,WhereItGoes} from "./PlannerScenarios";
import "./Planner.css";

import {Amount,Trend,useWrite} from "./PlannerFields";
function SetupPlan({data,payday,save,close,notice}) {
  const {active,doc,today,value}=payday;
  const [snapshot]=useState(data);
  const [until,date]=useState(active?.until||"");
  const {assets}=portfolio(data.docs);
  const [values,update]=useState(()=>({balance:validAmount(value?.balance)?String(value.balance/100):"",
    savings:String((active?.savings||0)/100),debt:String((active?.debt||0)/100),buffer:String((active?.buffer||0)/100)}));
  const choose=key=>v=>update(s=>({...s,[key]:v}));
  const field=key=>({value:values[key],onChange:choose(key)});
  const {write,busy,warning}=useWrite();
  function submit(e){
    e.preventDefault();
    write(async()=>{
      if(snapshot!==data&&(snapshot.docs.find(d=>d.id===planId)?.revision!==doc?.revision||
        bookedBalance(snapshot.rows,snapshot.docs,today,today)!==bookedBalance(data.rows,data.docs,today,today)))
        throw Error("Your balances changed. Reopen the planner and confirm your cash again.");
      const plan={kind:"payday-v1",start:today,until,booked:bookedBalance(data.rows,data.docs,today,today),
        ...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,amountOf(v)]))};
      if(!validPlan(plan))throw Error("Check the amounts and choose a payday within the next 62 days.");
      await save(planId,doc?.revision||0,plan);
      close();notice("Payday plan saved");
    });
  }
  return <Modal title="Plan to payday" onClose={()=>!busy&&close()}>
    <form className="formcontent mp-form" onSubmit={submit}><fieldset disabled={busy}>
      <label>Next payday<input type="date" required min={plusDays(today,1)} max={plusDays(today,62)} value={until} onChange={e=>date(e.target.value)}/></label>
      <Amount label="Available cash now" {...field("balance")} placeholder="0.00"/>
      <p>Enter household cash after everything recorded through today and all bills marked paid. Leave out credit limits and savings you already put away.</p>
      {assets>0&&validAmount(assets)&&<button type="button" className="textlink" onClick={()=>choose("balance")(String(assets/100))}><Landmark size={16}/>Use manual bank and wallet total · {cash(assets)}</button>}
      <h3>Set aside before payday</h3>
      <p>Unpaid bills and dated expenses are included automatically. Enter only extra reserves. Leave out any EMI or saving already recorded.</p>
      <div className="mp-pair"><Amount label="Savings" {...field("savings")}/><Amount label="Debt payments" {...field("debt")}/></div>
      <Amount label="Safety buffer" {...field("buffer")}/>
      <p>These reserves apply to this pay period only. Confirm your balance again on payday.</p>
    </fieldset>{warning}
    <div className="formbuttons"><button type="button" className="btn" disabled={busy} onClick={close}>Cancel</button>
      <button className="btn purple" disabled={busy}>{busy?"Saving…":"Save payday plan"}</button></div></form>
  </Modal>;
}
function QuickLine({data,reviewExpense,date}){
  const [text,update]=useState(""),[error,setError]=useState(false);
  const suggestions=useMemo(()=>categorySuggestions(data.rows,data.me.id),[data.rows,data.me.id]);
  const list=useId();
  function submit(e){
    e.preventDefault();
    const result=parseExpense(text);
    if(!result){setError(true);return}
    const known=suggestions.find(s=>s.label.toLowerCase()===result.category.toLowerCase());
    reviewExpense({...result,category:known?.label||result.category,type:known?.type||"Personal Expense",member_id:data.me.id,notes:""},date);
    update("");setError(false);
  }
  return <form className="mp-quick" onSubmit={submit}>
    <div className="mp-line"><Zap size={17} aria-hidden="true"/>
    <input type="text" aria-label="Type an expense" placeholder="Try “Coffee 85”" autoComplete="off" list={list}
      maxLength={140} required value={text} onChange={e=>{update(e.target.value);setError(false)}}/>
    <datalist id={list}>{suggestions.slice(0,8).map(s=><option key={s.label} value={s.label+" "}/>)}</datalist>
    <button className="btn purple sm">Review <ArrowRight size={15}/></button></div>
    {error&&<small role="alert">Enter a category and one INR amount, like Coffee 85.50.</small>}
  </form>;
}

function Allowance({payday,prefs,open}) {
  const {value:v,active:p}=payday;
  const short=v.free<0;
  const percent=v.balance>0?Math.min(100,Math.round(100*v.reserved/v.balance)):v.reserved?100:0;
  const converted=prefs.unit!=="INR"&&convertReport(v.perDay/100,prefs);
  return <section className="mp-allowance" aria-label="Spending estimate"><Lumen/>
    <div className="mp-top"><span><Wallet size={17}/>Daily spending estimate</span><button className="mp-glass" onClick={open}><Pencil size={14}/>Edit plan</button></div>
    <div className="mp-sum"><div><strong>{cash(v.perDay)}<small> / day</small></strong>
      <p>{short?cash(-v.free)+" short before payday":cash(v.free)+" available over "+v.days+" "+(v.days===1?"day":"days")}{converted&&!short?" · ≈ "+converted+" / day":""}</p></div>
      <div className="mp-dial" style={{"--fill":percent+"%"}}><span><b>{percent}%</b>reserved</span></div>
    </div>
    <div className="mp-metrics">{[["Cash now",v.balance],["Bills & entries",v.bills+v.scheduled],["Savings",p.savings],["Debt",p.debt],["Buffer",p.buffer]].map(([name,n])=>
      <div key={name}><span>{name}</span><b>{cash(n)}</b></div>)}</div>
    <details><summary>How it works · Payday {dateText(p.until,prefs,true)}</summary>
     <p>Starting cash of {cash(p.balance)} on {dateText(p.start,prefs)}, plus changes to your ledger since then. Bills are deducted once. We hold {cash(v.bills)} for unpaid bills and {cash(v.scheduled)} for future expenses, plus your three reserves. We divide the rest by the days including today, excluding payday, and round down to a paise.</p>
     <p>Estimates exclude future income, unused category budgets and what-if scenarios. Check unscheduled costs, older unpaid installments and any backdated edits against your balance. Update the plan when your actual cash changes outside the ledger.</p>
    </details>
  </section>;
}
function CashChart({payday,prefs}) {
  const [week,set]=useState(false);
  const path=payday.value.path.slice(0,week?8:undefined);
  return <section className="panel mp-card mp-curve">
    <div className="mp-top"><h2><ChartSpline size={18}/>Cash forecast</h2>
      <div className="seg mini" aria-label="Forecast period" role="group">{["Week","To payday"].map((label,i)=>
        <button key={label} className={(week?!i:i)?"active":""} aria-pressed={week?!i:!!i} onClick={()=>set(!i)}>{label}</button>)}</div></div>
    <Trend key={String(week)} series={path.map(p=>p.balance)} label="Explore projected cash"
      format={i=>!i?"Now":dateText(path[i].date,prefs)}/>
    <p>Projected cash after dated costs, before reserves and daily spending. Payday income is excluded.</p>
  </section>
}
function Due({payday,prefs,save,go,notice}) {
  const {upcoming,bills,scheduled}=payday.value;
  const {busy,write,warning}=useWrite();
  return <section className="panel mp-card mp-due">
    <div className="mp-top"><h2><CalendarDays size={18}/>Coming up</h2><button className="textlink" onClick={()=>go("Upcoming")}>Bills <ArrowUpRight size={15}/></button></div>
    <div><strong className="mp-number">{cash(bills+scheduled)}</strong><p>Due before {dateText(payday.active.until,prefs,true)}</p></div>
    {warning}
    <div className="mp-list">{upcoming.map(item=><div className="mp-bill" key={(item.body?"bill":"row")+item.id}>
      <div><b>{item.name}</b><small className={item.date<payday.today?"mp-late":""}>{item.date===payday.today?"Today":(item.date<payday.today?"Overdue · ":"")+dateText(item.date,prefs)}</small></div>
      <b>{cash(item.amount)}</b>
      {item.body?<button className="btn sm" disabled={busy} aria-label={"Mark paid · "+item.name} onClick={()=>write(async()=>{
        await save(item.id,item.revision,{...item.body,paid:true});notice("Marked paid · "+item.name);
      })}><Check size={14}/>Mark paid</button>:<small>Recorded</small>}
    </div>)}
    {!upcoming.length&&<p className="mp-clear"><Check size={18}/>No bills or dated expenses due before payday.</p>}</div>
    <button className="textlink" onClick={()=>go("Subscriptions")}>Monthly schedules <ChevronRight size={14}/></button>
  </section>
}
export default function Planner(props) {
  const {data,payday,prefs,month,go,reviewExpense,setMonth,refresh}=props;
  const {today,current,value,active,error,saved}=payday;
  const [setup,show]=useState(false);
  const open=()=>show(true);
  const first=current&&active?active.until:monthly(today,1);
  return <div className="mp">
    <div className="mp-toolbar">
      <QuickLine {...{data,reviewExpense}} date={current?today:month+"-01"}/>
      <div className="mp-actions">
        <button className="btn" onClick={refresh} aria-label="Refresh planner"><RefreshCw size={16}/></button>
        <ThemePicker shortcut/>
        {allowedTab("Reports & data")&&<button className="btn" onClick={()=>go("Reports & data")}>Reports <ArrowUpRight size={16}/></button>}
      </div>
    </div>
    {current&&value?<div className="mp-board">
      <Allowance {...{payday,prefs,open}}/>
      <Due {...props}/>
      <CashChart {...{payday,prefs}}/>
    </div>:<section className="mp-allowance mp-start"><Lumen/>
      <span><CalendarRange size={18}/>{current?"Daily spending estimate":"Viewing "+monthLabel(month)}</span>
      <h2>{!current?"Plan from today’s balance":error?"Forecast unavailable":active?"Checking your ledger…":saved?"Time for a new pay period":"How much can I spend today?"}</h2>
      <p>{!current?"Switch to this month to see your daily estimate. Budget moves below use the selected month.":error?"We couldn’t confirm every month. Check your entries and refresh before relying on this estimate.":active?"Checking bills and future entries through payday.":"Set your next payday and available cash. We’ll subtract upcoming bills, planned expenses and your reserves, then show a daily amount."}</p>
      {!current?<button className="btn" onClick={()=>setMonth(today.slice(0,7))}>Go to this month <ArrowRight size={16}/></button>:
       (!active||error)&&<button className="btn" onClick={open}>{error?"Update plan":"Set up payday"} <ArrowRight size={16}/></button>}
    </section>}
    <div className="mp-section"><h2>{monthLabel(month)}</h2><button className="textlink" onClick={()=>go("Insights")}>Insights <ArrowUpRight size={16}/></button></div>
    <div className="mp-grid">
      <WhereItGoes {...props}/>
      <MoveBudget {...props}/>
    </div>
    <div className="mp-section"><h2>What if I put in more?</h2><small>Monthly projections · first payment {dateText(first,prefs,true)}</small></div>
    <div className="mp-grid">
      <GoalPlan {...props} first={first}/>
      <DebtPlan {...props} first={first}/>
    </div>
    <p className="mp-foot">Scenarios use manual balances. Sliders preview changes until you save. These tools never transfer cash or make payments. Adjust your payday reserves separately.</p>
    {setup&&<SetupPlan {...props} close={()=>show(false)}/>}
  </div>
}
