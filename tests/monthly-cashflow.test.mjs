import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyCashflow} from '../src/monthly-cashflow.js';

test('weekly totals keep paise, exclude plans and stay inside the selected month',()=>{
  const row=(date,kind,amount)=>({date,kind,amount});
  const weeks=monthlyCashflow([row('2024-02-07','income',64.01),row('2024-02-08','expense',0.1),row('2024-02-08','expense',0.2),row('2024-02-29','expense',2.01),row('2024-02-02','plan',16),row('2024-03-01','income',23)],'2024-02');
  assert.deepEqual(weeks.map(w=>[w.start,w.end,w.income,w.expense]),[[1,7,6401,0],[8,14,0,30],[15,21,0,0],[22,28,0,0],[29,29,0,201]]);
  assert.equal(monthlyCashflow([],'2026-02').length,4);
});
