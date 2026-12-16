import React, {useMemo, useState, useEffect, useRef} from "react";
import {CalendarDays, ChevronDown, Check, LockKeyhole, RefreshCw} from "lucide-react";
import {currencies,profile,languages,zones,translate,exchange} from "./platform";

const regions = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW").split(" ");
const names = {en:"English",ta:"தமிழ்",hi:"हिन्दी",es:"Español",fr:"Français"};
const numbers = ["auto","en-IN","en-US","fr-FR"];
const months = Array.from({length:12},(_,i)=>i+1);
const places = Object.fromEntries(zones.map(z=>[z,z.replaceAll("_"," ").replaceAll("/"," / ")]));
function defaultNames(lang,type,items){
 const lookup=Intl.DisplayNames && new Intl.DisplayNames([lang],{type});
 return Object.fromEntries(items.map(x=>[x,lookup?.of(x)||x]));
}
function choices(lang){
 const region=defaultNames(lang,"region",regions);
 const units=defaultNames(lang,"currency",currencies);
 const compare=new Intl.Collator(lang).compare;
 const month=new Intl.DateTimeFormat(lang,{month:"long"});
 return {region,countries:[...regions].sort((a,b)=>compare(region[a],region[b])),
  units:Object.fromEntries(currencies.map(c=>[c,c===units[c]?c:c+" · "+units[c]])),
  fiscal:Object.fromEntries(months.map(x=>[x,month.format(new Date(2026,x-1,1))]))};
}

export function RegionalFields({p,set,locked=false}){
 const t=s=>translate(s,p.language);
 const {region,countries,units,fiscal}=useMemo(()=>choices(p.language),[p.language]);
 const [note,info]=useState(""),[pending,wait]=useState(false);
 const request=useRef(0);
 useEffect(()=>()=>{request.current++},[]);
 function change(k,v){
   const update={...p,[k]:k==="fiscal"?Number(v):v};
   if(k==="unit"||k==="rate"){
     request.current++;info("");wait(false);
     if(k==="unit"){update.rate="";update.extra=p.extra.filter(c=>c!==v)}
   }
   set(update);
 }
 async function lookup(){
   const ticket=++request.current;
   wait(true);info("");
   try{
     const r=await exchange(p.unit);
     if(ticket===request.current){
       set(prev=>prev.unit===p.unit?{...prev,rate:r.rate}:prev);
       info("Reference rate · "+r.date);
     }
   }catch{if(ticket===request.current)info("Rate unavailable. Enter the rate from your statement.")}
   finally{if(ticket===request.current)wait(false)}
 }
 const select=(label,k,list,disable=false,options={})=><label>
    <span>{t(label)}{disable&&<LockKeyhole size={13} aria-hidden="true"/>}</span>
    <select disabled={disable} value={p[k]} onChange={e=>change(k,e.target.value)}>
     {list.map(v=><option key={v} value={v}>{options[v]||v}</option>)}
    </select>
 </label>;
 const locale=p.language+"-"+p.region;
 const num=code=>new Intl.NumberFormat(code==="auto"?locale:code,{minimumFractionDigits:2}).format(123456.78);
 const day=new Date();
 const date=code=>day.toLocaleDateString(code==="iso"?"sv-SE":locale,{timeZone:p.zone});
 const extras=currencies.filter(x=>x!==p.unit&&x!=="INR");
 const selected=extras.filter(x=>p.extra.includes(x));
 return <div className="bp-fields">
  {locked&&<p className="bp-guidance"><LockKeyhole size={15}/>Your workspace sets the locked fields.</p>}
  <div className="bp-region">
   {select("Language","language",languages,false,names)}
   {select("Region","region",region[p.region]?countries:[p.region,...countries],locked,region)}
   {select("Time zone","zone",zones.includes(p.zone)?zones:[p.zone,...zones],locked,places)}
   {select("Financial year starts","fiscal",months,locked,fiscal)}
   {select("Workspace","kind",["family","personal","group"],locked,{family:t("Family"),personal:t("Personal"),group:t("Group")})}
   {select("Reporting currency","unit",currencies,false,units)}
   {select("Date format","date",["local","iso"],false,{local:t("Regional")+" · "+date("local"),iso:"ISO · "+date("iso")})}
   {select("Number format","numbers",numbers,false,Object.fromEntries(numbers.map((n,i)=>[n,[t("Regional"),"IN","US","FR"][i]+" · "+num(n)])))}
  </div>
  {p.unit!=="INR"&&<div className="bp-rate">
   <label>INR per {p.unit}<input type="number" min="0.00000001" step="any" inputMode="decimal" value={p.rate} required onChange={e=>change("rate",e.target.value)}/></label>
   {profile.rates==="frankfurter"&&<button type="button" className="btn" disabled={pending} onClick={lookup}><RefreshCw size={15}/>{pending?"Checking…":"Look up rate"}</button>}
   <small role="status">{note}</small>
  </div>}
  {extras.length>0&&<details className="bp-disclose">
   <summary><ChevronDown size={16} aria-hidden="true"/>{t("Additional currencies")}<span>{selected.length||""}</span></summary>
   <div className="bp-currencies">{extras.map(x=><button type="button" key={x} title={units[x]} aria-pressed={selected.includes(x)} onClick={()=>change("extra",selected.includes(x)?selected.filter(u=>u!==x):[...selected,x])}>{selected.includes(x)&&<Check size={13}/>}{x}</button>)}</div>
  </details>}
  <div className="bp-sample">
    <CalendarDays size={19} aria-hidden="true"/><span>{t("Report preview")}<small>{date(p.date)}</small></span>
    <strong>{new Intl.NumberFormat(p.numbers==="auto"?locale:p.numbers,{style:"currency",currency:p.unit}).format(123456.78)}</strong>
  </div>
  <small className="bp-guidance">{t("Entries stay in INR. Your reporting currency changes the overview only.")}</small>
 </div>
}
