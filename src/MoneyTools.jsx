import {PaymentField} from "./EntryExtras";
import {annotate} from "./finance-core";
import {SharingField,AllocationPicker} from "./ExpenseAllocation";
import {ExpenseDate} from "./Calendar";
import React, { useId, useMemo, useRef, useState } from "react";
import { AlarmClock, CalendarDays, Check, CircleCheck, Clock3, Pencil, Plus, ReceiptText, Wallet, X, Zap } from "lucide-react";
import { money, memberName, monthEnd, monthLabel, previousMonth, today, uid } from "./data";
import { budgetReview, categorySuggestions, monthDate, outstandingBy, positiveRupees } from "./money-tools-core";
import "./MoneyTools.css";

const asMoney = paise => money(paise / 100);
const dateFormat = new Intl.DateTimeFormat("en-IN", {day:"numeric", month:"short", year:"numeric"});
const dateText = date => dateFormat.format(new Date(date + "T12:00:00"));
const deltaText = delta => delta === 0 ? "No change" : (delta > 0 ? "+" : "−") + asMoney(Math.abs(delta));

function QuickForm({docs,rows, members, me, month, save, notice}) {
  const [method,setMethod]=useState("");
  const [amount,setAmount] = useState(""), [category,setCategory] = useState("");
  const [date,setDate] = useState(() => monthDate(month,today())), [notes,setNotes] = useState("");
  const [message,setMessage] = useState(""), [busy,setBusy] = useState(false);
  const [shared,setShared]=useState(false),[budget,setBudget]=useState(null);
  function chooseBudget(option) {
    setBudget(option || null);
    if(option){setCategory(option.category);setShared(option.owner==="shared");if(option.owner==="shared")setMethod("");}
  }
  function manualCategory(name){setBudget(null);setCategory(name);}
  const lock = useRef(false), id = useRef(null), list = useId();
  const options = useMemo(() => categorySuggestions(rows,me.id),[rows,me.id]);
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setMessage("");
    lock.current=true;setBusy(true);
    try {
      const name=category.trim(), value=positiveRupees(amount);
      if (!name) throw Error("Choose or enter a category.");
      if (date.slice(0,7) !== month) throw Error("Choose a date in the selected month.");
      const known = options.find(o => o.label.toLowerCase() === name.toLowerCase());
      id.current ||= uid();
      await save({id:id.current,member_id:me.id,kind:"expense",date,category:budget?.category || known?.label || name,type:budget?.type || known?.type || (shared ? "Family Expense" : "Personal Expense"),...(shared ? {is_shared:true} : {}),amount:value,notes:annotate(notes,method)});
      id.current=null;setAmount("");setNotes("");notice?.("Expense saved");
    } catch (error) { setMessage(error.message || "Couldn’t save the expense. Try again."); }
    finally { lock.current=false;setBusy(false); }
  }
  return <section className="money-box panel">
    <div className="money-heading"><span className="money-icon lilac"><Zap size={19}/></span><div><h2>Quick expense</h2><small>Paid by {me.name}</small></div></div>
    <form className="quick-fields" onSubmit={submit}><fieldset disabled={busy}>
      <SharingField shared={shared} onChange={value=>{setShared(value);setBudget(null);setMethod("");}}/>
      <AllocationPicker rows={rows} month={month} members={members} me={me} allowOtherMembers={false} selected={budget?.key} onSelect={chooseBudget} amount={amount}/>
      <label>Amount (₹)<input required inputMode="decimal" type="number" min=".01" max="999999999.99" step=".01" placeholder="0.00" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label>Category<input list={list} required maxLength={80} placeholder="Choose or type a category" value={category} onChange={e=>manualCategory(e.target.value)}/><datalist id={list}>{options.map(o=><option key={o.label} value={o.label}/>)}</datalist></label>
      <ExpenseDate month={month} value={date} onChange={setDate}/>
      <PaymentField {...{rows,method,setMethod,shared,docs}} owner={me.id}/>
      <label>Note <span className="field-optional">(optional)</span><input maxLength={1000} placeholder="What was it for?" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      <button className="btn purple" type="submit"><Plus size={16}/>{busy ? "Saving…" : "Add expense"}</button>
    </fieldset></form>
    {options.length>0 && <div className="quick-picks" aria-label="Suggested categories">{options.slice(0,4).map(o=><button type="button" key={o.label} disabled={busy} aria-pressed={category===o.label} onClick={()=>manualCategory(o.label)}>{o.label}</button>)}</div>}
    {message && <p role="alert" className="feedback bad">{message}</p>}
  </section>;
}
export function QuickExpense(props) {
  if (!props.me?.id) return null;
  return <QuickForm key={props.month + props.me.id} {...props}/>;
}

function BillForm({record,month,members,save,cancel,notice}) {
  const original=record?.body;
  const [name,setName]=useState(original?.name || ""),[amount,setAmount]=useState(original?.amount ?? "");
  const [date,setDate]=useState(original?.date || monthDate(month,today())),[owner,setOwner]=useState(original?.member_id || members[0]?.id || "");
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const lock=useRef(false),id=useRef(null);
  async function submit(e) {
    e.preventDefault();if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try {
      const value=positiveRupees(amount),title=name.trim();
      if(!title || !members.some(m=>m.id===owner)) throw Error("Enter a name and choose the member responsible.");
      id.current ||= record?.id || uid();
      await save(id.current,record?.revision || 0,{kind:"bill",name:title,date,member_id:owner,amount:value,paid:original?.paid || false});
      notice?.(original ? "Bill updated" : "Bill added");cancel();
    } catch(err){setError(err.message || "Couldn’t save the bill.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <form className="bill-form" onSubmit={submit} aria-label={original ? "Edit bill" : "New bill"}><fieldset disabled={busy}>
    <div className="money-title"><h3>{original ? "Edit bill" : "New bill"}</h3><button type="button" className="iconbtn" aria-label="Close bill form" onClick={cancel}><X size={16}/></button></div>
    <div className="bill-fields"><label>Bill name<input autoFocus maxLength={80} required value={name} placeholder="Electricity bill" onChange={e=>setName(e.target.value)}/></label>
      <label>Amount (₹)<input type="number" required inputMode="decimal" min=".01" max="999999999.99" step=".01" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <label>Due date<input type="date" required min="1900-01-01" max="9999-12-31" value={date} onChange={e=>setDate(e.target.value)}/></label>
      <label>Assigned member<select value={owner} required onChange={e=>setOwner(e.target.value)}>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div>
    <div className="formbuttons"><button type="button" className="btn" onClick={cancel}>Cancel</button><button type="submit" className="btn purple">{busy?"Saving…":"Save bill"}</button></div>
    {error&&<p role="alert" className="feedback bad">{error}</p>}
  </fieldset></form>;
}

function BillsPanel({docs,save,members,month,notice}) {
  const [filter,setFilter]=useState("unpaid"),[editing,setEditing]=useState(null),[working,setWorking]=useState(null),[error,setError]=useState("");
  const lock=useRef(false),now=today(),end=monthEnd(month);
  const bills=docs.filter(d=>d.body?.kind==="bill");
  const due=bills.filter(d=>!d.body.paid && d.body.date<=end).sort((a,b)=>a.body.date.localeCompare(b.body.date) || a.body.name.localeCompare(b.body.name));
  const paid=bills.filter(d=>d.body.paid&&d.body.date.startsWith(month)).sort((a,b)=>b.body.date.localeCompare(a.body.date));
  const total=rows=>rows.reduce((s,d)=>s+Math.round(d.body.amount*100),0);
  async function toggle(doc) {
    if(lock.current)return;lock.current=true;setWorking(doc.id);setError("");
    try {
      await save(doc.id,doc.revision,{...doc.body,paid:!doc.body.paid});
      notice?.(doc.body.paid?"Bill marked unpaid":"Bill marked paid");
    } catch(e){setError(e.message||"Couldn’t update this bill.");}
    finally{lock.current=false;setWorking(null);}
  }
  const shown=filter==="unpaid"?due:paid;
  return <div className="money-tools">
    <div className="money-metrics">
      <Metric icon={Wallet} tone="lilac" label="Unpaid through month-end" value={asMoney(total(due))} detail={due.length+" bills"}/>
      <Metric icon={AlarmClock} tone="peach" label="Overdue" value={asMoney(total(due.filter(d=>d.body.date<now)))} detail="Unpaid and past their due date"/>
      <Metric icon={CircleCheck} tone="mint" label="Paid for this month" value={asMoney(total(paid))} detail="Based on the bill due date"/>
    </div>
    <section className="money-box panel"><div className="money-title"><div><h2>Bill schedule</h2><p>{monthLabel(month)}</p></div>
      {save && <button type="button" className="btn purple" disabled={!!working||!members.length||!!editing} onClick={()=>setEditing({})}><Plus size={16}/>Add bill</button>}</div>
      {editing&&<BillForm key={editing.id || "new"} record={editing.id?editing:null} members={members} month={month} save={save} cancel={()=>setEditing(null)} notice={notice}/>}
      <div className="seg bill-filters" role="group" aria-label="Bill status">{["unpaid","paid"].map(f=><button key={f} type="button" aria-pressed={filter===f} className={filter===f?"active":""} onClick={()=>setFilter(f)}>{f==="unpaid"?"Unpaid":"Paid"} ({f==="unpaid"?due.length:paid.length})</button>)}</div>
      {error&&<p className="feedback bad" role="alert">{error}</p>}
      <div className="bill-list">{shown.map(doc=>{const b=doc.body, late=!b.paid&&b.date<now;return <article key={doc.id} className="bill-row">
        <div className="bill-info"><span className={"money-icon "+(b.paid?"mint":late?"peach":"lilac")}>{b.paid?<CircleCheck size={18}/>:late?<AlarmClock size={18}/>:<CalendarDays size={18}/>}</span>
          <div><h3>{b.name}</h3><small>{memberName(members,b.member_id)} · {dateText(b.date)}</small></div></div>
        <div className="bill-value"><strong>{money(b.amount)}</strong><small className={late?"late-text":""}>{b.paid?"Paid":late?"Overdue":b.date===now?"Due today":"Upcoming"}</small></div>
        {save && <div className="bill-actions">{!b.paid&&<button type="button" className="iconbtn bordered" disabled={!!working||!!editing} aria-label={"Edit "+b.name} onClick={()=>setEditing(doc)}><Pencil size={15}/></button>}
          <button type="button" className="btn sm" disabled={!!working||!!editing} onClick={()=>toggle(doc)}>{!b.paid&&<Check size={14}/>}
            {working===doc.id?"Saving…":b.paid?"Mark unpaid":"Mark paid"}</button></div>}
      </article>})}</div>
      {!shown.length && <p className="money-empty"><CalendarDays size={24}/>{filter==="unpaid"?"No unpaid bills due by the end of this month.":"No bills due this month have been marked paid."}</p>}
    </section>
  </div>;
}
export function Upcoming(props) {
  return <BillsPanel key={props.month} {...props}/>;
}

function Metric({icon:Icon,tone,label,value,detail}) {
  return <section className="money-metric"><span className={"money-icon "+tone}><Icon size={18}/></span><div><h3>{label}</h3><strong>{value}</strong><small>{detail}</small></div></section>;
}

export function Review({rows,previous,docs,month}) {
  const data=useMemo(()=>budgetReview(rows,previous),[rows,previous]);
  const open=useMemo(()=>outstandingBy(docs,monthEnd(month)),[docs,month]);
  const difference=data.previousSpent===null?null:data.expense-data.previousSpent;
  return <div className="money-tools">
    <div className="money-metrics">
      <Metric icon={ReceiptText} tone="lilac" label="Recorded spending" value={asMoney(data.expense)} detail={"Budget "+asMoney(data.plan)}/>
      <Metric icon={Wallet} tone={data.plan>=data.expense?"mint":"peach"} label={data.plan>=data.expense?"Budget remaining":"Over budget"} value={asMoney(Math.abs(data.plan-data.expense))} detail={data.plan?Math.round(data.expense/data.plan*100)+"% of plan used":"No budget entered"}/>
      <Metric icon={Clock3} tone="lilac" label="Spending change" value={difference===null?"—":deltaText(difference)} detail={difference===null?"Previous month unavailable":"Compared with "+monthLabel(previousMonth(month))}/>
    </div>
    <section className="money-box panel"><div className="money-title"><div><h2>Category review</h2><p>{monthLabel(month)} compared with {monthLabel(previousMonth(month))}</p></div></div>
      {data.categories.length?<div className="review-table-scroll"><table className="review-table"><thead><tr>{["Category","Budget","Spent","Remaining","Change in spending"].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
        <tbody>{data.categories.map(c=><tr key={c.name}><th scope="row">{c.name}</th><td>{asMoney(c.plan)}</td><td>{asMoney(c.spent)}</td><td className={c.spent>c.plan?"late-text":""}>{asMoney(c.plan-c.spent)}</td><td>{difference===null?"—":deltaText(c.spent-c.previous)}</td></tr>)}</tbody>
      </table></div>:<p className="money-empty">No category activity to compare.</p>}
    </section>
    <div className="review-pair">{[["Outstanding bills",open.bills,"Currently unpaid bills due by month-end."],["Unsettled groups",open.trips,"Net amounts owed between participants through month-end."]].map(([title,items,detail])=><section className="panel money-box" key={title}>
      <div className="money-title"><h2>{title}</h2><b>{asMoney(items.reduce((sum,i)=>sum+i.paise,0))}</b></div>
      <p className="review-hint">{detail}</p>
      {items.length?<ul className="review-list">{items.map(i=><li key={i.id}><div>{i.name}{i.date&&<small>{dateText(i.date)}</small>}</div><strong>{asMoney(i.paise)}</strong></li>)}</ul>:<p className="money-empty compact">No outstanding balances.</p>}
    </section>)}</div>
  </div>;
}
