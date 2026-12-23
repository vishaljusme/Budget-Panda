import {Verification,acknowledgeCode} from "./Verification";
import {receiptBitmap,preflightPhoto} from "./receipt-policy";
import React,{useState} from "react";
import {QRCodeSVG} from "qrcode.react";
import {Globe2,Smartphone,ShieldCheck,Paperclip,Check,Copy,Cloud,ArrowUpRight,MonitorSmartphone} from "lucide-react";
import {enabled,profile,translate,convertReport} from "./platform";
import {total} from "./data";

import ThemePicker from "./ThemePicker";
import {RegionalFields} from "./RegionalFields";
export {RegionalFields};

export function regionalParams(p,id){return {p_family:id,p_currency:"INR",p_region:p.region,p_zone:p.zone,p_kind:p.kind,p_fiscal:Number(p.fiscal)}}
export function Reporting({p,rows,month}){
 const t=s=>translate(s,p.language),yr=Number(month.slice(0,4))-(Number(month.slice(5))<Number(p.fiscal)?1:0);
 const day=new Date(),date=p.date==="iso"?"sv-SE":p.language+"-"+p.region;
 return <section className="panel bp-report"><strong>{p.unit} · FY {yr}{Number(p.fiscal)>1?"–"+(yr+1):""}</strong>
 {["income","expense","plan","balance"].map((k,i)=><div key={k}><small>{t(["Income","Spending","Budget","Balance"][i])}</small><b>{convertReport(k==="balance"?total(rows,"income")-total(rows,"expense"):total(rows,k),p)||"Set rate"}</b></div>)}
 <small>1 {p.unit} = ₹{p.unit==="INR"?"1":p.rate||"?"} · {day.toLocaleDateString(date,{timeZone:p.zone})}</small></section>
}
function Confirmation({children,confirm,cancel,busy,accept}){
 return <div className="bp-confirm" role="group" aria-label={accept}>
   <p>{children}</p><button type="button" className="btn" disabled={busy} onClick={cancel}>Cancel</button>
   <button type="button" className="btn removal-link" disabled={busy} onClick={confirm}>{accept}</button>
 </div>
}
function Devices({client}){
 const [devices,set]=useState(null),[note,say]=useState(""),[target,ask]=useState(""),[busy,wait]=useState(false);
 async function load(id){
  if(busy)return;
  wait(true);say("");
  try{
   if(id){
     if(!devices?.some(d=>d.device_id===id&&!d.current_device))return;
     const r=await client.rpc("bp_close",{p_device:id});
     if(!r.data||r.error){say("Could not end the selected session.");return}
     set(devices.filter(d=>d.device_id!==id));ask("");
   }
   const r=await client.rpc("bp_devices");
   if(r.error||!Array.isArray(r.data))throw Error();
   set(r.data);say(id?"Session ended.":"")
  }catch{say("Could not refresh sessions. Check your connection.")}
  finally{wait(false)}
 }
 return <div className="bp-section">
   <button className="btn" disabled={busy} onClick={()=>load()}>{devices?"Refresh sessions":"Manage devices"}</button>
   {devices?.map(d=><div className="bp-device" key={d.device_id}><MonitorSmartphone size={16}/><span>{d.device_name}<small>{new Date(d.started).toLocaleString()}</small></span>
   {d.current_device?<b>This device</b>:target===d.device_id?
     <Confirmation accept="Sign out device" confirm={()=>load(target)} cancel={()=>ask("")} busy={busy}>End this session?</Confirmation>:
     <button className="btn" disabled={busy} onClick={()=>ask(d.device_id)}>End session</button>}</div>)}
   <span role="status">{note}</span></div>
}
function Receipts({rows,client,config}){
 const [removing,ask]=useState(false);
 const [selected,choose]=useState(""),[file,setFile]=useState(null),[status,say]=useState(""),[busy,setBusy]=useState(false);
 const entries=rows.filter(r=>r.kind==="expense"&&!r._organizer&&!r._occurrence),d=profile.storage;
 async function send(method){
  if(!entries.some(r=>r.id===selected))return;
  say("");setBusy(true);ask(false);
  try{
   let image;
   if(method==="POST"){
    if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>d.maxMB*1048576)throw Error();
    const bmp=await receiptBitmap(file,d.maxMB*1048576);
    try{
     if(bmp.width*bmp.height>16000000)throw Error();
     const cv=document.createElement("canvas"),s=Math.min(1,2400/Math.max(bmp.width,bmp.height));
     cv.width=Math.max(1,Math.round(bmp.width*s));cv.height=Math.max(1,Math.round(bmp.height*s));
     cv.getContext("2d").drawImage(bmp,0,0,cv.width,cv.height);
     image=await new Promise(r=>cv.toBlob(r,"image/jpeg",.88));
     if(!image||image.size>d.maxMB*1048576)throw Error();
    }finally{bmp.close()}
   }
   let result;
   if(d.driver==="supabase"){
    const meta=await client.from("bp_receipts").select("object_id").eq("record_id",selected).single();
    if(meta.error)throw Error();
    const store=client.storage.from(d.bucket),key=meta.data.object_id+".jpg";
    const r=await (method==="GET"?store.download(key):method==="DELETE"?store.remove([key]):store.upload(key,image,{upsert:false,contentType:"image/jpeg"}));
    if(r.error)throw Error();result=r.data;
   }else{
    if(config.url!==location.origin)throw Error();
    const token=(await client.auth.getSession()).data.session.access_token;
    const r=await fetch("/api/v1/receipts/"+selected,{method,headers:{Authorization:"Bearer "+token,apikey:config.key},body:image,credentials:"omit",redirect:"error"});
    if(!r.ok)throw Error();if(method==="GET")result=await r.blob();
   }
   if(method==="GET"){
    await preflightPhoto(result,d.maxMB*1048576,{jpegOnly:true});
    const a=document.createElement("a");a.download="receipt.jpg";a.href=URL.createObjectURL(result);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   }
   say(method==="GET"?"Download started.":method==="DELETE"?"Receipt removed.":"Receipt saved.")
  }catch(err){
    say(err.message?.startsWith("Choose a valid")?err.message:method==="GET"?"No readable receipt found for this expense.":method==="DELETE"?"The receipt could not be removed. Check your connection.":"Use one image per expense within the size limit. Remove an old receipt before replacing it.")
   }finally{setBusy(false)}
 }
 return <section className="panel bp-section"><h2><Paperclip size={20}/> Private receipts</h2>
 <label>Saved expense<select disabled={busy} value={selected} onChange={e=>{choose(e.target.value);ask(false);setFile(null);say("")}}><option value="">Choose an expense this month</option>{entries.map(r=><option key={r.id} value={r.id}>{r.date} · {r.category} · ₹{r.amount}</option>)}</select></label>
 <label>JPEG, PNG or WebP · {d.maxMB} MB · 16 MP<input key={selected} disabled={busy||!selected} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0])}/></label>
 <div className="v-chips"><button disabled={!file||busy||!selected} onClick={()=>send("POST")}>Upload</button><button disabled={busy||!selected} onClick={()=>send("GET")}>Download</button><button disabled={busy||!selected} onClick={()=>ask(true)}>Remove</button></div>
 {removing&&<Confirmation accept="Remove receipt" confirm={()=>send("DELETE")} cancel={()=>ask(false)} busy={busy}>Permanently remove this receipt? The expense will stay in your ledger.</Confirmation>}
 <p role="status">{status}</p></section>
}
function ConnectAndroid({client,config}){
 const [note,say]=useState("");
 const link=location.origin;
 async function copy(){
  try{await navigator.clipboard.writeText(link);say("Address copied.")}
  catch{say("Select the address above to copy it.")}
 }
 return <section className="panel bp-section">
  <h2><Smartphone size={20}/>Connect Android</h2>
  <p>{client?"Enter this address in the Android app, then sign in.":"Open this address in the Android app. Browser records stay on this device."}</p>
  <div className="bp-address"><code>{link}</code><button type="button" title="Copy address" aria-label="Copy address" onClick={copy}>{note==="Address copied."?<Check size={16}/>:<Copy size={16}/>}</button></div>
  <small role="status">{note}</small>
  {client&&config?.url?.endsWith(".supabase.co")&&config.key.length<1500&&<details className="bp-disclose"><summary>Show connection QR for Mobile 3.1</summary><div className="bp-qr"><QRCodeSVG size={204} value={JSON.stringify({format:"budget-panda/mobile/1",site:link,project:{url:config.url,key:config.key}})}/></div><small>Contains public connection details only. Never share your password or verification codes.</small></details>}
 </section>
}
export default function Preferences({id,prefs,client,data,config,master,refresh,rows,go,storage}){
 const [p,set]=useState(prefs),[note,say]=useState(""),[security,status]=useState(""),[busy,wait]=useState(false);
 const shared=client&&profile.display?.regions,locked=shared&&!master;
 const [codeError,setCodeError]=useState(false);
 const [phone,setPhone]=useState(""),[code,setCode]=useState(""),[sent,start]=useState(false);
 const t=x=>translate(x,p.language);
 const dirty=Object.keys(prefs).some(k=>JSON.stringify(prefs[k])!==JSON.stringify(p[k]));
 function edit(next){say("");set(next)}
 const [confirmAll,ask]=useState(false);
 async function save(e){
  e.preventDefault();if(busy)return;wait(true);say("");
  try{
   if(shared&&master&&(!data.region||["region","zone","kind","fiscal"].some(k=>prefs[k]!==p[k]))){
    const r=await client.rpc("bp_set_region",regionalParams(p,data.family.id));
    if(r.error){say("Workspace update failed. Check the regional migration and time zone.");return}
   }
   localStorage.setItem("bp.locale.1."+id,JSON.stringify(p));say("Preferences saved.");refresh()
  }catch{say("Your device could not save preferences.")}finally{wait(false)}
 }
 async function perform(fn,msg){wait(true);try{if((await fn()).error)throw Error();status(msg);return true}catch{status("Could not complete this request. Check your connection or sign in again.")}finally{wait(false)}}
 return <div className="settingsgrid bp-platform">
 <div className="bp-stack">
 <form className="panel bp-section bp-preference" lang={p.language} onSubmit={save}>
  <header><h2><Globe2 size={20}/>{t("Your preferences")}</h2>
  <p>{shared&&master?"Region, time zone, workspace type and financial year apply to all members.":t("Report settings for this device.")}</p></header>
  <fieldset disabled={busy}><RegionalFields p={p} set={edit} locked={locked}/></fieldset>
  <footer className="bp-actions">
    <span role="status" className={note==="Preferences saved."?"bp-success":"bp-problem"}>{note}</span>
    {dirty&&<button type="button" className="textlink" disabled={busy} onClick={()=>edit(prefs)}>{t("Discard changes")}</button>}
    <button className="btn purple" disabled={busy}><Check size={16}/>{busy?"Saving…":t("Save preferences")}</button>
  </footer>
 </form>
 {storage}
 {client&&profile.storage&&profile.storage.driver!=="off"&&enabled("attachments")&&<Receipts {...{client,config,rows}}/>}
 </div>
 <div className="bp-stack">
 <ThemePicker inline/>
 {client&&<section className="panel bp-section"><h2><ShieldCheck size={20}/>Account security</h2>
 <button className="btn" onClick={()=>go("mfa")}>Authenticator app</button>
 {profile.mode==="postgres"&&<Devices client={client}/>}
 {profile.auth?.phone&&<><label>Phone with country code<input type="tel" autoComplete="tel" placeholder="+ country code and number" value={phone} disabled={sent||busy} onChange={e=>setPhone(e.target.value)}/></label>
 {sent&&<Verification label="Verification code" value={code} state={busy?"checking":codeError?"error":"idle"} onChange={v=>{setCodeError(false);setCode(v)}}/>}
 <button className="btn" aria-busy={busy&&sent} disabled={busy||(sent?!/^\d{4,10}$/.test(code):!/^\+[1-9]\d{6,14}$/.test(phone))} onClick={async()=>{if(sent){if(await perform(()=>client.auth.verifyOtp({phone,token:code,type:"phone_change"}),"Phone verified.")){acknowledgeCode();setCodeError(false);start(false);setCode("")}else setCodeError(true)}else if(await perform(()=>client.auth.updateUser({phone}),"Check your messages."))start(true)}}>{sent?"Verify number":"Link phone"}</button>
 {sent&&<button className="btn" disabled={busy} onClick={()=>{start(false);setCode("");status("")}}>Change number</button>}</>}
 {!confirmAll?<button className="btn" disabled={busy} onClick={()=>ask(true)}>Sign out other devices</button>:
 <Confirmation cancel={()=>ask(false)} busy={busy} accept="Sign out others" confirm={async()=>{if(await perform(()=>client.auth.signOut({scope:"others"}),"Other refresh sessions ended. Existing access tokens may last until expiry."))ask(false)}}>End every other session for this account?</Confirmation>}<span role="status">{security}</span></section>}
 <ConnectAndroid {...{client,config}}/>
 {storage&&<section className="panel bp-section">
   <h2><Cloud size={20}/>Use a synced workspace</h2>
   <p>Share a household across devices. You can transfer selected entries by CSV.</p>
   <a className="btn" href="?workspace=online">Open online workspace <ArrowUpRight size={16}/></a>
 </section>}
 </div></div>
}
