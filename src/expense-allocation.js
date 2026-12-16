export const budgetOwner = row => row.is_shared || !row.member_id ? "shared" : row.member_id;

export const allocationKey = row => JSON.stringify([budgetOwner(row), row.category.trim().toLowerCase(), row.type]);

export function allocationImpact(budget, amount, original, month) {
  const value = String(amount ?? "").trim();
  if (!budget || !/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 999999999.99) return null;
  const replacing = original && original.date.startsWith(month + "-") && allocationKey(original) === budget.key;
  const previous = replacing ? Math.round(Number(original.amount) * 100) : 0;
  const allocated = budget.allocated - (original?.kind === "plan" ? previous : 0);
  const spent = budget.spent - (original?.kind === "expense" ? previous : 0) + Math.round(Number(value) * 100);
  return {allocated, spent, remaining:allocated-spent};
}

export function monthlyAllocations(rows, month) {
  const groups = new Map();
  for (const row of rows) {
    if (!row.date.startsWith(month + "-") || !["plan", "expense"].includes(row.kind)) continue;
    const owner = budgetOwner(row);
    const key = allocationKey(row);
    const group = groups.get(key) || {key, owner, category:row.category, type:row.type, allocated:0, spent:0};
    const paise = Math.round(Number(row.amount) * 100);
    if (row.kind === "plan") {
      group.allocated += paise;
      group.category = row.category;
    } else group.spent += paise;
    groups.set(key, group);
  }
  return [...groups.values()].filter(group => group.allocated > 0)
    .sort((a,b) => a.category.localeCompare(b.category) || a.type.localeCompare(b.type) || a.owner.localeCompare(b.owner));
}
