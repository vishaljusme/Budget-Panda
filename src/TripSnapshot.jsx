import React from "react";
import {money} from "./data";
export default function TripSnapshot({encoded}) {
  try {
    if (encoded.length>100000) throw Error();
    const bytes=Uint8Array.from(atob(encoded.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
    const doc=JSON.parse(new TextDecoder().decode(bytes));
    if(doc?.v!==1 || typeof doc.name!=="string" || !Number.isSafeInteger(doc.spent) ||
       ![doc.balances,doc.categories].every(items=>Array.isArray(items)&&items.every(item=>typeof item?.name==="string" && Number.isSafeInteger(item.amount)))) throw Error();
    return <main className="setup-gate"><article className="panel"><div className="eyebrow">Budget-Panda · Shared trip snapshot</div><h1>{doc.name}</h1><p>{doc.start} {doc.end && "– "+doc.end}</p><h2>{money(doc.spent/100)} spent</h2><h3>Participant balances</h3>{doc.balances.map((b,i)=><p key={i}>{b.name} · {b.amount===0?"Settled":(b.amount>0?"Receives ":"Owes ")+money(Math.abs(b.amount)/100)}</p>)}<h3>Spending by category</h3>{doc.categories.map((b,i)=><p key={i}>{b.name} · {money(b.amount/100)}</p>)}<small>Read-only copy from the time the organizer shared it.</small></article></main>;
  } catch {return <main className="panel"><h1>Invalid trip snapshot</h1><p>Ask the organizer to share a fresh summary.</p></main>}
}
