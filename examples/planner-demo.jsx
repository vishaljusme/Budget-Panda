// Separate, in-memory preview. No production build imports this file.
import React,{useMemo,useState} from "react";
import {createRoot} from "react-dom/client";
import {ArrowLeft,RotateCcw} from "lucide-react";
import "./preview.css";
import "../src/style.css";
import "../src/v3.css";
import "../src/glacier.css";
import "../src/motion.css";
import Planner from "../src/Planner";
import Modal from "../src/Modal";
import ThemePicker,{initializeTheme} from "../src/ThemePicker";
import Portfolio from "../src/Portfolio";
import {Review,Upcoming} from "../src/MoneyTools";
import {Amount} from "../src/PlannerFields";
import {usePayday,cash} from "../src/PlannerShortcut";
import {amountOf,planId,plusDays,transferLimit} from "../src/payday";
import {today,monthLabel,uid} from "../src/data";
import {cents,projectBills} from "../src/finance-core";
import logo from "../public/panda-mark.webp";

const now=today(),month=now.slice(0,7),me={id:"demo",name:"Me",role:"master"},members=[me];
const prefs={zone:"Asia/Kolkata",language:"en",region:"IN",unit:"INR"};
const documentOf=(id,body)=>({id,revision:1,body});
const docs=[
  documentOf(planId,{kind:"payday-v1",balance:3260000,booked:0,debt:200000,savings:400000,buffer:150000,start:now,until:plusDays(now,13)}),
  ...[["Internet",899,1],["Electricity",1520,3],["Music",149,6],["Rent",8500,9],["Train pass",950,10]].map(([name,amount,offset],i)=>
    documentOf("bill-"+i,{kind:"bill",name,amount,paid:false,member_id:me.id,date:plusDays(now,offset)})),
  documentOf("goal",{kind:"bp3",type:"Goal",name:"Japan trip",amount:4800000,target:12000000,monthlySaving:600000}),
  documentOf("laptop",{kind:"bp3",type:"Goal",name:"New laptop",amount:3500000,target:7500000,monthlySaving:500000}),
  documentOf("loan",{kind:"bp3",type:"Loan",name:"Car loan",amount:15800000,payment:950000,aprBps:930})
];
const entries=[["Groceries",10500,"plan"],["Travel",6200,"plan"],["Groceries",4210],["Travel",2120],["Eating out",1980],["Gym",850],["Shopping",1620],["Coffee",180],["Salary",78000,"income"]]
  .map(([category,amount,kind="expense"],i)=>({category,amount,kind,id:"entry-"+i,type:"Personal Expense",date:month+"-01",member_id:me.id,notes:""}));
docs[0].body.booked=entries.reduce((n,r)=>n+(r.date!==now||r.kind==="plan"?0:cents(r.amount)*(r.kind==="expense"?-1:1)),0);

function Demo(){
  const [stored,update]=useState(docs),[records,change]=useState(entries);
  const [page,setPage]=useState("Money planner"),[entry,review]=useState(null);
  const [message,notify]=useState("");
  function notice(text){notify(text);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notify(""),2800)}
  const data=useMemo(()=>{
    const items=projectBills(stored,month,members);
    const payments=items.filter(d=>d.body.kind==="bill"&&d.body.paid&&d.body.date.startsWith(month))
      .map(({id,body:b})=>({id,category:b.name,member_id:me.id,kind:"expense",type:"Family Expense",amount:b.amount,date:b.date,_organizer:"Upcoming"}));
    return {loadedMonth:month,me,members,docs:items,rows:[...records,...payments]};
  },[records,stored]);
  const payday=usePayday(data,prefs.zone,async()=>[]);
  const go=section=>{setPage(section);window.scrollTo(0,0)};
  const home=()=>go("Money planner");
  async function save(id,revision,body){
    update(old=>[...old.filter(d=>d.id!==id),{id,body,revision:revision+1}]);
  }
  async function move(a,b,n){
    if(n<=0||n>transferLimit(a,b,data.rows))throw Error("Check the available budget.");
    change(prev=>prev.map(r=>r===a||r===b?{...r,amount:(cents(r.amount)+(r===a?-n:n))/100}:r));notice("Budget moved");
  }
  function commit(e){
    e.preventDefault();
    const value=amountOf(entry.amount);
    if(!value||!entry.category.trim())return;
    change(old=>[...old.filter(r=>r.id!==entry.id),{...entry,category:entry.category.trim(),amount:value/100}]);
    review(null);notice("Sample entry saved");
  }
  function edit(r){if(r._organizer)go("Upcoming");else review(r)}
  const main=page==="Money planner";
  return <div className="frame bp-demo">
    <header className="demo-header"><div><img width="38" height="38" src={logo} alt=""/><b>Budget-Panda</b></div>
      <div><button className="btn" onClick={()=>{review(null);change(entries);update(docs);home();notice("Sample reset")}}><RotateCcw size={15}/>Reset</button><ThemePicker/></div>
    </header>
    <main>
      <div className="demo-heading"><div>{!main&&<button className="textlink" onClick={home}><ArrowLeft size={15}/>Money planner</button>}
        <h1>{page==="Reports & data"?"Monthly report":page}</h1>
        <p>{monthLabel(month)} · Sample data · Changes reset on reload</p></div>
      </div>
      {main?<Planner {...{data,month,go,payday,prefs,save,move,notice,edit}} setMonth={home}
        refresh={()=>{update([...stored]);notice("Sample refreshed")}}
        reviewExpense={row=>review({...row,id:uid(),kind:"expense",date:now})}/>:
        ["Goals","Accounts","Subscriptions"].includes(page)?<Portfolio {...data} {...{go,save,month,notice}} key={page} tab={page}/>:
        page==="Upcoming"?<Upcoming {...data} {...{save,month,notice}}/>:
        ["Reports & data","Insights"].includes(page)?<Review {...data} month={month} previous={null}/>:
        <section className="panel"><div className="mp-top"><h2>{page==="Tracker"?"Spending":"Category budgets"}</h2>
          <button className="btn purple" onClick={()=>review({id:uid(),category:"",type:"Personal Expense",member_id:me.id,amount:"",date:now,kind:page==="Tracker"?"expense":"plan"})}>Add entry</button></div>
          {data.rows.filter(r=>r.kind===(page==="Tracker"?"expense":"plan")).map(r=><button key={r.id} className="v-list-row" onClick={()=>edit(r)}><span>{r.category}</span><b>{cash(cents(r.amount))}</b></button>)}
        </section>}
      {entry&&<Modal title="Review sample entry" onClose={()=>review(null)}>
        <form className="formcontent mp-form" onSubmit={commit}>
          <label>Category<input required maxLength={80} value={entry.category} onChange={e=>review({...entry,category:e.target.value})}/></label>
          <Amount label="Amount" value={entry.amount} min=".01" onChange={amount=>review({...entry,amount})}/>
          <button className="btn purple" disabled={!entry.category.trim()||!amountOf(entry.amount)}>Save entry</button>
        </form></Modal>}
      {message&&<div role="status" className="toast">{message}</div>}
    </main>
  </div>
}
let noticeTimer;
initializeTheme();
createRoot(document.getElementById("root")).render(<Demo/>);
