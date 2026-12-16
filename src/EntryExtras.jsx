import {receiptBitmap} from "./receipt-policy";
import {currencies,enabled} from "./platform";
import React,{useEffect,useRef,useState} from "react";
import {ReceiptText,ScanLine,Utensils,ShoppingBasket,Fuel,House,TrainFront,HeartPulse,Check,Mic,ArrowRightLeft} from "lucide-react";
import {money} from "./data";
import {itemDocs,foreignValue,paymentInfo,moneyPattern} from "./finance-core";
import readerURL from "virtual:budget-receipt-reader";

export function PaymentField({docs,method,setMethod,rows,owner,shared}){
 const accounts=shared?[]:itemDocs(docs||[],["Bank","Wallet","Credit card"]).map(d=>d.body.name);
 const methods=["Cash","UPI","Debit card","Credit card","Bank transfer","Wallet",...accounts];
 const recent=rows.filter(r=>r.member_id===owner&&r.kind==="expense").map(r=>paymentInfo(r.notes).method).filter(m=>methods.includes(m));
 const options=[...new Set([...recent,...methods,method].filter(Boolean))];
 return <label>Payment method<select value={method} onChange={e=>setMethod(e.target.value)}>
 <option value="">Unspecified</option>{options.map(m=><option value={m} key={m}>{m}</option>)}</select></label>;
}
export function Picks({rows,me,choose,selected}){
 const defaults=[["Groceries",ShoppingBasket,"Family Expense"],["Dining",Utensils,"Personal Expense"],["Fuel",Fuel,"Transport Expense"],["Rent",House,"Family Expense"],["Travel",TrainFront,"Transport Expense"],["Health",HeartPulse,"Family Expense"]];
 const counts=new Map();
 rows.filter(r=>r.kind==="expense"&&r.member_id===me.id).forEach(r=>counts.set(r.category,{n:1+(counts.get(r.category)?.n||0),type:r.type}));
 const options=[...counts].sort((a,b)=>b[1].n-a[1].n).slice(0,3).map(([key,v])=>[key,defaults.find(a=>a[0]===key)?.[1]||ReceiptText,v.type]);
 for(const d of defaults)if(!options.some(t=>t[0]===d[0]))options.push(d);
 return <div className="v-picks" role="group" aria-label="Frequent categories">{options.slice(0,6).map(([title,Icon,type],i)=>
  <button type="button" aria-label={"Use category "+title} aria-pressed={title===selected} key={title} onClick={()=>choose(title,type)}><Icon size={18} style={{color:"color-mix(in srgb,var(--chart-"+(i+1)+") 66%,var(--ink))"}}/><span>{title}</span></button>)}</div>
}
function Recorder({apply}){
 const speech=(document.permissionsPolicy||document.featurePolicy)?.allowsFeature?.('microphone')===false?null:window.SpeechRecognition||window.webkitSpeechRecognition;
 const listen=useRef(null);
 const [status,setStatus]=useState(""),[words,setWords]=useState("");
 useEffect(()=>()=>{if(listen.current){listen.current.onend=null;listen.current.abort()}},[]);
 function start(){
  if(!speech)return;
  try{
    const rec=new speech();listen.current=rec;rec.lang="en-IN";rec.maxAlternatives=1;
    rec.onresult=e=>{setWords(e.results[0][0].transcript);setStatus("")};
    rec.onerror=()=>setStatus("Couldn’t hear that. Try your keyboard microphone or type below.");
    rec.onend=()=>{listen.current=null;setStatus(s=>s==="Listening…"?"":s)};
    rec.start();setStatus("Listening…");
  }catch{setStatus("Try the microphone on your keyboard.")}
 }
 const n=moneyPattern(words),name=words.replace(/(?:₹|rs\.?|inr)?\s*\d[\d,.]*/ig,"").replace(/\b(?:rupees?|for|on|spent|paid)\b/ig,"").trim().slice(0,100);
 return <div className="v-sub"><p>Say or type a category and amount, such as “Lunch 350”. Your keyboard’s microphone works here too.</p>
 <input value={words} onChange={e=>setWords(e.target.value)} maxLength={130} placeholder="Lunch 350" aria-label="Dictated expense"/>
 {speech&&<><small>Browser speech recognition may send audio to the device provider. Use only for non-sensitive details.</small><button className="btn sm" type="button" disabled={status==="Listening…"} onClick={start}>Start dictation</button></>}
 {status&&<p role="status">{status}</p>}
 <button type="button" className="btn sm" disabled={!n||!name} onClick={()=>apply({amount:n,category:name})}>Use {name} {n&&money(n)}</button></div>
}
export function ExtraTools({preferred=[],device,allowed,receipt,apply}){
 const [tab,setTab]=useState(""),[text,setText]=useState(""),[status,setStatus]=useState(""),[image,setImage]=useState(receipt||"");
 const choices=[...new Set([...preferred,...currencies])].filter(x=>x!=="INR"&&currencies.includes(x));
 const [unit,setUnit]=useState(choices[0]||"USD"),[amount,setAmount]=useState(""),[rate,setRate]=useState("");
 const reader=useRef(null),job=useRef(0);
 function cancel(){job.current++;reader.current?.terminate();reader.current=null}
 useEffect(()=>cancel,[]);
 const converted=foreignValue(amount,rate);
 function useValues(patch,note){apply(patch,note);setTab("")}
 async function photo(file){
   if(!file)return;
   cancel();const task=job.current;setStatus("Preparing image…");setText("");setImage("");
   try{
     if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw Error("Choose a JPEG, PNG or WebP image up to 10 MB.");
     const bmp=await receiptBitmap(file,10*1024*1024);
     if(task!==job.current){bmp.close();return}
     const canvas=document.createElement("canvas"),scale=Math.min(1,1700/Math.max(bmp.width,bmp.height));
     const w=canvas.width=Math.max(1,Math.round(bmp.width*scale)),h=canvas.height=Math.max(1,Math.round(bmp.height*scale));
     const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="white";ctx.fillRect(0,0,w,h);ctx.drawImage(bmp,0,0,w,h);bmp.close();
     const thumb=canvas.toDataURL("image/jpeg",.68);
     if(thumb.length<=1450000)setImage(thumb);else if(device&&allowed)setImage("oversize");
     const fallback="No readable total. Enter the amount or paste the receipt text.";
     if(!readerURL||!window.Worker||!window.DecompressionStream){setStatus("Automatic reading needs the installed website. Paste the receipt text below.");return}
     const worker=new Worker(readerURL);reader.current=worker;setStatus("Reading receipt on this device…");
     const timer=setTimeout(()=>{if(job.current===task){cancel();setStatus(fallback)}},45000);
     function finish(value){clearTimeout(timer);if(job.current!==task)return;cancel();setText(value);setStatus(value?"Check the detected amount before using it.":fallback)}
     worker.onmessage=e=>finish(e.data.text||"");worker.onerror=()=>finish("");
     const buffer=ctx.getImageData(0,0,w,h).data.buffer;
     worker.postMessage({buffer,width:w,height:h},[buffer]);
   }catch(e){setStatus(e.message?.startsWith("Choose")?e.message:"Unable to read the image. Try a smaller photo or enter the amount.")}
 }
 const total=moneyPattern(text);
 return <div className="v-tools">
 <div className="v-chips">{[[ScanLine,"Receipt"],[ArrowRightLeft,"Currency"],[Mic,"Voice"]].filter(([,name])=>name!=="Currency"||(enabled("conversion")&&choices.length>0)).map(([Icon,t])=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>setTab(tab===t?"":t)}><Icon size={15}/>{t}{t==="Receipt"&&receipt&&<Check size={13}/>}</button>)}</div>
 {tab==="Receipt"&&<div className="v-sub">
 <label>Receipt photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>photo(e.target.files[0])}/></label>
 <small>English text recognition runs locally. {device&&allowed?"Images attach only to one-time browser entries and stay out of exports.":"This entry saves only the amount you confirm."}</small>
 {status&&<p role="status">{status}</p>}
 {image==="oversize"?<small>This image is too large to attach. Use a smaller photo or save only the amount.</small>:image&&<img src={image} alt="Receipt to review"/>}
 <textarea aria-label="Receipt text" rows={3} placeholder="Or paste the receipt text" value={text} onChange={e=>setText(e.target.value.slice(0,4000))}/>
 <div className="v-chips">
 {total!=null&&<button type="button" onClick={()=>useValues({amount:total})}>Use {money(total)}</button>}
 {device&&allowed&&image&&image!=="oversize"&&image!==receipt&&<button type="button" onClick={()=>apply({receipt:image})}>Attach image</button>}
 {receipt&&<button type="button" onClick={()=>{apply({receipt:null});setImage("")}}>Remove attachment</button>}</div></div>}
 {tab==="Voice"&&<Recorder apply={useValues}/>}
 {tab==="Currency"&&<div className="v-sub"><div className="formgrid">
 <label>Original currency<select value={unit} onChange={e=>{setUnit(e.target.value);setRate("")}}>{choices.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Original amount<input inputMode="decimal" type="number" min=".01" step=".01" value={amount} onChange={e=>setAmount(e.target.value)}/></label></div>
 <label>Rupees per {unit}<input type="number" inputMode="decimal" step="any" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <small>Use the rate from your statement. Your ledger stays in INR.</small>
 <button className="btn" type="button" disabled={!converted} onClick={()=>useValues({amount:converted},unit+" "+amount+" at ₹"+rate)}>{converted?"Use "+money(converted):"Enter amount and rate"}</button></div>}
 </div>
}
