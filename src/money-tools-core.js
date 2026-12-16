import {budgetOwner} from "./expense-allocation.js";
const rupeesToPaise = value => Math.round(Number(value || 0) * 100);

export function positiveRupees(value) {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw Error("Enter an amount with up to two decimal places.");
  const result = Number(text);
  if (!(result > 0 && result <= 999999999.99)) throw Error("Enter an amount from ₹0.01 to ₹99,99,99,999.99.");
  return result;
}

export function monthDate(month, currentDate) {
  return currentDate.startsWith(month + "-") ? currentDate : month + "-01";
}

export function budgetReview(rows, previous) {
  const totals = { income: 0, plan: 0, expense: 0 };
  const categories = new Map();
  function category(name) {
    const key = name.trim().toLowerCase();
    if (!categories.has(key)) categories.set(key, { name, plan: 0, spent: 0, previous: 0 });
    return categories.get(key);
  }
  for (const row of rows) {
    const paise = rupeesToPaise(row.amount);
    if (!Object.hasOwn(totals, row.kind)) continue;
    totals[row.kind] += paise;
    if (row.kind === "expense") category(row.category).spent += paise;
    if (row.kind === "plan") category(row.category).plan += paise;
  }
  let previousSpent = null;
  if (Array.isArray(previous)) {
    previousSpent = 0;
    for (const row of previous) {
      if (row.kind !== "expense") continue;
      const amount = rupeesToPaise(row.amount);
      previousSpent += amount;
      category(row.category).previous += amount;
    }
  }
  return {
    ...totals,
    previousSpent,
    categories: [...categories.values()].sort((a,b) => (b.spent - b.plan) - (a.spent - a.plan) || b.spent - a.spent || b.plan - a.plan || a.name.localeCompare(b.name)),
  };
}

export function outstandingBy(docs, through) {
  const bills = [], trips = [];
  for (const doc of docs) {
    const body = doc.body;
    if (!body) continue;
    if (body.kind === "bill" && !body.paid && body.date <= through) {
      bills.push({id:doc.id, name:body.name, date:body.date, paise:rupeesToPaise(body.amount)});
    }
    if (body.kind !== "trip" || body.start_date > through) continue;
    const net = new Map();
    function add(id, amount) {
      net.set(id, (net.get(id) || 0) + Number(amount));
    }
    for (const expense of body.expenses || []) {
      if (expense.date > through) continue;
      add(expense.payer, expense.amount);
      for (const [participant, share] of Object.entries(expense.shares || {})) add(participant, -share);
    }
    for (const settlement of body.settlements || []) {
      if (settlement.date > through) continue;
      add(settlement.from, settlement.amount);
      add(settlement.to, -settlement.amount);
    }
    const paise = [...net.values()].reduce((sum, value) => sum + Math.max(0, value), 0);
    if (paise > 0) trips.push({id:doc.id, name:body.name, paise});
  }
  return {
    bills: bills.sort((a,b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)),
    trips: trips.sort((a,b) => b.paise - a.paise || a.name.localeCompare(b.name)),
  };
}

export function categorySuggestions(rows, memberId) {
  const options = new Map();
  for (const r of rows) {
    if (r.kind === "income" || !r.category?.trim()) continue;
    const label = r.category.trim(), key = label.toLowerCase();
    const priority = r.kind === "expense" && r.member_id === memberId ? 3 : r.kind === "expense" ? 2 : 1;
    const old = options.get(key);
    if (!old || priority > old.priority || (priority === old.priority && r.date > old.date))
      options.set(key, { label, type:r.type, date:r.date, priority });
  }
  return [...options.values()].sort((a,b) => b.priority - a.priority || b.date.localeCompare(a.date) || a.label.localeCompare(b.label));
}

export function budgetStatus({ plan, spent }) {
  if (spent <= 0) return "within";
  if (plan === 0) return "unplanned";
  if (spent > plan) return "over";
  if (spent === plan) return "full";
  return spent >= Math.ceil(plan * 0.9) ? "near" : "within";
}

export function budgetWatch(rows, member = "all", search = "") {
  const categoryQuery = search.trim().toLowerCase();
  const scoped = rows.filter(row =>
    (member === "all" || budgetOwner(row) === member) &&
    row.category.trim().toLowerCase().includes(categoryQuery)
  );
  const groups = budgetReview(scoped, null).categories;
  const order = { unplanned: 0, over: 0, full: 1, near: 2, within: 3 };
  return groups.map(group => ({...group, status: budgetStatus(group)}))
    .sort((a, b) => order[a.status] - order[b.status]);
}
