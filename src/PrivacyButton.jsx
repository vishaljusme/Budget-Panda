import React,{useEffect,useLayoutEffect,useState,useRef} from "react";
import {EyeOff,Eye,Fingerprint} from "lucide-react";
import {asset} from "./data";

// A shoulder-surfing shield on the current tab. It never substitutes for account
// authentication or storage encryption. Only the optional local verification
// prompt references an authenticator. No keys are used for server sign-in.
export function PrivacyButton({scope}){
 const [hidden,setHidden]=useState(false),[support,setSupport]=useState(false);
 const [pending,setPending]=useState(false),[warning,setWarning]=useState("");
 const dialog=useRef(null),credential=useRef(null);
 useEffect(()=>{
  let alive=true;
  if(location.protocol==="https:"&&window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable)
    window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(ok=>{if(alive)setSupport(ok)}).catch(()=>{});
  return ()=>{alive=false}
 },[]);
 useLayoutEffect(()=>{
  if(!hidden){dialog.current?.close();return}
  const root=document.documentElement;
  root.setAttribute("data-private-screen","");
  dialog.current?.showModal();
  return ()=>root.removeAttribute("data-private-screen");
 },[hidden]);
 async function verify(enroll){
  if(pending)return;
  setWarning("");setPending(true);
  try {
   const challenge=crypto.getRandomValues(new Uint8Array(32));
   if(enroll){
    const result=await navigator.credentials.create({publicKey:{
     challenge,rp:{name:"Budget-Panda screen shield"},
     user:{id:crypto.getRandomValues(new Uint8Array(24)),name:"Budget-Panda shield",displayName:"Private screen"},
     pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],
     authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"discouraged"},timeout:45000,attestation:"none"}});
    if(!result?.rawId)throw Error();
    credential.current={id:result.id,rawId:result.rawId,scope};return;
   }
   const c=credential.current;
   if(c){
    const answer=await navigator.credentials.get({publicKey:{challenge,userVerification:"required",allowCredentials:[{id:c.rawId,type:"public-key"}],timeout:45000}});
    const flags=new Uint8Array(answer.response.authenticatorData)[32];
    const client=JSON.parse(new TextDecoder().decode(answer.response.clientDataJSON));
    const expected=btoa(String.fromCharCode(...challenge)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
    if(answer.id!==c.id||c.scope!==scope||(flags&5)!==5||client.origin!==location.origin||client.type!=="webauthn.get"||client.challenge!==expected)throw Error();
   }
   setHidden(false);
  }catch{setWarning("Device verification didn’t finish. Try again.")}finally{setPending(false)}
 }
 return <><button type="button" className="iconbtn v-shield" title="Privacy screen" aria-label="Hide financial details" onClick={()=>setHidden(true)}><EyeOff size={18}/></button>
 <dialog className="v-privacy" ref={dialog} aria-label="Privacy screen" onCancel={e=>{e.preventDefault();if(!pending&&!credential.current)setHidden(false)}}>
  <img width="60" height="60" alt="" src={asset("panda-mark.webp")}/><h2>Financial details hidden</h2>
  <p>This screen shield lasts until you reload or leave this page. Sign out for account protection.</p>
  <button className="btn purple" disabled={pending} onClick={()=>verify(false)}><Eye size={17}/>{credential.current?"Verify on this device":"Show details"}</button>
  {support&&!credential.current&&<button className="btn" disabled={pending} onClick={()=>verify(true)}><Fingerprint size={16}/>Require device unlock for this tab</button>}
  {warning&&<p role="alert">{warning}</p>}
 </dialog></>
}
