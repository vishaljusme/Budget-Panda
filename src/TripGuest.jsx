import {brand} from "./platform";
import {SecondFactor,needsFactor} from "./Identity";
import {serviceMessage,serviceCall,hostedMessage} from "./service-message.js";
import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,MapPin,Plus,RefreshCw} from 'lucide-react';
import TripFrame from './TripFrame';
import {ExpenseForm} from './Trips';
import {Modal} from './Tools';
import {moneyText} from './trip-model';
import {displayTripCode,normalizeTripCode} from './trip-code';
import {watchGuestSession,lostGuestAccess} from './guest-session';

async function guestRequest(client,action,code,trip,expense,guestSession,credentials){
  if(client){
    const {data,error,status}=await serviceCall(()=>client.rpc('hearth_guest_by_code',{p_action:action,p_code:code,p_revision:trip?.revision??null,p_expense:expense??null}));
    if(error)throw Object.assign(Error(serviceMessage({...error,status})),{accessLost:lostGuestAccess(action,status,error)});
    if(brand.regions&&data&&action==="guestTrip"){
      const region=await serviceCall(()=>client.rpc("bp_guest_region",{p_code:code}));
      if(region.data)data.locale=region.data;
    }
    return data;
  }
  const res=await serviceCall(()=>fetch('/api/family',{method:'POST',referrerPolicy:'no-referrer',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,tripCode:code,revision:trip?.revision,expense,guestSession,...credentials})}));
  const data=await res.json().catch(()=>null);
  if(!res.ok)throw Object.assign(Error(hostedMessage(data,res.status)),{accessLost:lostGuestAccess(action,res.status,{message:data?.error})});
  if(!data)throw Error('Could not read the trip response. Try again.');
  return data;
}

export default function TripGuest(props){
  const {client,callback,site}=props;
  const [gate,setGate]=useState(false);
  const [identity,setIdentity]=useState(undefined);
  const [authError,setAuthError]=useState('');
  const [accountEmail,setAccountEmail]=useState('');
  useEffect(()=>{
    if(!client)return;
    return watchGuestSession(client.auth,callback,(id,email,session)=>{setGate(needsFactor(session));setAccountEmail(email);setIdentity(id);},message=>{
      setAccountEmail('');setIdentity(null);setAuthError(message);
    });
  },[client,callback]);
  useEffect(()=>{
    const restored=e=>{if(e.persisted)location.reload()};
    window.addEventListener('pageshow',restored);
    return ()=>window.removeEventListener('pageshow',restored);
  },[]);
  if(client && identity===undefined)return <TripFrame guest><p role="status">Checking your guest session…</p></TripFrame>;
  if(client&&identity&&gate)return <SecondFactor client={client} done={()=>location.reload()} end={()=>client.auth.signOut({scope:"local"})}/>;
  return <GuestDesk key={identity||'guest-sign-in'} {...props} identity={identity} accountEmail={accountEmail} authError={authError}/>;
}

function GuestDesk({site,client,projectHost,identity,accountEmail,authError}){
  const storageKey='budget-panda.pending-trip.'+(projectHost||'site');
  const [initialCode]=useState(()=>{
    const fromLink=normalizeTripCode(new URL(location.href).searchParams.get('trip'));
    if(fromLink)return fromLink;
    if(!identity)return '';
    try {
      const pending=JSON.parse(localStorage.getItem(storageKey)||'null');
      return pending?.expires>Date.now()?normalizeTripCode(pending.code):'';
    }catch{return '';}
  });
  const [code,setCode]=useState(displayTripCode(initialCode)),[email,setEmail]=useState('');
  const [trip,setTrip]=useState(null),[editor,setEditor]=useState(null);
  const [busy,setBusy]=useState(false),[err,setErr]=useState(authError||''),[message,setMessage]=useState('');
  const busyRef=useRef(false);
  const accessVersion=useRef(0);
  const [deviceLabel,setDeviceLabel]=useState(()=>/Android/i.test(navigator.userAgent)?'Android device':/iPhone|iPad/i.test(navigator.userAgent)?'iPhone or iPad':'My browser');
  const [waiting,setWaiting]=useState(null);
  const [device,setDevice]=useState(()=>{
    if(!site||!initialCode)return null;
    try{const token=sessionStorage.getItem('budget-panda.trip-tab.'+initialCode);return token?{code:initialCode,token}:null;}catch{return null;}
  });
  function forgetDevice(){
    if(device)try{sessionStorage.removeItem('budget-panda.trip-tab.'+device.code);}catch{}
    setDevice(null);setWaiting(null);setTrip(null);setEditor(null);
  }
  const hasTrip=Boolean(trip);
  useEffect(()=>{
    if(!device)return;
    let current=true,timer;
    async function poll(){
      try{
        const status=await guestRequest(null,'guestStatus',device.code,null,null,device.token);
        if(current && status.state==='pending'){
          if(hasTrip){
            accessVersion.current++;
            setTrip(null);setEditor(null);setMessage('');setErr('');
          }
          setWaiting(status);
        }
        if(current && status.state==='approved' && !hasTrip){
          const result=await guestRequest(null,'guestTrip',device.code,null,null,device.token);
          if(current){setTrip(result);setErr('');setMessage('');}
        }
      }catch(e){
        if(!current)return;
        setErr(e.message);
        if(e.accessLost){revokeAccess(e);return;}
      }
      if(current)timer=setTimeout(poll,hasTrip?30000:5000);
    }
    poll();
    return ()=>{current=false;clearTimeout(timer);};
  },[device,hasTrip]);
  const back=site?'?workspace=online':'?workspace=cloud';
  async function run(fn){
    if(busyRef.current)return;
    busyRef.current=true;setBusy(true);setErr('');setMessage('');
    try{await fn()}catch(e){if(e.accessLost)revokeAccess(e);else setErr(e.message||'The trip could not be opened.')}finally{busyRef.current=false;setBusy(false)}
  }
  function rememberInUrl(value){
    const url=new URL(location.href);
    if(value)url.searchParams.set('trip',displayTripCode(value));
    else url.searchParams.delete('trip');
    history.replaceState(history.state,'',url.pathname+url.search+url.hash);
  }
  function clearPending(){try{localStorage.removeItem(storageKey)}catch{}}
  function switchTrip(){
    accessVersion.current++;
    clearPending();rememberInUrl('');setCode('');forgetDevice();setMessage('');setErr('');
  }
  function revokeAccess(error){
    switchTrip();setErr(error.message||'Your access to this group has ended.');
  }
  async function open(id){
    const version=accessVersion.current;
    const value=normalizeTripCode(id);
    if(!value)throw Error('Enter the 12 letters and numbers from your Group ID.');
    const result=await guestRequest(client,'guestTrip',value,null,null,device?.token);
    if(version!==accessVersion.current)return;
    rememberInUrl(value);clearPending();setTrip(result);setCode(displayTripCode(value));
  }
  useEffect(()=>{
    if(!initialCode||!identity)return;
    let active=true;
    setBusy(true);busyRef.current=true;
    guestRequest(client,'guestTrip',initialCode).then(result=>{
      if(active){setTrip(result);rememberInUrl(initialCode);clearPending();}
    }).catch(e=>{if(active){if(e.accessLost)revokeAccess(e);else setErr(e.message)}}).finally(()=>{
      if(active){setBusy(false);busyRef.current=false;}
    });
    return ()=>{active=false};
  },[client,identity,initialCode]);
  useEffect(()=>{
    if(!client||!identity||!hasTrip)return;
    let active=true,checking=false;
    const version=accessVersion.current;
    async function check(){
      if(document.visibilityState==='hidden'||checking)return;
      checking=true;
      try{await guestRequest(client,'guestTrip',normalizeTripCode(code));}
      catch(error){if(active&&version===accessVersion.current&&error.accessLost)revokeAccess(error);}
      finally{checking=false;}
    }
    const timer=setInterval(check,60000);
    window.addEventListener('focus',check);
    document.addEventListener('visibilitychange',check);
    return ()=>{
      active=false;clearInterval(timer);
      window.removeEventListener('focus',check);
      document.removeEventListener('visibilitychange',check);
    };
  },[client,identity,hasTrip,code]);
  async function submit(e){
    e.preventDefault();await run(async()=>{
      const value=normalizeTripCode(code);
      if(!value)throw Error('Check the Group ID. It contains 12 characters using 0–9 and A–F.');
      if(site){
        const auth=await guestRequest(null,'guestRequest',value,null,null,null,{email,deviceLabel});
        try{sessionStorage.setItem('budget-panda.trip-tab.'+value,auth.token);}catch{}
        rememberInUrl(value);setDevice({code:value,token:auth.token});return;
      }
      if(identity){await open(value);return;}
      const redirect=new URL(location.pathname,location.origin);redirect.search='?area=guest&workspace=cloud';
      try{localStorage.setItem(storageKey,JSON.stringify({code:value,expires:Date.now()+3600000}))}catch{}
      const {error}=await serviceCall(()=>client.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:redirect.href}})).catch(e=>{clearPending();throw e});
      if(error){clearPending();throw Error(serviceMessage(error));}
      rememberInUrl(value);setMessage('Open the sign-in email in this browser to continue to your trip.');
    });
  }
  async function leave(){await run(async()=>{
    if(site&&device?.token){
      await guestRequest(null,'guestLogout',null,null,null,device?.token);
      forgetDevice();
    }
    clearPending();rememberInUrl('');
    if(client){const {error}=await serviceCall(()=>client.auth.signOut({scope:'local'}));if(error)throw Error(serviceMessage(error));}
    switchTrip();setEmail('');
  });}
  async function refreshTrip(){await run(async()=>{
    await open(code);
  });}
  async function save(body){
    if(busyRef.current)throw Error('A change is being saved.');
    const version=accessVersion.current;
    busyRef.current=true;setBusy(true);setErr('');
    try{
      const expense=editor.expense?body.expenses.find(e=>e.id===editor.expense.id):body.expenses.at(-1);
      const saved=await guestRequest(client,'guestExpense',normalizeTripCode(code),trip,expense,device?.token);
      if(version===accessVersion.current){setTrip(saved);setEditor(null);setMessage('Expense saved.');}
    }catch(error){
      if(version===accessVersion.current&&error.accessLost)revokeAccess(error);
      throw error;
    }finally{busyRef.current=false;setBusy(false);}
  }
  const feedback=<>{err&&<p role="alert" className="feedback bad">{err}</p>}{message&&<p role="status" className="feedback okay">{message}</p>}</>;
  return <TripFrame guest controls={(!site&&identity)||device||trip?<button className="btn" disabled={busy} onClick={leave}>{site&&!trip?'Cancel request':'Sign out'}</button>:<a className="btn" href={back}>Family sign-in</a>}>
    {!trip?<section className="panel trip-panel travel-welcome"><h2>Group guest sign-in</h2>
      {accountEmail&&<p className="trip-current-account">Signed in as <strong>{accountEmail}</strong></p>}
      {site&&device?<div role="status"><h3>Waiting for the organizer</h3>{waiting&&<p><strong>{waiting.label}</strong> · {new Date(waiting.requested).toLocaleString()}</p>}<p>If your details match an assignment, your organizer can approve this browser. Keep this tab open to enter the trip after approval. Requests expire after 15 minutes.</p></div>:site||client?<form onSubmit={submit}>
        <p>{site?'Enter your Group ID and assigned email to request access for this browser.':identity?'Enter the Group ID your organizer shared.':'Enter the Group ID and the email your organizer assigned to you.'}</p>
        <label>Group ID<input required maxLength={48} autoCapitalize="characters" spellCheck={false} autoComplete="off" placeholder="BP-XXXX-XXXX-XXXX" value={code} onChange={e=>setCode(e.target.value)}/></label>
        {!identity&&<><label>Guest email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>{site&&<label>Device name<input required maxLength={60} placeholder="e.g. My Android phone" value={deviceLabel} onChange={e=>setDeviceLabel(e.target.value)}/></label>}</>}
        <button className="btn purple" disabled={busy}>{busy?'Please wait…':site?'Request access':identity?'Open group':'Send sign-in link'}</button>
      </form>:<p>Open the guest sign-in link shared by the organizer to connect to this trip.</p>}{feedback}
      {err&&<div className="trip-recovery"><p>Check the ID with the organizer. In <strong>Groups → Manage guest access</strong>, they can assign your sign-in email to your participant and save the trip.</p>
        <p><a className="textlink" href={location.pathname+'?view=trips'+(site?'':'&workspace=cloud')}>Open the family group organizer</a></p>
      </div>}</section>:
    <div className="travel-detail">{feedback}
      <div className="trip-actions"><button className="btn" disabled={busy} onClick={site?leave:switchTrip}><ArrowLeft size={16}/>Switch group</button><button className="btn" disabled={busy} onClick={refreshTrip}><RefreshCw size={15}/>Refresh group</button></div>
      <section className="panel trip-panel travel-detail"><header><div><MapPin/><h2>{trip.name}</h2></div><span>{trip.status==='closed'?'Closed':'Open'}</span></header>
      <p>{displayTripCode(trip.trip_code)} · {trip.guest_name}{trip.locale&&" · "+trip.locale.region+" · "+trip.locale.timezone} · {trip.start_date}{trip.end_date&&' – '+trip.end_date}</p>
      <div className="travel-metrics"><div className="trip-total"><small>Group spending</small><strong>{moneyText(trip.total)}</strong></div><div className="trip-total"><small>Your share</small><strong>{moneyText(trip.share)}</strong></div><div className="trip-total"><small>{trip.balance>0?'You receive':trip.balance<0?'You owe':'Your balance'}</small><strong>{trip.balance===0?'Settled':moneyText(Math.abs(trip.balance))}</strong></div></div></section>
      <section className="panel trip-panel"><header><h2>Your expense entries</h2>{trip.status==='open'&&<button className="btn purple" disabled={busy} onClick={()=>setEditor({expense:null})}><Plus size={15}/>Add expense</button>}</header>
      {trip.expenses.length===0?<p>You haven’t entered an expense for this trip.</p>:[...trip.expenses].reverse().map(e=><div className="trip-line" key={e.id}><span><b>{e.category}</b><small>{e.date}{e.note?' · '+e.note:''}</small></span><b>{moneyText(e.amount)}</b>{trip.status==='open'&&<button className="btn" onClick={()=>setEditor({expense:e})}>Edit</button>}</div>)}</section>
    {editor&&trip&&<Modal title={editor.expense?'Edit your expense':'Add your expense'} onClose={()=>{if(!busyRef.current)setEditor(null)}}><ExpenseForm trip={trip} expense={editor.expense} guestId={trip.person} busy={busy} submit={save}/></Modal>}</div>}
  </TripFrame>;
}
