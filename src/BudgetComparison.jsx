import {budgetOwner} from "./expense-allocation.js";
import React, {useState} from "react";
import {ChevronDown} from "lucide-react";
import {Ledger} from "./Dashboard";
import {money} from "./data";
import "./BudgetComparison.css";

const labels = {
  unplanned: "Unplanned", over: "Over budget", full: "Fully used",
  near: "Near limit", within: "Within budget",
};
const amount = paise => money(paise / 100);

export default function BudgetComparison({initialCategory = "", groups, rows, who, members, edit, canEdit}) {
  const [expanded, setExpanded] = useState(initialCategory.trim().toLowerCase() || null);
  const [limit, setLimit] = useState(8);
  if (!groups.length) return <div className="empty"><b>No matching categories</b></div>;

  return (
    <div className="comparison-list">
      {groups.map(group => {
        const key = group.name.trim().toLowerCase();
        const open = expanded === key;
        const entries = open ? rows.filter(row => row.kind !== "income" &&
          (who === "all" || budgetOwner(row) === who) &&
          row.category.trim().toLowerCase() === key) : [];
        const remaining = group.plan - group.spent;
        const used = group.plan ? group.spent / group.plan * 100 : 0;
        return <section className="category-comparison" key={key} data-status={group.status}>
          <button type="button" className="comparison-toggle" aria-expanded={open} onClick={() => {
            setExpanded(open ? null : key);
            setLimit(8);
          }}>
            <span className="comparison-category"><strong>{group.name}</strong>
              <span className="budget-status">{labels[group.status]}</span>
            </span>
            <span className="comparison-numbers">
              <span><small>Planned</small><b>{amount(group.plan)}</b></span>
              <span><small>Spent</small><b>{amount(group.spent)}</b></span>
              <span><small>{remaining < 0 ? "Over by" : "Remaining"}</small><b>{amount(Math.abs(remaining))}</b></span>
            </span>
            <ChevronDown className="comparison-chevron" size={18} aria-hidden="true"/>
            {group.plan > 0 && <span className="comparison-meter" aria-hidden="true">
              <span style={{width: Math.min(used, 100) + "%"}}/>
            </span>}
          </button>
          {open && <div className="comparison-detail">
            <div className="comparison-detail-heading">{entries.length} {entries.length === 1 ? "entry" : "entries"}
              {group.plan > 0 && <span>{Number(used.toFixed(1))}% of budget used</span>}
            </div>
            <Ledger {...{members, edit, canEdit}} rows={entries.slice(0, limit)}/>
            {entries.length > limit && <button className="btn sm" onClick={() => setLimit(limit + 8)}>Show more entries</button>}
          </div>}
        </section>;
      })}
    </div>
  );
}
