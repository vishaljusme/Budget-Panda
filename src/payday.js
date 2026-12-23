// All money inside this module is in integer paise, including the saved plan.
// Entries and bill documents still use the existing INR ledger format.
import {cents, projectBills, itemDocs, liability} from "./finance-core.js";
import {budgetOwner} from "./expense-allocation.js";

export const planId = "bp-payday-v1";
export const maximum = 99999999999;
const dayMs = 86400000;
const dateMs = date => Date.parse(date+"T00:00:00Z");
const iso = ms => new Date(ms).toISOString().slice(0,10);
const calendarDate = date => typeof date==="string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  date>="1900-01-01" && Number.isFinite(dateMs(date)) && iso(dateMs(date))===date;
export const plusDays = (date,n) => iso(dateMs(date)+n*dayMs);
export const daysUntil = (from,to) => (dateMs(to)-dateMs(from))/dayMs;
export function monthly(date,offset) {
  const [year,month,day]=date.split("-").map(Number);
  const last=new Date(Date.UTC(year,month+offset,0)).getUTCDate();
  return iso(Date.UTC(year,month-1+offset,Math.min(day,last)));
}
export function amountOf(text) {
  const value=String(text).trim();
  if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) return null;
  const result=cents(value);
  return validAmount(result)?result:null;
}
export const validAmount = n => Number.isSafeInteger(n) && n>=0 && n<=maximum;
function checked(n) {
  if(!Number.isSafeInteger(n)) throw Error("Balance outside the supported range.");
  return n;
}
export function validPlan(plan) {
  return plan?.kind==="payday-v1" && calendarDate(plan.start) && calendarDate(plan.until) &&
    plan.until>plan.start && daysUntil(plan.start,plan.until)<=62 &&
    [plan.balance,plan.savings,plan.debt,plan.buffer].every(validAmount) && Number.isSafeInteger(plan.booked);
}
export function planMonths(plan) {
  if(!validPlan(plan)) return [];
  const result=[];
  for(let date=plan.start.slice(0,7)+"-01";date<plan.until;date=monthly(date,1)) {
    result.push(date.slice(0,7));
    if(date.slice(0,7)===plan.until.slice(0,7)) break;
  }
  return result;
}
function ledgerAmount(n) {
  if(!validAmount(cents(n)) || !Number.isFinite(Number(n)) || Number(n)!==cents(n)/100) throw Error("Review the amount.");
  return cents(n);
}
// Paid documents are counted here, never again via their derived expense.
// This lets paying a late bill or paying early leave the free amount unchanged.
export function bookedBalance(rows,docs,start,today) {
  let net=0;
  for(const r of rows) {
    if(r.date<start||r.date>today||r._organizer==="Upcoming"||r.kind==="plan") continue;
    if(r.kind==="expense"||r.kind==="income") net=checked(net+(r.kind==="expense"?-1:1)*ledgerAmount(r.amount));
  }
  for(const {body:b} of docs) if(b?.kind==="bill"&&b.paid===true) net=checked(net-ledgerAmount(b.amount));
  return net;
}
export function forecast(plan,rows,docs,members,today) {
  if(!validPlan(plan)||!calendarDate(today)||today<plan.start||today>=plan.until) return null;
  const days=daysUntil(today,plan.until);
  const balance=checked(plan.balance+checked(bookedBalance(rows,docs,plan.start,today)-plan.booked));
  let projected=docs;
  for(const m of planMonths(plan)) projected=projectBills(projected,m,members);
  const upcoming=[];
  let bills=0,scheduled=0;
  for(const {id,revision,body:b} of projected) {
    if(b?.kind!=="bill"||b.paid===true)continue;
    if(!calendarDate(b.date)||b.paid!==false||typeof b.name!=="string")throw Error("Review bill details.");
    if(b.date>=plan.until)continue;
    const amount=ledgerAmount(b.amount);
    bills=checked(bills+amount);
    upcoming.push({id,revision,body:b,date:b.date,name:b.name,amount});
  }
  for(const r of rows) {
    if(r.kind!=="expense"||r.date<=today||r.date>=plan.until||r._organizer==="Upcoming")continue;
    const amount=ledgerAmount(r.amount);
    scheduled=checked(scheduled+amount);
    upcoming.push({id:r.id,date:r.date,name:r.category,amount});
  }
  upcoming.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
  const reserved=checked(bills+scheduled+plan.debt+plan.savings+plan.buffer);
  const free=checked(balance-reserved);
  const perDay=Math.floor(Math.max(0,free)/days);
  const path=[{date:today,balance}];
  let next=0,remaining=balance;
  for(let i=0;i<days;i++){
    const date=plusDays(today,i);
    while(next<upcoming.length&&upcoming[next].date<=date) remaining=checked(remaining-upcoming[next++].amount);
    path.push({date:plusDays(date,1),balance:remaining});
  }
  return {balance,days,perDay,bills,scheduled,reserved,free,path,upcoming};
}

// One unambiguous trailing or leading INR amount. A draft always goes through
// the existing entry review and save flow. No third party receives the input.
export function parseExpense(text) {
  if(typeof text!=="string"||text.length>140||/[\u0000-\u001f\u007f]/.test(text))return null;
  const parts=text.trim().replace(/(?:^|\s)(?:₹|inr|rs\.?)\s*(?=[0-9])/gi," ").trim().split(/\s+/);
  if(parts.length<2)return null;
  const token=/^\d/.test(parts[0])?parts.shift():parts.pop();
  if(!/^(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(token))return null;
  const amount=amountOf(token.replaceAll(",",""));
  const category=parts.join(" ");
  if(!amount||/^[+−–-]|[+−–-]$/.test(category)||category.length>80||!/\p{L}/u.test(category)||/[\d₹$€£¥]|(?:^|\s)(?:INR|Rs\.?|USD|EUR|GBP)(?:\s|$)/i.test(category))return null;
  return {amount:amount/100,category};
}

// The selected rows, not total household allocations, are updated. A recurring
// rule is not a standalone record and must never be rewritten as one.
const nameOf = r=>r.category.trim().toLowerCase();
export function transferLimit(from,to,rows) {
  if(!from||!to||from.id===to.id||nameOf(from)===nameOf(to)||
     from.kind!=="plan"||to.kind!=="plan"||from._series||to._series||from._organizer||to._organizer||
     from.date.slice(0,7)!==to.date.slice(0,7)||budgetOwner(from)!==budgetOwner(to))return 0;
  let remaining=0;
  for(const r of rows) {
    if(r.date.slice(0,7)!==from.date.slice(0,7)||budgetOwner(r)!==budgetOwner(from)||nameOf(r)!==nameOf(from))continue;
    if(r.kind==="plan"||r.kind==="expense")remaining+=cents(r.amount)*(r.kind==="plan"?1:-1);
  }
  if(!Number.isSafeInteger(remaining))return 0;
  return Math.max(0,Math.min(cents(from.amount),remaining,maximum-cents(to.amount)));
}

export function goalProjection(goal,contribution,firstDate) {
  if(!goal||!validAmount(goal.amount)||!validAmount(goal.target)||!goal.target||!calendarDate(firstDate))return null;
  const left=Math.max(0,goal.target-goal.amount);
  if(!left)return {months:0,date:null};
  if(!validAmount(contribution)||!contribution)return null;
  const months=Math.ceil(left/contribution);
  return {months,date:months<=1200?monthly(firstDate,months-1):null};
}
export const debtsFrom=docs=>itemDocs(docs).filter(d=>liability(d.body.type)&&d.body.amount>0);
export function debtTerms(b) {
  return validAmount(b?.payment)&&b.payment>0&&Number.isInteger(b.aprBps)&&b.aprBps>=0&&b.aprBps<=10000;
}
// Each loan keeps its own fixed payment until cleared. No rollover or fees.
// Nominal annual percent in basis points, divided by 12 and rounded half up.
export function payoff(debts,firstDate,extra=0,chosenId=null) {
  if(!calendarDate(firstDate)||!validAmount(extra)||!debts.length)return null;
  if(debts.some(d=>!debtTerms(d.body)||!validAmount(d.body.amount)))return {issue:"terms"};
  const path=[0];
  let interest=0;
  for(const {id,body} of debts) {
    let balance=body.amount;
    const payment=body.payment+(id===chosenId?extra:0);
    path[0]=checked(path[0]+balance);
    for(let i=1;balance>0;i++){
      if(i>600)return {issue:"horizon"};
      const cost=Math.floor((balance*body.aprBps+60000)/120000);
      if(payment<=cost)return {issue:"payment"};
      interest=checked(interest+cost);
      balance=Math.max(0,balance+cost-payment);
      path[i]=checked((path[i]||0)+balance);
    }
  }
  const months=path.length-1;
  return {months,date:months?monthly(firstDate,months-1):null,interest,path};
}
