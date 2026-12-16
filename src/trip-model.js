const MAX_AMOUNT = 99999999999;
export const moneyText = (paise) => (paise / 100).toLocaleString('en-IN', {style:'currency',currency:'INR',minimumFractionDigits:paise%100?2:0,maximumFractionDigits:2});
export const amountInput = (paise) => paise == null ? '' : (paise / 100).toFixed(2);
function decimal(value, places) {
  const s=String(value??'').trim();
  if (!new RegExp('^\\d+(?:\\.\\d{1,'+places+'})?$').test(s) || s.length>20) throw Error('Enter a nonnegative number with up to '+places+' decimal places.');
  const [whole,fraction='']=s.split('.');
  const result=Number(whole+fraction.padEnd(places,'0'));
  if(!Number.isSafeInteger(result))throw Error('The number is too large.');
  return result;
}
export function amountPaise(v,zero=false) {
  const n=decimal(v,2);
  if(n>MAX_AMOUNT||(!zero&&n===0))throw Error('Use an amount between '+(zero?'₹0':'₹0.01')+' and ₹99,99,99,999.99.');
  return n;
}
export function validDate(s) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s||'')||s<'1900-01-01')return false;
  const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.valueOf())&&d.toISOString().slice(0,10)===s;
}
export function splitExpense(amount,ids,mode,inputs={}) {
  if(!Number.isSafeInteger(amount)||amount<=0||amount>MAX_AMOUNT)throw Error('Enter a valid expense amount.');
  if(!ids.length||new Set(ids).size!==ids.length)throw Error('Select at least one participant and include each person once.');
  if(mode==='exact'){
    const parts=ids.map(id=>amountPaise(inputs[id]||'0',true));
    if(parts.reduce((a,b)=>a+b,0)!==amount)throw Error('Exact amounts must add up to '+moneyText(amount)+'.');
    return Object.fromEntries(ids.map((id,i)=>[id,parts[i]]));
  }
  if(!['equal','percent','shares'].includes(mode))throw Error('Choose a split method.');
  const weights=ids.map(id=>mode==='equal'?1:decimal(inputs[id]||'0',mode==='percent'?2:4));
  const total=weights.reduce((a,v)=>a+BigInt(v),0n);
  if(mode==='percent'&&total!==10000n)throw Error('Percentages must add up to 100%.');
  if(!total)throw Error('Give at least one person a positive share.');
  const items=weights.map((w,i)=>{const product=BigInt(amount)*BigInt(w);return {i,part:Number(product/total),remainder:product%total};});
  const remaining=amount-items.reduce((s,x)=>s+x.part,0);
  const ranked=[...items].sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:a.i-b.i);
  for(let i=0;i<remaining;i++)ranked[i].part++;
  return Object.fromEntries(ids.map((id,i)=>[id,items[i].part]));
}
export function balances(trip, skipSettlement) {
  const map=new Map(trip.participants.map(p=>[p.id,{...p,paid:0,share:0,amount:0}]));
  for(const e of trip.expenses){const p=map.get(e.payer);if(!p)throw Error('An expense has an unknown payer.');p.paid+=e.amount;p.amount+=e.amount;
    for(const [id,v] of Object.entries(e.shares)){const m=map.get(id);if(!m)throw Error('An expense has an unknown participant.');m.share+=v;m.amount-=v;}}
  for(const s of trip.settlements||[]){if(s.id===skipSettlement)continue;
    const a=map.get(s.from),b=map.get(s.to);if(!a||!b)throw Error('A settlement has an unknown participant.');a.amount+=s.amount;b.amount-=s.amount;}
  return [...map.values()];
}
function waterfall(bal) {
  const debt=bal.filter(p=>p.amount<0).map(p=>({id:p.id,v:-p.amount})).sort((a,b)=>b.v-a.v);
  const credit=bal.filter(p=>p.amount>0).map(p=>({id:p.id,v:p.amount})).sort((a,b)=>b.v-a.v);
  let i=0,j=0;const payments=[];
  while(i<debt.length&&j<credit.length){const amount=Math.min(debt[i].v,credit[j].v);
    payments.push({from:debt[i].id,to:credit[j].id,amount});debt[i].v-=amount;credit[j].v-=amount;
    if(!debt[i].v)i++;if(!credit[j].v)j++;}
  return payments;
}
// Compare a direct-match pass with the existing largest-first transfers.
// Only suggest a different plan when it uses fewer payments.
export function suggestedPayments(bal) {
  const base=waterfall(bal), credits=new Map(), used=new Set(), direct=[];
  for(const p of bal)if(p.amount>0){
    if(!credits.has(p.amount))credits.set(p.amount,[]);
    credits.get(p.amount).push(p.id);
  }
  for(const p of bal)if(p.amount<0){
    const to=credits.get(-p.amount)?.pop();
    if(to!=null){used.add(p.id);used.add(to);direct.push({from:p.id,to,amount:-p.amount})}
  }
  if(!direct.length)return base;
  const other=[...direct,...waterfall(bal.filter(p=>!used.has(p.id)))];
  return other.length<base.length?other:base;
}
export function validateSettlement(trip,s) {
  if(!validDate(s.date))throw Error('Choose a valid settlement date.');
  if(s.from===s.to||!Number.isSafeInteger(s.amount)||s.amount<=0)throw Error('Choose two different people and a positive amount.');
  const b=balances(trip,s.id),from=b.find(p=>p.id===s.from),to=b.find(p=>p.id===s.to);
  const allowed=from&&to?Math.min(-from.amount,to.amount):0;
  if(s.amount>allowed)throw Error(allowed>0?'The most this pair can settle is '+moneyText(allowed)+'.':'Choose a person who owes and a person who is owed.');
}
export function snapshot(trip) {
  const totals=new Map();for(const e of trip.expenses)totals.set(e.category,(totals.get(e.category)||0)+e.amount);
  return {v:1,name:trip.name,start:trip.start_date||'',end:trip.end_date||'',budget:trip.budget??null,
    spent:trip.expenses.reduce((a,e)=>a+e.amount,0),balances:balances(trip).map(({name,amount})=>({name,amount})),
    categories:[...totals].map(([name,amount])=>({name,amount})).sort((a,b)=>b.amount-a.amount)};
}
export function snapshotLink(trip,location) {
  const bytes=new TextEncoder().encode(JSON.stringify(snapshot(trip)));
  if(bytes.length>30000)throw Error('This summary is too large for a portable link. Download the summary instead.');
  const encoded=btoa(Array.from(bytes,c=>String.fromCharCode(c)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const url=new URL(location.pathname,location.origin);url.hash='trip-summary='+encoded;return url.href;
}
function cell(value){
  let s=String(value??'');if(/^(?:[\t\r\n]|\s*[+=@＝＋＠－-])/.test(s)&&typeof value!=='number')s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
export function tripCSV(t) {
  const names=new Map(t.participants.map(p=>[p.id,p.name]));
  const rs=[['Group',t.name],['Group type',t.group_type||'Trip'],['Dates',t.start_date,t.end_date],['Status',t.status],['Budget (INR)',t.budget==null?'':amountInput(t.budget)],
    [],['Participant','Paid (INR)','Share (INR)','Balance (INR)'],
    ...balances(t).map(p=>[p.name,p.paid/100,p.share/100,p.amount/100]),[],
    ['Expense date','Category','Payer','Amount (INR)','Notes',...t.participants.map(p=>p.name+' share (INR)')],
    ...t.expenses.map(e=>[e.date,e.category,names.get(e.payer),e.amount/100,e.note,...t.participants.map(p=>(e.shares[p.id]||0)/100)]),[],
    ['Settlement date','From','To','Amount (INR)'],...(t.settlements||[]).map(s=>[s.date,names.get(s.from),names.get(s.to),s.amount/100])];
  return '\uFEFF'+rs.map(r=>r.map(cell).join(',')).join('\r\n');
}
