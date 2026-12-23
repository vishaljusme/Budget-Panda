// Use the same visible rows for the totals, segment geometry and entry list.
export function budgetBreakdown(rows, month, mode, groupBy = row => row.type) {
  const groups = new Map();
  const prefix = month + "-";
  for (const row of rows) {
    if (row.kind !== mode || !row.date.startsWith(prefix)) continue;
    const label=groupBy(row);
    let group = groups.get(label);
    if (!group) {
      group = {type: label, paise: 0, rows: []};
      groups.set(label, group);
    }
    group.paise += Math.round(Number(row.amount) * 100);
    group.rows.push(row);
  }

  const categories = [...groups.values()].filter(group => group.paise > 0)
    .sort((a, b) => b.paise - a.paise || a.type.localeCompare(b.type));
  const total = categories.reduce((sum, group) => sum + group.paise, 0);
  let offset = 0;
  const slices = categories.map(group => {
    const start = offset / total;
    offset += group.paise;
    return {...group, percent: group.paise / total * 100, path: ringSegment(start, offset / total)};
  });
  return {total, slices};
}

// Two arcs on each edge also describe a complete ring when just one type exists.
function ringSegment(start, end) {
  const point = (radius, fraction) => {
    const angle = fraction * 2 * Math.PI;
    return [100 + radius * Math.sin(angle), 100 - radius * Math.cos(angle)].join(" ");
  };
  const mid = (start + end) / 2;
  return [
    "M", point(95, start),
    "A95 95 0 0 1", point(95, mid), "A95 95 0 0 1", point(95, end),
    "L", point(61, end),
    "A61 61 0 0 0", point(61, mid), "A61 61 0 0 0", point(61, start), "Z"
  ].join(" ");
}
