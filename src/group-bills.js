import { amountPaise, splitExpense } from './trip-model.js';

export const groupTypes = ['Trip', 'Flatmates', 'Meal', 'Event', 'Other'];
export function groupType(group) {
  return groupTypes.includes(group.group_type) ? group.group_type : 'Trip';
}

// Amounts stay in paise. Each extra charge follows each person's share of the subtotal.
export function itemizeBill(receipt, participants) {
  if (!Array.isArray(receipt.items) || !receipt.items.length || receipt.items.length > 80)
    throw Error('Use between 1 and 80 receipt items.');
  const allowed = new Set(participants);
  const shares = new Map();
  for (const item of receipt.items) {
    if (!item.label?.trim()) throw Error('Give each receipt item a name.');
    if (!Array.isArray(item.people) || item.people.some(id => !allowed.has(id)))
      throw Error('Choose group members for each item.');
    const portions = splitExpense(amountPaise(item.price), item.people, 'equal');
    for (const [id, part] of Object.entries(portions)) shares.set(id, (shares.get(id) || 0) + part);
  }
  const subtotal = [...shares.values()].reduce((sum, v) => sum + v, 0);
  const tax = amountPaise(receipt.tax || '0', true);
  const tip = amountPaise(receipt.tip || '0', true);
  const total = subtotal + tax + tip;
  if (total > 99999999999) throw Error('This receipt exceeds the maximum expense amount.');
  const ids = participants.filter(id => shares.has(id));
  const weights = Object.fromEntries(shares);
  const final = {...weights};
  for (const extra of [tax, tip]) {
    if (!extra) continue;
    const portions = splitExpense(extra, ids, 'shares', weights);
    for (const id of ids) final[id] += portions[id];
  }
  return { subtotal, tax, tip, total, shares: final };
}
