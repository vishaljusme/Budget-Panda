import React, {useMemo} from "react";
import {money, memberName} from "./data";
import {allocationImpact, monthlyAllocations} from "./expense-allocation";

export function SharingField({shared, onChange, disabled}) {
  return <label>Expense for
    <select value={shared ? "shared" : "personal"} disabled={disabled} onChange={event=>onChange(event.target.value==="shared")}>
      <option value="personal">Personal</option><option value="shared">Shared household</option>
    </select>
    {shared && <small className="allocation-help">Family members can see this expense and its remarks.</small>}
  </label>;
}

export function AllocationPicker({rows, month, members, me, allowOtherMembers, lockedOwner, selected, onSelect, amount, original}) {
  const budgets=useMemo(()=>monthlyAllocations(rows,month),[rows,month]);
  const options=budgets.filter(b=>(allowOtherMembers || b.owner==="shared" || b.owner===me.id) &&
    (!lockedOwner || lockedOwner===b.owner));
  const selectedBudget=options.find(b=>b.key===selected);
  const impact = allocationImpact(selectedBudget, amount, original, month);
  return <div className="allocation-field"><label>Allocated budget
    <select value={selectedBudget?.key || ""} onChange={event=>onSelect(options.find(b=>b.key===event.target.value))}>
      <option value="">Enter a category manually</option>
      {options.map(b=>{
        const remaining=b.allocated-b.spent;
        const owner=b.owner==="shared" ? "Shared" : memberName(members,b.owner);
        return <option key={b.key} value={b.key}>{b.category} · {b.type} · {owner} · {money(Math.abs(remaining)/100)} {remaining<0?"over":"left"}</option>;
      })}
    </select>
    {selectedBudget ? <small className="allocation-help">{money(selectedBudget.spent/100)} spent of {money(selectedBudget.allocated/100)} allocated this month.</small> :
      !options.length && <small className="allocation-help">No matching budget allocated this month.</small>}
  </label>
    {impact && <div className="allocation-impact" data-over={impact.remaining < 0 || undefined} role="status">
      <span>After saving this month</span>
      <strong>{money(Math.abs(impact.remaining) / 100)} {impact.remaining < 0 ? "over budget" : "left"}</strong>
      <div className="impact-meter" aria-hidden="true"><i style={{width:(impact.allocated ? Math.min(100, impact.spent / impact.allocated * 100) : 100) + "%"}}/></div>
    </div>}
  </div>;
}
