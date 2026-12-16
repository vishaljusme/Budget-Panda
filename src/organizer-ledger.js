// Only household members' shares enter the household spending total.
export async function organizerRows(docs, month, family, stableId) {
  const rows = [];
  for (const {id,body} of docs) {
    const append = (key, member, date, category, amount, type, notes) => {
      if (typeof date !== "string" || (month !== null && !date.startsWith(month+"-")) || !member || !Number.isFinite(amount) || amount<=0) return;
      rows.push(stableId("organizer|"+family+"|"+id+"|"+key).then(rid=>({
        id:rid,family_id:family,member_id:member,date,category,kind:"expense",type,amount,notes,
        _organizer:body.kind==="trip"?"Groups":"Upcoming"
      })));
    };
    if (body.kind==="bill" && body.paid) append("payment",body.member_id,body.date,body.name,body.amount,"Family Expense","Paid bill");
    if (body.kind==="trip" && Array.isArray(body.expenses) && Array.isArray(body.participants)) {
      for (const expense of body.expenses) for (const p of body.participants)
        append(expense.id+"|"+p.id,p.member_id,expense.date,expense.category,expense.shares?.[p.id]/100,body.group_type && body.group_type!=="Trip"?"Family Expense":"Travel",body.name);
    }
  }
  return Promise.all(rows);
}

// A local or synced import can contain an old copy of the same derived entry.
export function mergeOrganizerRows(records, derived) {
  const ids = new Set(derived.map(row => row.id));
  return [...records.filter(row => !ids.has(row.id)), ...derived];
}

// A corrected bill or trip share keeps its ID even when it moves to another month.
export async function organizerImportIndex(docs, family, stableId) {
  const rows = await organizerRows(docs, null, family, stableId);
  return new Map(rows.map(row => [row.id, row]));
}
