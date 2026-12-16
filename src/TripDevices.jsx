import React,{useCallback,useEffect,useRef,useState} from 'react';
import {familyRequest} from './family-request';

export default function TripDevices({trip,accountId}){
  const [rows,setRows]=useState(null),[error,setError]=useState(''),[saving,setSaving]=useState(false);
  const version=useRef(0);
  const refresh=useCallback(async()=>{
    const current=++version.current;
    try{
      const devices=await familyRequest({action:'guestDevices',tripCode:trip.trip_code},accountId);
      if(current===version.current){setRows(devices);setError('');}
    }catch(e){if(current===version.current)setError(e.message);}
  },[accountId,trip.trip_code]);
  useEffect(()=>{
    refresh();
    const timer=setInterval(()=>{if(!document.hidden)refresh();},10000);
    return ()=>{clearInterval(timer);version.current++;};
  },[refresh]);
  async function decide(action,id){
    setSaving(true);
    try{await familyRequest({action,deviceId:id,tripCode:trip.trip_code},accountId);await refresh();}
    catch(e){setError(e.message);}
    finally{setSaving(false);}
  }
  return <section className="panel trip-panel"><header><h2>Guest access requests</h2><button className="btn" onClick={refresh}>Refresh</button></header>
    {rows===null?(!error && <p>Checking requests…</p>):rows.length===0?<p>No pending requests or approved devices.</p>:<>
      <p>Confirm the device name and request time with the traveller before approving.</p>
      {rows.map(row=><div key={row.id} className="guest-assignment">
        <strong>{trip.participants.find(p=>p.id===row.participant)?.name||'Participant'} · {row.label}</strong>
        <small>{new Date(row.requested).toLocaleString()} · {row.state==='pending'?'Waiting for approval':'Approved'}</small>
        <div className="trip-actions">{row.state==='pending'&&<button className="btn purple" disabled={saving} onClick={()=>decide('guestApprove',row.id)}>Approve</button>}
        <button className="btn" disabled={saving} onClick={()=>decide('guestRevoke',row.id)}>{row.state==='pending'?'Decline':'Revoke access'}</button></div>
      </div>)}</>}
    {error&&<p className="feedback bad" role="alert">{error}</p>}</section>;
}
