// All calculations use integer paise. The ledger and bill wire format remains rupees.
export const cents=n=>Math.round(Number(n)*100);
export const classes=["Bank","Wallet","Credit card","Loan","Goal","EMI","Subscription"];
export const assetTypes=classes.slice(0,4), recurringTypes=classes.slice(5);
export const liability=t=>t==="Credit card"||t==="Loan";
export const months=/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/;
const amountOk=v=>Number.isSafeInteger(v)&&v>=0&&v<100000000000;
export function validItem(b) {
  if(b?.kind!=="bp3"||!classes.includes(b.type)||typeof b.name!=="string"||!b.name.trim()||
     b.name.length>64||/[\u0000-\u001f]/.test(b.name)||!amountOk(b.amount))return false;
  if(b.type==="Goal")return amountOk(b.target)&&b.target>0&&(!b.end||months.test(b.end));
  if(recurringTypes.includes(b.type))return b.amount>0&&Number.isInteger(b.day)&&b.day>0&&b.day<=31&&months.test(b.start)&&(!b.end||(months.test(b.end)&&b.end>=b.start))
    && typeof b.member==="string"&&!!b.member;
  return b.type!=="Credit card"||b.limit==null||amountOk(b.limit);
}
export const itemDocs=(docs=[],filter=classes)=>docs.filter(d=>validItem(d.body)&&!d.body.archived&&filter.includes(d.body.type));
export function portfolio(docs) {
  const accounts=itemDocs(docs,assetTypes);
  let assets=0,debt=0;
  for (const {body:b} of accounts) {if(liability(b.type)) debt+=b.amount;else assets+=b.amount;}
  return {assets,debt,net:assets-debt,accounts};
}
// A projection is never written until the user edits or pays that specific installment.
// Its stable ID prevents a second write creating another payment on a different device.
export function projectBills(docs,month,members){
  if(!months.test(month)) return docs;
  const items=itemDocs(docs,recurringTypes), found=new Set(docs.map(d=>d.id));
  const dayMax=new Date(Date.UTC(+month.slice(0,4),+month.slice(-2),0)).getUTCDate();
  const output=[...docs];
  for(const {id,body:b} of items){
    if(month<b.start||b.end&&month>b.end||!/^[a-zA-Z0-9-]{1,54}$/.test(id))continue;
    const key="bp3bill-"+id+"-"+month;
    if(found.has(key)||!members.some(m=>m.id===b.member))continue;
    output.push({id:key,revision:0,body:{kind:"bill",name:b.name,member_id:b.member,paid:false,amount:b.amount/100,date:month+"-"+String(Math.min(dayMax,b.day)).padStart(2,"0")}});
  }
  return output;
}
export function monthFigures(rows,docs,month){
  let income=0,spending=0,planned=0,due=0;
  const categories=new Map();
  function get(name){
    const key=name.toLowerCase().trim();
    if(!categories.has(key))categories.set(key,{name,spent:0,plan:0,due:0});
    return categories.get(key);
  }
  for (const r of rows) {
    const n=cents(r.amount);
    if(r.kind==="income")income+=n;
    if(r.kind==="plan"){planned+=n;get(r.category).plan+=n;}
    if(r.kind==="expense"){spending+=n;get(r.category).spent+=n;}
  }
  for(const {body:b} of docs||[])if(b?.kind==="bill"&&!b.paid&&typeof b.date==="string"&&b.date.slice(0,7)<=month&&typeof b.name==="string"&&amountOk(cents(b.amount))){
    due+=cents(b.amount);get(b.name).due+=cents(b.amount);
  }
  // Only reserve the part of a matching plan that isn't already spent or due.
  const remaining=[...categories.values()].reduce((n,c)=>n+Math.max(0,c.plan-c.spent-c.due),0);
  return {income,spending,planned,remaining,due,free:income-spending-due-remaining,
    categories:[...categories.values()].sort((a,b)=>b.spent-a.spent)};
}
export function moneyPattern(text){
  const values=[];
  for(const line of text.slice(0,20000).split(/\r?\n/)){
    const nums=line.match(/(?:\d[\d,]*)(?:\.\d{1,2})?/g);
    if(!nums||/sub\s*total|tender|cash back|change|balance returned/i.test(line))continue;
    const n=Number(nums.at(-1).replace(/,/g,""));
    if(n>0&&n<1000000000)values.push([/grand\s*total|net payable|total due/i.test(line)?3:/total|amount due|paid/i.test(line)?2:0,n]);
  }
  return values.sort((a,b)=>b[0]-a[0]||b[1]-a[1])[0]?.[1]||null;
}
export function foreignValue(amount,rate){
  if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(String(amount))||!/^\d{1,7}(?:\.\d{1,8})?$/.test(String(rate)))return null;
  const units=s=>{const [w,d=""]=String(s).split(".");return BigInt(w+d.padEnd(8,"0"))};
  const n=Number((units(amount)*units(rate)+50000000000000n)/100000000000000n);
  return amountOk(n)&&n>0?n/100:null;
}
export function paymentInfo(notes=""){
  const raw=String(notes||"");
  const match=raw.match(/(?:^|\n)Payment · ([^\n]{1,70})$/);
  return match?{method:match[1],text:raw.slice(0,match.index)}:{method:"",text:raw};
}
export function annotate(text,method){
  const notes=[text.trim(),method&&"Payment · "+method].filter(Boolean).join("\n");
  if([...notes].length>2000)throw Error("Shorten the notes to include the payment method.");
  return notes;
}
export function upcoming(docs,month){
  return (docs||[]).map(d=>d.body).filter(b=>b?.kind==="bill"&&!b.paid&&b.date.slice(0,7)<=month).sort((a,b)=>a.date.localeCompare(b.date));
}
