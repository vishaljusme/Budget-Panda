const monthPattern = /^(19[0-9]{2}|[2-9][0-9]{3})-(0[1-9]|1[0-2])$/;

function futureRule(events, month) {
  return events
    .filter((rule) => rule.scope === "future" && rule.from <= month)
    .sort((a, b) => b.from.localeCompare(a.from))[0];
}

export function effective(events, month) {
  const rule = futureRule(events, month);
  if (!rule || (rule.until && month > rule.until)) return undefined;
  return events.find((e) => e.from === month && e.scope === "once") || rule;
}

export function scheduleEnd(series, month) {
  if (!series) return "";
  const rule = futureRule(series.events, month);
  if (!rule?.row || (rule.until && month > rule.until)) return "";
  let end = rule.until || "";
  // Follow later rules while the entry still has consecutive occurrences.
  // This preserves the old endpoint when an earlier amount changes.
  const later = series.events
    .filter((e) => e.scope === "future" && e.from > month)
    .sort((a, b) => a.from.localeCompare(b.from));
  for (const next of later) {
    const [year, number] = next.from.split("-").map(Number);
    const previous = new Date(Date.UTC(year, number - 2, 1)).toISOString().slice(0, 7);
    if (end && end < previous) break;
    if (!next.row) return previous;
    end = next.until || "";
  }
  return end;
}

export async function monthLedger(records, series, month, stableId) {
  const occurrences = await Promise.all(
    series.map(async (s) => {
      const template = effective(s.events, month)?.row;
      if (!template) return null;
      const { day, ...rest } = template;
      const last = new Date(
        Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0),
      ).getUTCDate();
      return {
        ...rest,
        id: await stableId("hearth-monthly|" + s.id + "|" + month),
        family_id: s.family_id,
        date: month + "-" + String(Math.min(last, day)).padStart(2, "0"),
        _series: s,
      };
    }),
  );
  const generated = occurrences.filter(Boolean),
    ids = new Set(generated.map((r) => r.id));
  return [
    ...records.filter((r) => r.date.slice(0, 7) === month && !ids.has(r.id)),
    ...generated,
  ];
}
export function scheduleChange(series, month, scope, row, old, endMonth) {
  if (!["once", "future"].includes(scope) || (!series && scope !== "future"))
    throw Error("Choose a monthly schedule.");
  if (!monthPattern.test(month)) throw Error("Choose a valid start month.");
  const until = scope === "future" && row
    ? (endMonth === undefined ? scheduleEnd(series, month) : endMonth)
    : null;
  if (until != null && until !== "" && (typeof until !== "string" || !monthPattern.test(until) || until < month))
    throw Error("Choose an end month on or after the start month.");
  let template = null;
  if (row) {
    if (
      !["plan", "income", "expense"].includes(row.kind) ||
      row.date.slice(0, 7) !== month
    )
      throw Error("Choose an income, budget or expense entry in this month.");
    const { kind, category, type, member_id, amount, notes } = row;
    const originalDay = series && effective(series.events, month)?.row?.day;
    template = {
      ...(row.is_shared ? {is_shared:true} : {}),
      kind,
      category,
      type,
      member_id,
      amount,
      notes,
      day:
        old?.date === row.date && originalDay
          ? originalDay
          : Number(row.date.slice(-2)),
    };
  }
  const keep = (series?.events || []).filter((e) =>
    scope === "future"
      ? e.from < month
      : !(e.from === month && e.scope === "once"),
  );
  const event = { from: month, scope, row: template };
  if (until) event.until = until;
  return [...keep, event].sort(
    (a, b) => a.from.localeCompare(b.from) || a.scope.localeCompare(b.scope),
  );
}
