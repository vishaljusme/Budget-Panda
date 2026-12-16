import {Cover,TripStories} from "./TripStories";
import {QRCodeSVG} from "qrcode.react";
import React,{useState,useRef} from 'react';
import {MapPin,Compass,Plane,UsersRound,Plus,Pencil,ReceiptText,ArrowLeftRight,Download,Share2,Check,LockKeyhole,Wallet,Trash2,ChevronDown} from 'lucide-react';
import {Modal} from './Tools';
import {uid,today} from './data';
import {amountInput,amountPaise,balances,moneyText,splitExpense,suggestedPayments,tripCSV,validDate,validateSettlement} from './trip-model';
import './Trips.css';
import ReceiptEditor,{newItem} from './ReceiptEditor';
import GroupDirectory from './GroupDirectory';
import GroupImport from './GroupImport';
import {groupType,groupTypes,itemizeBill} from './group-bills';
import {displayTripCode} from './trip-code';
import {accessField,assignedEmail} from './trip-access';
import TripDevices from './TripDevices';
import {guestLink} from "./guest-link";
import {tripCategories,knownTripCategories} from './trip-categories';


const modeLabels={equal:'Equal',exact:'Exact amounts',percent:'Percentages',shares:'Weighted shares',itemized:'Itemized receipt',treat:'My treat (payer covers all)'};
const dateText=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
const replaceItem=(items,next)=>items.some(item=>item.id===next.id)?items.map(item=>item.id===next.id?next:item):[...items,next];
const names=(p,id)=>p.find(person=>person.id===id)?.name||'Participant';
const chooseDate=(trip)=>today()<trip.start_date?trip.start_date:trip.end_date&&today()>trip.end_date?trip.end_date:today();

function activeParticipant(person, members) {
  if (person.inactive) return false;
  return !person.member_id || !members || members.some(m => m.id === person.member_id);
}
function TripForm({body,members,submit,busy,local}) {
  const [name,setName]=useState(body?.name||''),[start,setStart]=useState(body?.start_date||today()),[end,setEnd]=useState(body?.end_date||''),[budget,setBudget]=useState(amountInput(body?.budget));
  const [people,setPeople]=useState(()=>body?.participants||members.map(m=>({id:uid(),name:m.name,member_id:m.id}))),[guest,setGuest]=useState(''),[err,setErr]=useState('');
  const [type,setType]=useState(body?groupType(body):'Trip');
  const activePeople = people.filter(p => activeParticipant(p, members));
  const used=new Set([...(body?.expenses||[]).flatMap(e=>[e.payer,...Object.keys(e.shares)]),...(body?.settlements||[]).flatMap(s=>[s.from,s.to])]);
  function addGuest(){const n=guest.trim();if(!n)return;if(people.some(p=>p.name.toLowerCase()===n.toLowerCase())){setErr('Choose a distinct name for this guest.');return;}setPeople([...people,{id:uid(),name:n,member_id:null}]);setGuest('');setErr('');}
  async function save(e){e.preventDefault();setErr('');try{
    if(!name.trim()||!validDate(start)||end&&(!validDate(end)||end<start))throw Error('Enter a group name and valid dates.');
    if(guest.trim())throw Error('Add the typed guest to the group, or clear their name.');
    if(!people.length)throw Error('Include at least one participant.');
    const addresses=activePeople.map(assignedEmail).filter(Boolean);
    if(addresses.some(v=>!/^\S+@[^\s@]+\.[^\s@]+$/.test(v))||new Set(addresses).size!==addresses.length)throw Error('Assign a distinct, valid email to each guest.');
    const personNames=activePeople.map(p=>p.name.trim().toLowerCase());
    if(personNames.includes('') || new Set(personNames).size!==activePeople.length)throw Error('Give each person a distinct name.');
    const participants = people.map(p => activeParticipant(p,members)
      ? {...p,name:p.name.trim(),[accessField(p)]:assignedEmail(p)}
      : {id:p.id, member_id:p.member_id, name:"Removed member", inactive:true});
    await submit({...body,kind:'trip',group_type:type,name:name.trim(),start_date:start,end_date:end,budget:budget===''?null:amountPaise(budget,true),participants,expenses:body?.expenses||[],settlements:body?.settlements||[],status:body?.status||'open'});
  }catch(e){setErr(e.message);}}
  return <form className="formcontent tripform" onSubmit={save}><fieldset disabled={busy}><label>Group type<select value={type} onChange={e=>setType(e.target.value)}>{groupTypes.map(t=><option key={t}>{t}</option>)}</select></label><label>Group name<input autoFocus required maxLength={100} value={name} placeholder="e.g. Apartment expenses" onChange={e=>setName(e.target.value)}/></label><div className="formgrid"><label>Start date<input type="date" min="1900-01-01" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>End date (optional)<input type="date" min={start} value={end} onChange={e=>setEnd(e.target.value)}/></label></div><label>Group budget (₹, optional)<input type="number" step=".01" min="0" value={budget} placeholder="Enter amount" onChange={e=>setBudget(e.target.value)}/></label>
  {members.length>0&&<div className="trip-field-title">Family participants</div>}<div className="trip-picks">{members.map(m=>{const p=people.find(p=>p.member_id===m.id);return <label key={m.id}><input type="checkbox" checked={!!p} disabled={p&&used.has(p.id)} onChange={()=>setPeople(p?people.filter(x=>x.id!==p.id):[...people,{id:uid(),name:m.name,member_id:m.id}])}/>{m.name}</label>})}</div>
  <label>Person’s name<div className="trip-inline"><input maxLength={80} value={guest} placeholder="Enter a name" onChange={e=>setGuest(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addGuest()}}}/><button type="button" className="btn" onClick={addGuest}>Add person</button></div></label>
  {!local&&<><div className="trip-field-title">Guest sign-in access</div><p className="fieldnote">Enter the email each person will sign in with. Leave it blank for anyone who only takes part in splits.</p></>}
  {activePeople.length < people.length && <p className="fieldnote">Former participants remain on historical entries only.</p>}
  {activePeople.map(p=><div className="guest-assignment" key={p.id}>{!p.member_id&&<label>Participant name<input required value={p.name} maxLength={80} onChange={e=>setPeople(people.map(person=>person.id===p.id?{...person,name:e.target.value}:person))}/></label>}{!local&&<label>{p.name} · guest sign-in email<input type="email" maxLength={254} autoComplete="off" placeholder="name@example.com" value={p[accessField(p)]||''} onChange={e=>setPeople(people.map(x=>x.id===p.id?{...x,[accessField(x)]:e.target.value}:x))}/></label>}{!p.member_id&&!used.has(p.id)&&<button type="button" className="textlink" onClick={()=>setPeople(people.filter(x=>x.id!==p.id))}>Remove {p.name}</button>}</div>)}
  <Feedback error={err}/><div className="formbuttons"><button className="btn purple">{busy?'Saving…':body?'Save group':'Create group'}</button></div></fieldset></form>
}
function Feedback({error}){return error?<div className="feedback bad" role="alert">{error}</div>:null}
export function ExpenseForm(props) {
  const {trip, expense, members} = props;
  // Historical shares remain editable. A new split starts with active people only.
  const people = trip.participants.filter(person =>
    activeParticipant(person, members) || expense?.payer === person.id ||
    Object.hasOwn(expense?.shares || {}, person.id));
  if (!people.length) return <p role="alert">Add a participant in Group details before recording an expense.</p>;
  return <ExpenseEditor {...props} people={people}/>;
}
function ExpenseEditor({trip,expense,submit,busy,guestId,people}){
 const [date,setDate]=useState(expense?.date||chooseDate(trip)),[category,setCategory]=useState(expense?.category||'Food'),[note,setNote]=useState(expense?.note||''),[amount,setAmount]=useState(amountInput(expense?.amount)),[payer,setPayer]=useState(guestId||expense?.payer||people[0].id),[mode,setMode]=useState(expense?.split_mode|| (expense?'exact':'equal')),[ids,setIds]=useState(expense?Object.keys(expense.shares):people.map(p=>p.id)),[inputs,setInputs]=useState(expense?.split_inputs|| (expense?Object.fromEntries(Object.entries(expense.shares).map(([k,v])=>[k,amountInput(v)])):{})),[err,setErr]=useState('');
 const [custom,setCustom]=useState(!!expense&&!knownTripCategories.has(expense.category));
 const [receipt,setReceipt]=useState(()=>expense?.receipt||{items:[newItem(people)],tax:'',tip:''});
 let bill,calculated,validation='';
 try {
   if(mode==='itemized'){bill=itemizeBill(receipt,people.map(p=>p.id));calculated=bill.shares;}
   else calculated=mode==='treat'?{[payer]:amountPaise(amount)}:splitExpense(amountPaise(amount),ids,mode,inputs);
 }catch(e){validation=e.message}
 function chooseMode(next){if(next===mode)return;
   let chosen=ids;
   if(bill){setAmount(amountInput(bill.total));chosen=Object.keys(bill.shares);setIds(chosen);}
   let values={};
   if(next==='percent'&&chosen.length){const parts=splitExpense(10000,chosen,'equal');values=Object.fromEntries(chosen.map(id=>[id,String(parts[id]/100)]));}
   if(next==='exact'&&chosen.length){let parts;try{parts=calculated||splitExpense(amountPaise(amount),chosen,'equal');}catch{} values=Object.fromEntries(chosen.map(id=>[id,parts?amountInput(parts[id]??0):'']));}
   if(next==='shares')values=Object.fromEntries(chosen.map(id=>[id,'1']));
   setMode(next);setInputs(values);setErr('');
 }
 async function save(e){e.preventDefault();setErr('');try{if(!category.trim()||!validDate(date))throw Error('Choose a category and expense date.');
  if(!calculated)throw Error(validation);const r={...(expense?.guest_author && expense.payer===payer ? {guest_author:expense.guest_author}:{}),id:expense?.id||uid(),date,category:category.trim(),note:note.trim(),amount:bill?.total??amountPaise(amount),payer,shares:calculated,split_mode:mode,split_inputs:['percent','shares','exact'].includes(mode)?Object.fromEntries(ids.map(id=>[id,inputs[id]||'0'])):{},...(bill?{receipt}: {})};
  await submit({...trip,expenses:replaceItem(trip.expenses,r)});}catch(e){setErr(e.message);}}
 return <form className="formcontent tripform" onSubmit={save}><fieldset disabled={busy}><label>Split method<select value={mode} onChange={e=>chooseMode(e.target.value)}>{Object.entries(modeLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><div className="formgrid">{mode!=='itemized'&&<label>Amount (₹)<input autoFocus type="number" step=".01" min=".01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label>}<label>Paid on<input type="date" min="1900-01-01" value={date} required onChange={e=>setDate(e.target.value)}/></label></div><div className="formgrid"><label>Category<select value={custom?'__custom':category} onChange={e=>{const v=e.target.value;setCustom(v==='__custom');setCategory(v==='__custom'?'':v)}}>{Object.entries(tripCategories).map(([group,values])=><optgroup key={group} label={group}>{values.map(c=><option key={c}>{c}</option>)}</optgroup>)}<option value="__custom">Custom category…</option></select></label><label>Paid by<select disabled={!!guestId} value={payer} onChange={e=>setPayer(e.target.value)}>{people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div>{custom&&<label>Custom category<input maxLength={100} required value={category} onChange={e=>setCategory(e.target.value)}/></label>}<label>Description (optional)<input maxLength={350} placeholder="e.g. Lunch at the beach" value={note} onChange={e=>setNote(e.target.value)}/></label>
 {mode==='itemized'?<><ReceiptEditor people={people} receipt={receipt} setReceipt={setReceipt} bill={bill}/>{guestId&&<p className="fieldnote">Guest entries save the calculated amount for each person. You can edit those amounts later.</p>}</>:mode==='treat'?<p className="fieldnote">The payer covers the full amount. Nobody owes a repayment for this expense.</p>:<div className="trip-split">{people.map(p=>{const selected=ids.includes(p.id);return <div key={p.id}><label className="trip-check"><input type="checkbox" checked={selected} onChange={()=>{setIds(selected?ids.filter(id=>id!==p.id):[...ids,p.id]);if(!selected&&mode==='shares'&&inputs[p.id]===undefined)setInputs({...inputs,[p.id]:'1'})}}/>{p.name}</label>{mode!=='equal'&&selected&&<input type="number" className="trip-numeric" min="0" step={mode==='shares'?'.0001':'.01'} aria-label={p.name+' '+modeLabels[mode]} value={inputs[p.id]??''} onChange={e=>setInputs({...inputs,[p.id]:e.target.value})}/>}<small>{calculated&&selected?moneyText(calculated[p.id]):'—'}</small></div>})}</div>}
 {(amount||mode==='itemized')&&validation&&<p className="fieldnote">{validation}</p>}<Feedback error={err}/><div className="formbuttons"><button className="btn purple">{busy?'Saving…':'Save expense'}</button></div></fieldset></form>
}
function SettlementForm({trip,existing,proposal,submit,busy}){
 const ledger=balances(trip,existing?.id),debt=ledger.filter(p=>p.amount<0),credit=ledger.filter(p=>p.amount>0);
 const [from,setFrom]=useState(existing?.from||proposal?.from||debt[0]?.id||''),[to,setTo]=useState(existing?.to||proposal?.to||credit[0]?.id||''),[amount,setAmount]=useState(amountInput(existing?.amount??proposal?.amount)),[date,setDate]=useState(existing?.date||today()),[err,setErr]=useState('');
 const max=Math.max(0,Math.min(-(ledger.find(p=>p.id===from)?.amount||0),ledger.find(p=>p.id===to)?.amount||0));
 async function save(e){e.preventDefault();setErr('');try{const s={id:existing?.id||uid(),from,to,amount:amountPaise(amount),date};validateSettlement(trip,s);await submit({...trip,settlements:replaceItem(trip.settlements||[],s)});}catch(e){setErr(e.message)}}
 return <form className="formcontent tripform" onSubmit={save}><fieldset disabled={busy}><div className="formgrid"><label>Paid by<select value={from} required onChange={e=>setFrom(e.target.value)}>{ledger.filter(p=>p.amount<0||p.id===from).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Paid to<select value={to} required onChange={e=>setTo(e.target.value)}>{ledger.filter(p=>p.amount>0||p.id===to).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></div><label>Amount repaid (₹)<input autoFocus type="number" min=".01" step=".01" value={amount} required onChange={e=>setAmount(e.target.value)}/></label><p className="fieldnote">Outstanding between these two people: {moneyText(max)}. Enter a smaller amount for a partial repayment.</p><label>Payment date<input type="date" min="1900-01-01" value={date} required onChange={e=>setDate(e.target.value)}/></label><Feedback error={err}/><div className="formbuttons"><button className="btn purple">{busy?'Saving…':'Save settlement'}</button></div></fieldset></form>
}

function downloadCsv(trip) {
  const url=URL.createObjectURL(new Blob([tripCSV(trip)],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");link.href=url;link.download="Budget-Panda-group.csv";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function Trips({accountId,docs,save,members,notice,project,pinned,cloud,local=false,allowDeviceImport=false,example}) {
  const trips=docs.filter(d=>d.body.kind==="trip");
  const [selected,setSelected]=useState(null),[editor,setEditor]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[link,setLink]=useState("");
  const lock=useRef(false);
  const doc=trips.find(d=>d.id===selected),trip=doc?.body;
  const open=trip?.status!=="closed";
  const ledger=trip?balances(trip):[], payments=suggestedPayments(ledger);
  function show(kind,item) {setEditor({kind,item,base:doc});setError("");setLink("");}
  async function persist(body,base,action,importId) {
    if(lock.current)throw Error("A save is already in progress.");
    lock.current=true;setBusy(true);setError("");
    try {
      const id=base?.id||importId||uid();
      const event=action || ({create:"Group created",trip:"Group details changed",expense:editor?.item?"Expense updated":"Expense added",settle:"Repayment recorded",repayment:"Repayment updated"})[editor?.kind];
      const oldItem=editor?.item;
      const updated=editor?.kind==="expense"?body.expenses.find(x=>x.id===oldItem?.id):editor?.kind==="repayment"?body.settlements.find(x=>x.id===oldItem?.id):null;
      const history=[...(base?.body.history||body.history||[]),{at:new Date().toISOString(),action:event,previous:updated?oldItem.amount:null,current:updated?.amount??null}];
      await save(id,base?.revision||0,{...body,history});
      setSelected(id);setEditor(null);setLink("");notice?.("Group saved");
    } finally {lock.current=false;setBusy(false);}
  }
  async function toggle(){try{await persist({...trip,status:open?"closed":"open"},doc,open?"Group closed":"Group reopened")}catch(e){setError(e.message)}}
  function share(){try{setLink(guestLink(location.href,project,pinned,cloud,trip.trip_code))}catch(e){setError(e.message)}}
  return <div className="trip-work">
    {!trip ? <><GroupDirectory docs={trips} create={()=>show("create")} example={example?async()=>{try{setSelected(await example());setError("")}catch(e){setError(e.message)}}:null} select={id=>{setSelected(id);setLink("");setError("")}}/>{(!local || allowDeviceImport)&&<div className="trip-actions"><button className="btn" onClick={()=>show("import")}>Import from this browser</button></div>}</>:
    <><div className="trip-actions"><button className="btn" onClick={()=>{setSelected(null);setLink("");setError("")}}>All groups</button><button className="btn" disabled={busy} onClick={toggle}>{open?"Close group":"Reopen group"}</button></div>
    <section className="panel trip-panel"><Cover trip={trip}/><header><div><MapPin/><h2>{trip.name}</h2></div>{open&&<button className="btn" onClick={()=>show("trip")}>Edit group</button>}</header>
    <p>{groupType(trip)} · {dateText(trip.start_date)}{trip.end_date&&" – "+dateText(trip.end_date)} · {trip.participants.length} participants · {open?"Open":"Closed"}</p>
    {!local&&<details className="guest-management"><summary>Guest access</summary>{trip.trip_code?<div className="trip-access-id"><div><small>Guest group ID</small><strong>{displayTripCode(trip.trip_code)}</strong></div><button className="btn" onClick={()=>navigator.clipboard ? navigator.clipboard.writeText(displayTripCode(trip.trip_code)).then(()=>notice("Group ID copied")).catch(()=>setError("Select the Group ID to copy it.")) : setError("Select the Group ID to copy it.")}>Copy ID</button></div>:<p className="feedback bad">Run the latest setup.sql and refresh to generate guest Trip IDs.</p>}
    <div className="trip-access-summary"><p>{trip.participants.some(p=>assignedEmail(p)) ? "Guest sign-in enabled for " + trip.participants.filter(p=>assignedEmail(p)).map(p=>p.name).join(", ") + "." : "No one has guest access yet. Assign an email before sharing this ID."}</p>{open&&<button className="btn" onClick={()=>show("trip")}>Manage guest access</button>}</div></details>}
    <div className="trip-total"><small>Group spending</small><strong>{moneyText(trip.expenses.reduce((s,e)=>s+e.amount,0))}</strong>{trip.budget!=null&&<span>Budget {moneyText(trip.budget)}</span>}</div>
    <div className="trip-actions">{open&&<button className="btn purple" onClick={()=>show("expense")}><Plus size={16}/>Add expense</button>}<button className="btn" onClick={()=>downloadCsv(trip)}>Export CSV</button>{!local&&<button className="btn" disabled={!trip.trip_code||!trip.participants.some(p=>assignedEmail(p))} onClick={share}>Guest sign-in link</button>}<button className="btn" onClick={()=>window.print()}>Print / Save PDF</button></div>
    {link&&open&&trip.participants.some(p=>assignedEmail(p))&&<div className="bp-trip-link"><label>Guest sign-in link<input readOnly value={link} onFocus={e=>e.target.select()}/><button className="btn" onClick={async()=>{
      try { await navigator.clipboard.writeText(link); notice("Link copied"); }
      catch { setError("Select and copy the link above."); }
    }}>Copy link</button></label>
      {link.length<1400&&<figure className="bp-trip-qr"><QRCodeSVG title="Assigned guest sign-in link" value={link} size={184} marginSize={4}/><figcaption>Scan to open guest sign-in. Each guest still needs their assigned account.</figcaption></figure>}
    </div>}</section>
    <TripStories trip={trip} ledger={ledger} key={doc.id}/>
    {!local && !cloud && trip.trip_code && <TripDevices key={doc.id} accountId={accountId} trip={trip}/>}
    <section className="panel trip-panel"><h2>Group balances</h2>{ledger.map(p=><div className="trip-line" key={p.id}><span>{p.name}<small>Paid {moneyText(p.paid)} · Share {moneyText(p.share)}</small></span><b>{p.amount===0?"Settled":(p.amount>0?"Receives ":"Owes ")+moneyText(Math.abs(p.amount))}</b></div>)}
    {payments.length>0&&<h3>Suggested payments</h3>}{payments.map(s=><div className="trip-line" key={s.from+s.to}><span>{names(trip.participants,s.from)} pays {names(trip.participants,s.to)} · {moneyText(s.amount)}</span>{open&&<button className="btn" onClick={()=>show("settle",s)}>Record payment</button>}</div>)}</section>
    <section className="panel trip-panel"><h2>Expenses</h2>{!trip.expenses.length&&<p>No expenses recorded yet.</p>}{[...trip.expenses].sort((a,b)=>b.date.localeCompare(a.date)).map(e=><div className="trip-line" key={e.id}><span><b>{e.note||e.category}</b><small>{e.category} · {names(trip.participants,e.payer)} · {dateText(e.date)}{e.receipt&&" · "+e.receipt.items.length+" receipt items"}</small></span><span>{moneyText(e.amount)}</span>{open&&<button className="btn" onClick={()=>show("expense",e)}>Edit</button>}</div>)}</section>
    <section className="panel trip-panel"><h2>Repayments</h2>{!trip.settlements.length&&<p>No repayments recorded.</p>}{trip.settlements.map(s=><div className="trip-line" key={s.id}><span>{names(trip.participants,s.from)} to {names(trip.participants,s.to)}<small>{dateText(s.date)}</small></span><b>{moneyText(s.amount)}</b>{open&&<button className="btn" onClick={()=>show("repayment",s)}>Edit</button>}</div>)}</section></>}
    {trip && <details className="panel trip-panel"><summary>Change history</summary>{[...(trip.history||[])].reverse().map((e,i)=><p key={i}>{e.action}{e.previous!=null && " · "+moneyText(e.previous)+" → "+moneyText(e.current)} <small>{new Date(e.at).toLocaleString("en-IN")}</small></p>)}</details>}
    <Feedback error={error}/>
    {editor&&<Modal title={({import:"Import a group",create:"Create group",trip:"Group details",expense:"Shared expense",settle:"Record repayment",repayment:"Edit repayment"})[editor.kind]} onClose={()=>{if(!busy)setEditor(null)}}>
    {editor.kind==="import"?<GroupImport docs={docs} members={members} busy={busy} submit={(id,body)=>persist(body,null,"Imported from this browser",id)}/>:["trip","create"].includes(editor.kind)?<TripForm local={local} members={members} body={editor.base?.body} submit={body=>persist(body,editor.base)} busy={busy}/>:editor.kind==="expense"?<ExpenseForm members={members} trip={editor.base.body} expense={editor.item} submit={body=>persist(body,editor.base)} busy={busy}/>:<SettlementForm trip={editor.base.body} existing={editor.kind==="repayment"?editor.item:null} proposal={editor.kind==="settle"?editor.item:null} submit={body=>persist(body,editor.base)} busy={busy}/>}</Modal>}
  </div>
}
