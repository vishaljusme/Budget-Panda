import React,{useCallback,useEffect,useRef,useState} from 'react';
import TripFrame from './TripFrame';
import Trips from './Trips';
import {readDeviceGroups,writeDeviceGroup} from './device-groups';
import {today,uid} from './data';
import {itemizeBill} from './group-bills';

function dinnerGroup() {
  const date=today();
  const participants=['Alex','Sam','Mira'].map(name=>({id:uid(),name,member_id:null}));
  const [alex,sam,mira]=participants.map(p=>p.id);
  const receipt={items:[
    {id:uid(),label:'Shared starters',price:'360',people:[alex,sam,mira]},
    {id:uid(),label:'Two thalis',price:'440',people:[sam,mira]},
    {id:uid(),label:'Masala dosa',price:'160',people:[alex]}],tax:'48',tip:'72'};
  const bill=itemizeBill(receipt,[alex,sam,mira]);
  return {kind:'trip',group_type:'Meal',name:'Dinner with friends',start_date:date,end_date:'',budget:null,status:'open',participants,
    expenses:[{id:uid(),date,category:'Restaurants',note:'Dinner bill',amount:bill.total,payer:alex,shares:bill.shares,split_mode:'itemized',receipt}],settlements:[]};
}
export default function DeviceGroups(){
  const [docs,setDocs]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState('');
  const channel=useRef(null);
  const refresh=useCallback(async()=>{try{setDocs(await readDeviceGroups());setError('');}catch(e){setError(e.message);}},[]);
  useEffect(()=>{
    refresh();
    const ch=typeof BroadcastChannel==='function'?new BroadcastChannel('budget-panda.groups'):null;
    channel.current=ch;if(ch)ch.onmessage=refresh;
    window.addEventListener('focus',refresh);
    return ()=>{ch?.close();window.removeEventListener('focus',refresh);channel.current=null;};
  },[refresh]);
  useEffect(()=>{
    if(!message)return;
    const id=setTimeout(()=>setMessage(''),2500);
    return ()=>clearTimeout(id);
  },[message]);
  async function save(id,revision,body){
    try{
      const doc=await writeDeviceGroup(id,revision,body);
      setDocs(list=>[...(list||[]).filter(d=>d.id!==id),doc]);channel.current?.postMessage('changed');
    }catch(e){await refresh();throw e;}
  }
  async function example(){const id=uid();await save(id,0,dinnerGroup());return id;}
  return <TripFrame local controls={<><a className="btn" href="?area=guest">Guest sign-in</a><a className="btn" href="?view=groups">Family sign-in</a></>}>
    {error&&<p className="feedback bad" role="alert">{error} <button className="textlink" onClick={refresh}>Retry</button></p>}
    {docs?<><Trips local docs={docs} members={[]} save={save} notice={setMessage} example={example}/><p className="device-note">Groups here stay on this device. To invite guests or sync with your family, sign in and choose “Import from this browser” in Groups.</p></>:!error&&<p role="status">Opening your groups…</p>}
    {message&&<div className="toast" role="status">{message}</div>}
  </TripFrame>;
}
