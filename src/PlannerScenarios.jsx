import React,{useState,useMemo} from "react";
import {ArrowDownRight,ArrowRight,ArrowUpRight,Check,ChevronRight,Coins,Goal,Pencil,PieChart,Plus} from "lucide-react";
import Modal from "./Modal";
import {memberName} from "./data.js";
import {budgetBreakdown} from "./budget-breakdown.js";
import {cents,itemDocs} from "./finance-core.js";
import {amountOf,debtTerms,debtsFrom,goalProjection,maximum,payoff,transferLimit,validAmount} from "./payday.js";
import {Amount,Trend,useWrite} from "./PlannerFields";
import {cash,dateText} from "./PlannerShortcut";
import {GoalProgress} from "./Portfolio";

function Empty({text,action,go}) {
  return <div className="mp-empty"><p>{text}</p><button className="btn sm" onClick={go}>{action}<ArrowRight size={15}/></button></div>;
}
function choice(items,id) {return items.find(d=>d.id===id)||items[0]}
function Selector({label,items,selected,set}){
  return <label>{label}<select value={selected.id} onChange={e=>set(e.target.value)}>{items.map(d=>
    <option key={d.id} value={d.id}>{d.body.name} · {cash(d.body.amount)}</option>)}</select></label>
}
function Extra({label,value,set,limit}) {
  const max=Math.max(0,limit);
  const rounded=max%10000===0?100:max%100===0?10:1;
  return <div className="mp-slider"><div className="mp-top"><b>{label}</b>
      <label><span>+ ₹</span><input type="number" aria-label={label+" in rupees"} step=".01" min="0" max={max/100} inputMode="decimal"
        value={value} onChange={e=>set(e.target.value)}/></label></div>
    <input aria-label={label} aria-valuetext={cash(amountOf(value)||0)} type="range" min={0} max={max} step={rounded} disabled={!max}
      value={Math.min(max,amountOf(value)||0)} onChange={e=>set(String(+e.target.value/100))}/>
  </div>
}
export function WhereItGoes({data,go,month,edit,prefs}){
  const [selected,select]=useState(null);
  const {slices,total}=useMemo(()=>{
    const cases=new Map();
    return budgetBreakdown(data.rows,month,"expense",r=>{
      const key=r.category.trim().toLowerCase();
      if(!cases.has(key))cases.set(key,r.category.trim());
      return cases.get(key);
    });
  },[data.rows,month]);
  const category=slices.find(s=>s.type===selected);
  const color=i=>"var(--chart-"+(i%8+1)+")";
  return <section className="panel mp-card">
    <div className="mp-top"><h2><PieChart size={18}/>Where it goes</h2><button className="textlink" onClick={()=>go("Tracker")}>Tracker <ArrowUpRight size={15}/></button></div>
    {total?<><div className="mp-split">
      <div className="mp-ring">
        <svg viewBox="0 0 200 200" role="group" aria-label="Spending by category">
          {slices.map((s,i)=><path key={s.type} d={s.path} fill={color(i)} role="button" aria-label={"Show "+s.type+" entries"}
            tabIndex={0} onClick={()=>select(s.type)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(s.type)}}}/>)}
        </svg>
        <div><small>Spent</small><b>{cash(total)}</b></div>
      </div>
      <div className="mp-categories">{slices.map((s,i)=><button key={s.type} onClick={()=>select(s.type)}>
        <i style={{background:color(i)}}/><span>{s.type}</span><b>{cash(s.paise)}</b></button>)}</div>
    </div>
    <p>Choose a category to see the entries behind it.</p></>:
     <Empty text="Record your first expense to see spending by category." action="Open tracker" go={()=>go("Tracker")}/>}
    {category&&<Modal title={category.type+" spending"} onClose={()=>select(null)}><div className="formcontent mp-transactions">
      <div className="mp-top"><h2>{cash(category.paise)}</h2><b>{category.percent.toFixed(1)}% of spending</b></div>
      {category.rows.map(r=><button className="v-list-row" key={r.id} onClick={()=>{select(null);edit(r)}}>
        <span>{dateText(r.date,prefs)} · {memberName(data.members,r.member_id)}<small>{r.type}</small></span>
        <b>{cash(cents(r.amount))}</b><ChevronRight size={16}/></button>)}
    </div></Modal>}
  </section>
}

export function MoveBudget({data,go,move}) {
  const [source,chooseFrom]=useState(""),[dest,chooseTo]=useState(""),[value,set]=useState("0");
  const {write,busy,warning}=useWrite();
  const rows=data.rows;
  const plans=useMemo(()=>rows.filter(r=>r.kind==="plan"&&!r._series&&!r._organizer&&
    (!r.member_id||data.members.some(m=>m.id===r.member_id))),[data]);
  const [sources,targets,from,to,limit]=useMemo(()=>{
    const norm=r=>r.category.trim().toLowerCase();
    const groups=new Map();
    for(const p of plans) {
      if(!groups.has(p.member_id))groups.set(p.member_id,new Set());
      groups.get(p.member_id).add(norm(p));
    }
    const sources=plans.filter(r=>groups.get(r.member_id).size>1);
    const from=choice(sources,source);
    const targets=from?plans.filter(r=>r.member_id===from.member_id&&norm(r)!==norm(from)):[];
    const to=choice(targets,dest);
    return [sources,targets,from,to,transferLimit(from,to,rows)];
  },[plans,source,dest,rows]);
  const n=amountOf(value),ok=n>0&&n<=limit;
  const labels=useMemo(()=>{
    const key=r=>(r.member_id||"shared")+"|"+r.category.trim().toLowerCase();
    const counts=new Map(),seen=new Map();
    for(const r of plans) counts.set(key(r),(counts.get(key(r))||0)+1);
    return new Map(plans.map(r=>{
      const k=key(r),index=(seen.get(k)||0)+1;
      seen.set(k,index);
      return [r.id,r.category+" · "+(r.member_id?memberName(data.members,r.member_id):"Shared")+" · "+
        cash(cents(r.amount))+(counts.get(k)>1?" #"+index:"")];
    }));
  },[plans,data.members]);
  const options=items=>items.map(r=><option key={r.id} value={r.id}>{labels.get(r.id)}</option>);
  return <section className="panel mp-card mp-move">
    <div className="mp-top"><h2><ArrowDownRight size={18}/>Move budget</h2><button className="textlink" onClick={()=>go("Budget plan")}>Budget plan <ArrowUpRight size={15}/></button></div>
    {!move?<p>This legacy server needs support for atomic changes. No allocations have been moved.</p>:!to?
      <Empty text="Add two one-time category budgets for the same person or two shared budgets. Repeating plans stay untouched." action="Plan categories" go={()=>go("Budget plan")}/>:
      <form className="mp-form" onSubmit={e=>{e.preventDefault();if(ok)write(async()=>{await move(from,to,n);set("0")})}}>
        <fieldset disabled={busy}>
          <div className="mp-pair">
            <label>From<select aria-label="From budget" value={from.id} onChange={e=>{chooseFrom(e.target.value);chooseTo("");set("0")}}>{options(sources)}</select></label>
            <label>To<select aria-label="To budget" value={to.id} onChange={e=>{chooseTo(e.target.value);set("0")}}>{options(targets)}</select></label>
          </div>
          <Extra label="Move amount" value={value} set={set} limit={limit}/>
          <p>{cash(limit)} available to move after recorded spending. The total budget stays the same.</p>
          {ok&&<div className="mp-result"><div>{from.category}<b>{cash(cents(from.amount)-n)}</b></div><ArrowRight size={16}/><div>{to.category}<b>{cash(cents(to.amount)+n)}</b></div></div>}
          {warning}
          <button disabled={!ok} className="btn purple">{ok?"Move "+cash(n):"Choose an amount"}</button>
        </fieldset>
      </form>}
  </section>
}
export function GoalPlan(props) {
  const {data,go}=props;
  const goals=itemDocs(data.docs,["Goal"]);
  const [selected,set]=useState("");
  const goal=choice(goals,selected);
  return <section className="panel mp-card mp-goals">
    <div className="mp-top"><h2><Goal size={18}/>Savings timeline</h2><button className="textlink" onClick={()=>go("Goals")}>Goals <ArrowUpRight size={15}/></button></div>
    {goal?<><Selector label="Choose a goal" items={goals} selected={goal} set={set}/>
      <GoalScenario key={goal.id+"-"+goal.revision} {...props} goal={goal}/></>:
      <Empty text="Pick a target for a trip, a purchase or a rainy day. See how an extra monthly contribution changes the finish date." action="Open savings goals" go={()=>go("Goals")}/>}
  </section>;
}
function GoalScenario({goal,save,first,prefs,notice}){
  const b=goal.body;
  const [base,setBase]=useState(validAmount(b.monthlySaving)?String(b.monthlySaving/100):"");
  const [extra,set]=useState("0"),[deposit,add]=useState(null);
  const {write,busy,warning}=useWrite();
  const regular=amountOf(base),additional=amountOf(extra);
  const sum=regular===null||additional===null?null:regular+additional;
  const now=goalProjection(b,regular,first),projected=goalProjection(b,sum,first);
  const faster=now&&projected?now.months-projected.months:0;
  const when=plan=>plan?.date?dateText(plan.date,prefs,true):plan?"> 100 years":"—";
  const left=Math.max(0,b.target-b.amount);
  const payment=amountOf(deposit);
  async function update(patch,msg){
    await save(goal.id,goal.revision,{...b,...patch});notice(msg);
  }
  return <>
    <GoalProgress item={goal}/>
    {left>0?<><button className="textlink" onClick={()=>add("")}><Plus size={16}/>Record savings</button>
      <Amount label="Monthly contribution" value={base} onChange={setBase} placeholder="0.00"/>
      <Extra label="Extra savings" value={extra} set={set} limit={Math.min(maximum-(regular||0),left,Math.max(1000000,regular||0,additional||0))}/>
      <div className="mp-result"><div>Current pace<b>{when(now)}</b></div><ArrowRight size={15}/><div>With extra<b>{when(projected)}</b></div></div>
      <p role="status">{faster>0?faster+" fewer monthly payments. ":!projected?"Enter your monthly contribution. ":""}Assumes no interest. Saving the pace leaves your cash balance unchanged.</p>
      <button className="btn" disabled={busy||!validAmount(sum)||sum===b.monthlySaving} onClick={()=>write(()=>update({monthlySaving:sum},"Savings pace saved"))}>
        {validAmount(sum)?"Save "+cash(sum)+" / month":"Save monthly pace"}</button></>:<p className="mp-clear"><Check size={18}/>Target reached</p>}
    {deposit===null?warning:<Modal title="Record savings" onClose={()=>!busy&&add(null)}>
      <form className="formcontent mp-form" onSubmit={e=>{e.preventDefault();if(payment>0&&payment<=left)
        write(async()=>{await update({amount:b.amount+payment},"Savings recorded");add(null)})}}>
        <p>Update {b.name} only. This does not create an expense or move money. Adjust any separate cash reserve if needed.</p>
        <Amount label="Amount saved" min=".01" max={left/100} value={deposit} onChange={add}/>
        {warning}<button disabled={busy||!payment||payment>left} className="btn purple">Record contribution</button>
      </form>
    </Modal>}
  </>
}
export function DebtPlan(props) {
  const {data,go}=props;
  const debts=debtsFrom(data.docs);
  const [selected,set]=useState("");
  const item=choice(debts,selected);
  return <section className="panel mp-card mp-debts">
    <div className="mp-top"><h2><Coins size={18}/>Debt-free date</h2><button className="textlink" onClick={()=>go("Accounts")}>Accounts <ArrowUpRight size={15}/></button></div>
    {item?<><Selector label="Loan or credit card" items={debts} selected={item} set={set}/>
      <DebtScenario key={item.id+"-"+item.revision} {...props} item={item} debts={debts}/></>:
      <Empty text="Enter a loan or credit card balance to compare fixed monthly payments and see a projected payoff date." action="Open accounts" go={()=>go("Accounts")}/>}
  </section>
}
function DebtScenario({item,debts,save,first,prefs,notice}) {
  const b=item.body;
  const [editing,edit]=useState(!debtTerms(b));
  const [payment,pay]=useState(debtTerms(b)?String(b.payment/100):""),[apr,rate]=useState(debtTerms(b)?String(b.aprBps/100):"");
  const [extra,set]=useState("0");
  const {write,busy,warning}=useWrite();
  const additional=amountOf(extra),monthly=amountOf(payment),basis=amountOf(apr);
  const ok=monthly>0&&basis!==null&&basis<=10000;
  const remaining=debts.filter(d=>!debtTerms(d.body));
  async function update(amount,aprBps){
    await save(item.id,item.revision,{...b,payment:amount,aprBps});notice("Payment assumptions saved");
  }
  if(editing)return <form className="mp-form" onSubmit={e=>{e.preventDefault();if(ok)write(()=>update(monthly,basis))}}>
    <fieldset disabled={busy}><div className="mp-pair"><Amount label="Monthly payment" min=".01" value={payment} onChange={pay}/>
      <Amount label="Annual interest" unit="%" max="100" value={apr} onChange={rate}/></div>
      <p>Use the outstanding amount and fixed payment for {b.name}. Enter 0 for an interest-free loan. Add terms for every outstanding loan and card to see a combined date.</p>
      {warning}
      <div className="mp-actions">
        {debtTerms(b)&&<button type="button" className="btn" onClick={()=>edit(false)}>Cancel</button>}
        <button className="btn purple" disabled={!ok}>Save payment terms</button>
      </div>
    </fieldset></form>;
  const scope=remaining.length?[item]:debts;
  const normal=payoff(scope,first),scenario=payoff(scope,first,additional||0,item.id);
  const end=p=>p?.date?dateText(p.date,prefs,true):"—";
  const issue=scenario?.issue,canUse=additional>0&&validAmount(b.payment+additional)&&!issue;
  const improvement=normal?.months&&scenario?.months?normal.months-scenario.months:0;
  return <>
    <div className="mp-top"><span>{cash(b.payment)} / month · {b.aprBps/100}% p.a.</span><button className="textlink" onClick={()=>edit(true)}><Pencil size={14}/>Edit terms</button></div>
    {remaining.length?<p className="mp-late">{b.name} only. Add terms for {remaining.map(d=>d.body.name).join(", ")} to see all debts.</p>:
      <p>{cash(scope.reduce((n,d)=>n+d.body.amount,0))} outstanding across {debts.length} {debts.length===1?"account":"accounts"}.</p>}
    <Extra label="Extra payment" value={extra} set={set} limit={Math.min(maximum-b.payment,Math.max(b.payment,additional||0,100000))}/>
    <div className="mp-result"><div>Current pace<b>{end(normal)}</b></div><ArrowRight size={16}/><div>With extra<b>{end(scenario)}</b></div></div>
    {issue?<p role="status" className="mp-late">{issue==="payment"?"A payment does not cover monthly interest. Increase it to see a payoff estimate.":"Payoff exceeds the 50-year projection."}</p>:<>
      <Trend series={scenario.path} compare={additional?normal?.path:null} label="Explore remaining debt" format={i=>!i?"Start":"Month "+i}/>
      <p role="status">{normal?.date&&additional?improvement+" months sooner · "+cash(normal.interest-scenario.interest)+" estimated interest saved. Dashed line shows the original plan.":cash(scenario.interest)+" projected interest."}</p>
    </>}
    {warning}
    <button className="btn" disabled={busy||!canUse} onClick={()=>write(()=>update(b.payment+additional,b.aprBps))}>
      {canUse?"Save "+cash(b.payment+additional)+" / month":"Preview an extra payment"}</button>
    <details><summary>Projection assumptions</summary><p>Each fixed monthly payment covers rounded monthly interest first, then principal. Extra payments apply only to {b.name}. No new charges, fees, payment rollover or rate changes. Actual statements can differ. Saving terms does not create bills or change your balance.</p></details>
  </>
}
