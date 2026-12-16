import React,{useState,useEffect} from "react";
import {QRCodeSVG} from "qrcode.react";
import {profile} from "./platform.js";
export function Alternate({client,email,onInvitation}){
 const [phone,setPhone]=useState(""),[to,sent]=useState(null),[token,code]=useState(""),[busy,wait]=useState(false),[note,say]=useState("");
 async function run(fn,ok){
  wait(true);say("");
  try{const r=await fn();if(r.error)throw Error();ok?.(r.data)}catch{say("Check your details or try again later. The provider must enable this method.")}finally{wait(false)}
 }
 function send(addr){
  if(busy)return;
  run(()=>client.auth.signInWithOtp({...addr,options:{shouldCreateUser:false,...(addr.email?{emailRedirectTo:location.origin+"/?workspace=cloud"}:{})}}),()=>{sent(addr);say("Enter the code or open the link on this device.")})
 }
 return <details className="bp-section"><summary>Other sign-in options</summary>
 {to?<><label>One-time code<input inputMode="numeric" autoComplete="one-time-code" value={token} onChange={e=>code(e.target.value)}/></label>
 <button className="btn" disabled={busy||!token} onClick={()=>run(()=>client.auth.verifyOtp(to.invite?{email:to.email,token,type:"invite"}:{...to,token,type:to.phone?"sms":"email"}),data=>{if(to.invite&&data?.user)onInvitation?.(data.user.id)})}>Verify code</button>
 <button className="btn" disabled={busy} onClick={()=>{sent(null);code("");say("")}}>Cancel code</button></>:<>
 <button className="btn" disabled={busy||!email} onClick={()=>send({email:email.trim()})}>Send a code or link to the email above</button>
 {profile.mode==="postgres"&&<button className="btn" disabled={busy||!email} onClick={()=>sent({email:email.trim(),invite:true})}>Use invitation code</button>}
 {profile.auth?.phone&&<><label>Verified phone<input type="tel" placeholder="+ country code and number" value={phone} onChange={e=>setPhone(e.target.value)}/></label><button className="btn" disabled={busy||!/^\+[1-9][0-9]{6,14}$/.test(phone)} onClick={()=>send({phone})}>Send SMS</button></>}
 {profile.auth?.external?.map(provider=><button className="btn" key={provider} onClick={()=>run(()=>client.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+"/?workspace=cloud"}}))}>Continue with {provider.replace("custom:","")}</button>)}</>}
 <p role="status">{note}</p></details>
}
export function SecondFactor({client,end,done,manage=false}){
 const [factor,choose]=useState(null),[token,code]=useState(""),[note,say]=useState(""),[busy,wait]=useState(false),[factors,list]=useState();
 async function run(fn){say("");wait(true);try{await fn()}catch{say("Verification failed. Check the authenticator code and device time or try again.")}finally{wait(false)}}
 const result=async promise=>{const r=await promise;if(r.error)throw Error();return r.data};
 useEffect(()=>{run(async()=>{const data=await result(client.auth.mfa.listFactors());list(data.totp||[]);choose(data.totp?.[0]||null)})},[client]);
 async function enroll(){
  const next=await result(client.auth.mfa.enroll({factorType:"totp",friendlyName:"Budget-Panda "+Date.now()}));choose(next);
 }
 async function verify(){
  await result(client.auth.mfa.challengeAndVerify({factorId:factor.id,code:token.trim()}));
  done()
 }
 return <main className="access-page"><section className="panel bp-section" style={{width:"min(100%,440px)"}}>
 <h2>Authenticator app</h2>
 {!factors?<p>Checking verification methods…</p>:!factor?<><p>Add a time-based code to protect your account. Keep access to this device.</p>
 <button className="btn purple" disabled={busy} onClick={()=>run(enroll)}>Set up authenticator</button></>:<>
 {factor.totp?.uri&&<><p>Scan this code in your authenticator. Keep the QR private.</p><div className="bp-qr"><QRCodeSVG value={factor.totp.uri} size={200}/></div></>}
 {factors.length>1&&<label>Device<select disabled={busy} value={factor.id} onChange={e=>{code("");choose(factors.find(f=>f.id===e.target.value))}}>{factors.map(f=><option key={f.id} value={f.id}>{f.friendly_name||"Authenticator"}</option>)}</select></label>}
 <label>Six-digit code<input autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={token} onChange={e=>code(e.target.value.replace(/[^0-9]/g,""))}/></label>
 <button className="btn purple" disabled={busy||!/^\d{6}$/.test(token)} onClick={()=>run(verify)}>Verify</button>
 {manage&&factor.status==="verified"&&profile.auth?.mfa!=="required"&&<button className="btn removal-link" disabled={busy||!/^\d{6}$/.test(token)} onClick={()=>confirm("Remove this authenticator? This reduces account security.")&&run(async()=>{await verifyBeforeRemove()})}>Remove after verification</button>}</>}
 <p role="alert">{note}</p>
 <button className="btn" disabled={busy} onClick={()=>run(async()=>{if(factor?.totp)await result(client.auth.mfa.unenroll({factorId:factor.id}));end()})}>{manage?"Cancel":"Sign out"}</button>
 </section></main>;
 async function verifyBeforeRemove(){await result(client.auth.mfa.challengeAndVerify({factorId:factor.id,code:token.trim()}));await result(client.auth.mfa.unenroll({factorId:factor.id}));done()}
}
export function needsFactor(s){
 if(!s?.access_token)return false;
 const requireFactor=profile.auth?.mfa==="required"||s.user?.factors?.some(f=>f.status==="verified"&&f.factor_type==="totp");
 // This drives the UI only. The gateway and database must enforce assurance independently.
 try{const jwt=JSON.parse(atob(s.access_token.split(".")[1].replaceAll("-","+").replaceAll("_","/")));
 return jwt.aal!=="aal2"&&!!requireFactor}catch{return !!requireFactor}
}
