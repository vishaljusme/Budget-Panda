import test from 'node:test';
import assert from 'node:assert/strict';
import {itemizeBill, groupType} from '../src/group-bills.js';
import {balances,suggestedPayments,validateSettlement} from '../src/trip-model.js';
const ids=['alex','sam','mira'];
const line=(label,price,people)=>({label,price,people});
test('itemized dinner assigns shared and individual dishes, tax and tip',()=>{
  const bill=itemizeBill({items:[line('Starters','360',ids),line('Thalis','440',ids.slice(1)),line('Dosa','160',['alex'])],tax:'48',tip:'72'},ids);
  assert.deepEqual(bill,{subtotal:96000,tax:4800,tip:7200,total:108000,shares:{alex:31500,sam:38250,mira:38250}});
  const group={participants:ids.map(id=>({id})),expenses:[{payer:'alex',amount:bill.total,shares:bill.shares}],settlements:[]};
  const first=suggestedPayments(balances(group))[0];
  const payment={...first,date:'2026-12-06',amount:10000,id:'partial'};
  validateSettlement(group,payment);group.settlements.push(payment);
  assert.equal(suggestedPayments(balances(group)).reduce((s,p)=>s+p.amount,0),66500);
});
test('single-paise items and extras conserve every paise',()=>{
  for(let n=1;n<=701;n++){
    const b=itemizeBill({items:[line('Shared',(n/100).toFixed(2),ids),line('Coffee','0.01',['sam'])],tax:'0.01',tip:'0.02'},ids);
    assert.equal(Object.values(b.shares).reduce((a,v)=>a+v,0),n+4);
  }
});
test('invalid receipt inputs are rejected',()=>{
  for(const item of [line('','1',ids),line('A','.003',ids),line('A','1',[]),line('A','1',['unknown']),line('A','1',['alex','alex'])])
    assert.throws(()=>itemizeBill({items:[item]},ids));
  assert.throws(()=>itemizeBill({items:[line('Large','999999999.99',ids)],tax:1},ids));
});
test('old trip documents keep their group type',()=>{
  assert.equal(groupType({}), 'Trip'); assert.equal(groupType({group_type:'Meal'}),'Meal');
});
