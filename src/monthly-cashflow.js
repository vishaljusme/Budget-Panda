// Keep chart buckets in paise so receipts with decimals reconcile with the ledger.
export function monthlyCashflow(rows, month) {
  const [year, number] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const weeks = Array.from({length: Math.ceil(days / 7)}, (_, index) => ({
    start: index * 7 + 1, end: Math.min(index * 7 + 7, days), income: 0, expense: 0,
  }));
  for (const row of rows) {
    if ((row.kind !== "expense" && row.kind !== "income") || !row.date.startsWith(month + "-")) continue;
    const week = weeks[Math.floor((Number(row.date.slice(-2)) - 1) / 7)];
    if (week) week[row.kind] += Math.round(Number(row.amount) * 100);
  }
  return weeks;
}
