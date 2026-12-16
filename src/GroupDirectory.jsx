import {Scene} from "./TripStories";
import React,{useState} from 'react';
import {Plane,House,Utensils,PartyPopper,UsersRound,Plus,FolderOpen} from 'lucide-react';
import {balances,moneyText} from './trip-model';
import {groupType} from './group-bills';
export const typeIcons = {Trip:Plane, Flatmates:House, Meal:Utensils, Event:PartyPopper, Other:UsersRound};

export default function GroupDirectory({docs,create,select,example}){
  const [filter,setFilter]=useState('Open');
  const open=docs.filter(d=>d.body.status!=='closed');
  const visible=filter==='Open'?open:docs.filter(d=>d.body.status==='closed');
  const spend=docs.reduce((s,d)=>s+d.body.expenses.reduce((a,e)=>a+e.amount,0),0);
  const outstanding=docs.reduce((s,d)=>s+balances(d.body).reduce((a,p)=>a+Math.max(0,p.amount),0),0);
  return <>
    <div className="group-metrics">
      {[[String(open.length),'Open groups'],[moneyText(spend),'Total shared spending'],[moneyText(outstanding),'Left to settle']].map(([value,label])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <section className="panel trip-panel group-directory"><header><h2>Your groups</h2><button className="btn purple" onClick={create}><Plus size={16}/>Create group</button></header>
      <div className="group-filter" aria-label="Group status">{['Open','Closed'].map(f=><button key={f} aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f}</button>)}</div>
      {!visible.length?<div className="group-empty"><FolderOpen aria-hidden="true"/><h3>{filter==='Closed'?'No closed groups':docs.length?'No open groups':'Start your first group'}</h3>
        <p>{filter==='Closed'?'Groups you close will appear here.':'Add the people sharing a bill, record who paid, and see who owes whom.'}</p>
        {!docs.length&&example&&<button className="textlink" onClick={example}>Try a dinner example</button>}</div>:
        <div className="group-cards">{visible.map(({id,body})=>{
          const type=groupType(body),Icon=typeIcons[type];
          return <button className="group-card" key={id} onClick={()=>select(id)}><Scene type={type}/><span className="group-glyph"><Icon size={20}/></span><span className="group-card-title"><small>{type} · {body.participants.length} people</small><b>{body.name}</b></span><strong>{moneyText(body.expenses.reduce((sum,e)=>sum+e.amount,0))}</strong></button>;
        })}</div>}</section>
  </>;
}
