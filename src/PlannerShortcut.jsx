import React,{useEffect,useState} from "react";
import {ArrowUpRight,CalendarRange} from "lucide-react";
import {money} from "./data.js";
import {translate} from "./platform.js";
import {planId,validPlan,planMonths,forecast} from "./payday.js";
import "./PlannerShortcut.css";

export const cash=amount=>money(amount/100);
export const dateText=(value,prefs,year=false)=>prefs.date==="iso"?value:
  new Intl.DateTimeFormat(prefs.language+"-"+prefs.region,{timeZone:"UTC",day:"numeric",month:"short",...(year?{year:"numeric"}:{})}).format(new Date(value+"T00:00:00Z"));
const localDate=zone=>new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(new Date());

// Refresh the forecast on a new workspace snapshot. Never render a result
// from another household, month or midnight rollover while a read is pending.
export function usePayday(data,zone,loadMonth) {
  const [today,update]=useState(()=>localDate(zone)),[estimate,set]=useState(null);
  useEffect(()=>{
    function check(){update(localDate(zone))}
    check();
    const timer=setInterval(check,30000);
    window.addEventListener("focus",check);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",check)};
  },[zone]);
  const current=data?.loadedMonth===today.slice(0,7);
  const doc=data?.docs.find(d=>d.id===planId);
  const saved=validPlan(doc?.body)?doc.body:null;
  const active=saved&&today>=saved.start&&today<saved.until?saved:null;
  useEffect(()=>{
    if(!data||!current||!active){set(null);return}
    let stale=false;
    async function compute(){
      const sets=await Promise.all(planMonths(active).map(m=>m===data.loadedMonth?data.rows:loadMonth(m)));
      if(!stale)set({data,today,value:forecast(active,sets.flat(),data.docs,data.members,today)});
    }
    compute().catch(()=>{if(!stale)set({data,today,error:true})});
    return ()=>{stale=true};
  },[data,today,current,active]);
  const latest=estimate?.data===data&&estimate?.today===today?estimate:null;
  return {today,doc,current,saved,active,value:latest?.value,error:latest?.error};
}
export function PlannerShortcut({payday,go,month,prefs}) {
  const {value,current,active}=payday;
  const label=translate("Money planner",prefs.language);
  return <button type="button" className="mp-shortcut" onClick={()=>go("Money planner")}>
    <span className="mp-badge"><CalendarRange size={19}/></span>
    <span><b>{label}</b>
      <small>{value?("Until "+dateText(active.until,prefs)+" · "+value.days+" "+(value.days===1?"day":"days")+" left"):
       current?"Plan daily spending, savings and debt payments":"Savings and debt projections · "+month}</small></span>
    {value&&<strong>{value.free<0?cash(-value.free)+" short":cash(value.perDay)+" / day"}</strong>}
    <ArrowUpRight size={18} aria-hidden="true"/>
  </button>
}
