import test from 'node:test';
import assert from 'node:assert/strict';
import {budgetBreakdown} from '../src/budget-breakdown.js';

const entry = (id, kind, type, amount, date = '2027-01-20') => ({id, kind, type, amount, date});
const rows = [
  entry('groceries', 'plan', 'Family Expense', '120.11'),
  entry('petrol', 'plan', 'Transport Expense', 90),
  entry('utility', 'plan', 'Family Expense', 320.22),
  entry('invoice', 'expense', 'Family Expense', 6.7),
  entry('pay', 'income', 'Salary', 5000),
  entry('earlier', 'plan', 'Family Expense', 25, '2026-12-31')
];

test('each slice contains exactly the entries behind its displayed month, mode and total', () => {
  const {slices, total} = budgetBreakdown(rows, '2027-01', 'plan');
  assert.equal(total, 53033);
  assert.deepEqual(slices.map(group => group.type), ['Family Expense', 'Transport Expense']);
  assert.deepEqual(slices[0].rows.map(row => row.id), ['groceries', 'utility']);
  assert.equal(slices[0].paise, 44033);
  assert.equal(Math.round(slices[0].percent * 10), 830);
  assert.notEqual(slices[0].path, slices[1].path);
  const spent = budgetBreakdown(rows, '2027-01', 'expense');
  assert.equal(spent.total, 670);
  assert.equal(spent.slices[0].percent, 100);
  assert.deepEqual(spent.slices[0].rows.map(row => row.id), ['invoice']);
  assert.deepEqual(budgetBreakdown(rows, '2027-02', 'plan'), {total:0, slices:[]});
});

test('zero-only types have no slice and narrow positive types retain their own geometry', () => {
  const {slices} = budgetBreakdown([
    entry('none', 'plan', 'Other', 0),
    entry('small', 'plan', 'Education', 0.01),
    entry('large', 'plan', 'Savings', 100000)
  ], '2027-01', 'plan');
  assert.equal(slices.length, 2);
  assert.deepEqual(slices[1].rows.map(row => row.id), ['small']);
  assert.ok(slices[1].percent > 0);
  for (const slice of slices) assert.doesNotMatch(slice.path, /NaN|Infinity/);
});
