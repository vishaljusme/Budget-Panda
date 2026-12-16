import {budgetOwner} from "./expense-allocation.js";

function bound(text) {
  if (text === "" || text == null) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(String(text))) return NaN;
  const paise = Math.round(Number(text) * 100);
  return Number.isSafeInteger(paise) ? paise : NaN;
}

export function ledgerResults(rows, {query = "", kind = "all", who = "all", scope = "all", minimum = "", maximum = "", sort = "newest", ownerLabel = () => ""} = {}) {
  const low = bound(minimum), high = bound(maximum);
  const totals = {income:0, expense:0, plan:0};
  const error = Number.isNaN(low) || Number.isNaN(high)
    ? "Use a positive amount or zero, with up to two decimal places."
    : low !== null && high !== null && low > high ? "Maximum must be at least the minimum." : "";
  if (error) return {entries:[], totals, error};

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const entries = rows.filter(row => {
    if (kind !== "all" && row.kind !== kind) return false;
    const shared = budgetOwner(row) === "shared";
    if (who === "shared" ? !shared : who !== "all" && row.member_id !== who) return false;
    if (scope !== "all" && shared !== (scope === "shared")) return false;
    const amount = Math.round(Number(row.amount) * 100);
    if ((low !== null && amount < low) || (high !== null && amount > high)) return false;
    if (words.length) {
      const text = [row.category, row.notes, row.type, ownerLabel(row), row.date].join(" ").toLowerCase();
      if (!words.every(word => text.includes(word))) return false;
    }
    totals[row.kind] += amount;
    return true;
  });
  entries.sort((a, b) => {
    if (sort === "highest" || sort === "lowest") {
      const difference = Number(a.amount) - Number(b.amount);
      if (difference) return sort === "lowest" ? difference : -difference;
    }
    return sort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
  });
  return {entries, totals, error};
}
