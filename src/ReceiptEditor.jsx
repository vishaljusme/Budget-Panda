import React from 'react';
import {Plus, Trash2} from 'lucide-react';
import {uid} from './data';
import {moneyText} from './trip-model';

export const newItem = people => ({id:uid(), label:'', price:'', people:people.map(p=>p.id)});
export default function ReceiptEditor({receipt, setReceipt, people, bill}) {
  function update(id, changes) {
    setReceipt({...receipt,items:receipt.items.map(item=>item.id===id?{...item,...changes}:item)});
  }
  return <div className="receipt-editor">
    {receipt.items.map((item,index)=><fieldset className="receipt-item" key={item.id}>
      <legend>Item {index+1}</legend>
      <div className="receipt-fields"><label>Item name<input required maxLength={80} value={item.label} onChange={e=>update(item.id,{label:e.target.value})} placeholder="e.g. Masala dosa"/></label>
        <label>Line total (₹)<input type="number" min=".01" step=".01" required value={item.price} onChange={e=>update(item.id,{price:e.target.value})}/></label>
        <button type="button" className="btn" aria-label={'Remove item '+(index+1)} disabled={receipt.items.length===1} onClick={()=>setReceipt({...receipt,items:receipt.items.filter(x=>x.id!==item.id)})}><Trash2 size={16}/></button>
      </div>
      <div className="trip-picks" aria-label={'Split item '+(index+1)+' between'}>{people.map(p=><label key={p.id}><input type="checkbox" checked={item.people.includes(p.id)} onChange={e=>update(item.id,{people:e.target.checked?[...item.people,p.id]:item.people.filter(id=>id!==p.id)})}/>{p.name}</label>)}</div>
    </fieldset>)}
    <button className="btn" type="button" disabled={receipt.items.length>=80} onClick={()=>setReceipt({...receipt,items:[...receipt.items,newItem(people)]})}><Plus size={16}/>Add receipt item</button>
    <div className="formgrid">{['tax','tip'].map(key=><label key={key}>{key==='tax'?'Tax':'Tip'} (₹)<input type="number" min="0" step=".01" placeholder="0.00" value={receipt[key]} onChange={e=>setReceipt({...receipt,[key]:e.target.value})}/></label>)}</div>
    <small>Tax and tip are divided in proportion to each person’s items.</small>
    {bill&&<div className="receipt-summary" aria-live="polite"><div><b>Receipt total</b><b>{moneyText(bill.total)}</b></div>{people.filter(p=>p.id in bill.shares).map(p=><div key={p.id}><span>{p.name}</span><span>{moneyText(bill.shares[p.id])}</span></div>)}</div>}
  </div>;
}
