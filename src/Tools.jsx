import {PaymentField,Picks,ExtraTools} from "./EntryExtras";
import {paymentInfo,annotate} from "./finance-core";
import {SharingField, AllocationPicker} from "./ExpenseAllocation";
import {ExpenseDate} from "./Calendar";
import {ledgerResults} from "./ledger-view.js";
import {allocationKey, budgetOwner} from "./expense-allocation";
import BudgetComparison from "./BudgetComparison";
import {budgetWatch} from "./money-tools-core";
import React, { useState, useRef, useMemo } from "react";
import {
  Trash2,
  FileText,
  FileSpreadsheet,
  Download,
  UploadCloud,
  ChevronLeft,
  ChevronRight,
  Search,
  Copy,
  UserRoundPlus,
  KeyRound,
  Pencil,
} from "lucide-react";
import {
  types,
  kinds,
  money,
  entryOwnerName,
  today,
  uid,
  total,
  monthLabel,
  slim,
  sameRecord,
} from "./data";
import { Avatar, Ledger } from "./Dashboard";
import { scheduleEnd } from "./recurrence";

import {
  downloadSample,
  exportCSV,
  parseImport,
  downloadPDF,
  MAX_CSV_BYTES,
} from "./reports";

const validMonth = /^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/;

export {default as Modal} from "./Modal";

export function EntryForm({
  currencyChoices,
  date, preset, docs, deviceMode, duplicate, initialConfirm,
  entry,
  month,
  master,
  me,
  members,
  initialKind,
  rows,
  save,
  remove,
  readonly,
  cancel,
}) {
  const existing=paymentInfo((entry||preset)?.notes);
  const [method,setMethod]=useState(existing.method);
  const [tags,setTags]=useState("");
  const previousEnd = entry?._series ? scheduleEnd(entry._series, month) : "";
  const [endMonth, setEndMonth] = useState(previousEnd);
  const [r, setR] = useState(() =>
      entry
        ? { ...entry, notes:existing.text }
        : {
            id: uid(),
            date: today().startsWith(month) ? today() : month + "-01",
            category: "",
            type: initialKind === "income" ? "Salary" : "Family Expense",
            kind: master ? initialKind : "expense",
            member_id: me.id,
            amount: "",
            notes: "",
            ...(date?{date}:{}),
            ...(preset?{category:preset.category,type:preset.type,amount:preset.amount,notes:existing.text,
                member_id:master && members.some(m=>m.id===preset.member_id)?preset.member_id:me.id,is_shared:!!preset.is_shared}:{}),
          },
    ),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState(""),
    [confirm, setConfirm] = useState(Boolean(initialConfirm)),
    [scope, setScope] = useState("once");
  const [selectedBudget,setSelectedBudget] = useState(() => entry?.kind === "expense" ? allocationKey(entry) : "");
  function chooseBudget(budget) {
    setSelectedBudget(budget?.key || "");
    if (!budget) return;
    const shared=budget.owner==="shared";
    if(shared||budget.owner!==me.id)setMethod("");
    setR({...r,category:budget.category,type:budget.type,is_shared:shared,member_id:shared ? r.member_id || me.id : budget.owner});
  }
  const recurring = Boolean(entry?._series);
  const canRepeat = master || (r.kind === "expense" && r.member_id === me.id);
  const sameAssignment =
    !entry || (entry.kind === r.kind && entry.member_id === r.member_id && Boolean(entry.is_shared)===Boolean(r.is_shared));
  const assignmentLocked = recurring || (entry && scope === "future");
  const period = monthLabel(month);
  const actionScope = canRepeat && (!confirm || recurring) ? scope : "once";
  const set = (k,v) => {
    if (["category","type","is_shared","member_id"].includes(k)) setSelectedBudget("");
    setR({...r,[k]:v});
  };
  async function submit(e) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (confirm) {
        await remove(entry, actionScope);
        return;
      }
      if (!r.category.trim()) throw Error("Enter a category name.");
      if (
        actionScope === "future" &&
        endMonth &&
        (!validMonth.test(endMonth) || endMonth < month)
      ) {
        throw Error(`Choose an end month in ${period} or later.`);
      }
      if(r.receipt&&r.kind!=="expense") throw Error("Open Expense and remove the receipt before changing the entry type.");
      if(r.receipt&&actionScope==="future") throw Error("Remove the attached receipt before repeating an entry.");
      await save(
        {
          ...slim(r),
          ...(deviceMode?{receipt:r.receipt}:{}),
          category: r.category.trim(),
          amount: Number(r.amount),
          notes: annotate([r.notes.trim(),[...new Set(tags.split(/[,\s]+/).map(t=>t.replace(/^#+/,"")).filter(Boolean))].map(t=>"#"+t).join(" ")].filter(Boolean).join("\n"),r.kind==="expense"?method:""),
        },
        entry,
        actionScope,
        actionScope === "future" ? endMonth || null : undefined,
      );
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="formcontent v-entry" onSubmit={submit}>
      <div className="eyebrow">{monthLabel(month)}</div>
      <h2>
        {confirm
          ? "Remove this entry?"
          : readonly
            ? "Entry details"
            : entry
              ? "Edit entry"
              : "Add an entry"}
      </h2>
      {confirm ? (
        <p>
          {recurring
            ? actionScope === "future"
              ? `Stop ${entry.category} from ${period} onward? Earlier months keep their entries.`
              : `Skip ${entry.category} in ${period}? Other months keep their existing schedule.`
            : `Remove ${entry.category} (${money(entry.amount)}) from ${period}?`}
        </p>
      ) : (
        <fieldset disabled={readonly || busy}>
          <div className="seg entryseg">
            {(assignmentLocked || !master
              ? [entry?.kind || "expense"]
              : ["expense", "plan", "income"]
            ).map((k) => (
              <button
                type="button"
                key={k}
                className={r.kind === k ? "active" : ""}
                aria-pressed={r.kind === k}
                onClick={() => {
                  setSelectedBudget("");
                  setR({
                    ...r,
                    kind: k, is_shared:k==="expense" && Boolean(r.is_shared),
                    type:
                      k === "income"
                        ? "Salary"
                        : r.type === "Salary"
                          ? "Family Expense"
                          : r.type,
                    member_id:
                      k !== "plan" && !r.member_id ? me.id : r.member_id,
                  });
                }}
              >
                {kinds[k]}
              </button>
            ))}
          </div>
          <div className="formgrid v-amount">
            <label>
              Amount (₹)
              <input
                type="number" inputMode="decimal" autoFocus={!entry}
                step=".01"
                min="0"
                max="999999999.99"
                required
                placeholder="0.00"
                value={r.amount}
                onChange={(e) => set("amount", e.target.value)}
              />
            </label>
            <ExpenseDate month={month} value={r.date} onChange={date=>set("date",date)}/>
          </div>
          {!readonly&&r.kind==="expense"&&<Picks rows={rows} me={me} selected={r.category} choose={(category,type)=>{setSelectedBudget("");setR({...r,category,type})}}/>}
          {r.kind==="expense" && <>
            <SharingField shared={r.is_shared} onChange={value=>{set("is_shared",value);setMethod("")}} disabled={assignmentLocked}/>
            {!readonly && <AllocationPicker rows={rows} month={month} members={members} me={me} allowOtherMembers={master}
              lockedOwner={assignmentLocked ? budgetOwner(r) : null} selected={selectedBudget} onSelect={chooseBudget} amount={r.amount} original={entry}/>}
          </>}
          <label>
            Category
            <input
              list="category-list"
              placeholder={
                r.kind === "income" ? "e.g. Salary" : "e.g. Groceries"
              }
              required
              maxLength={100}
              value={r.category}
              onChange={(e) => {
                setSelectedBudget("");
                const val = e.target.value,
                  match = rows.find(
                    (x) => x.category.toLowerCase() === val.toLowerCase(),
                  );
                setR({ ...r, category: val, type: match?.type || r.type });
              }}
            />
          </label>
          <datalist id="category-list">
            {[...new Set(rows.map((r) => r.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
          <div className="formgrid">
            <label>
              Budget type
              <select
                value={r.type}
                onChange={(e) => set("type", e.target.value)}
              >
                {[...new Set([...types, r.type])].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              {r.kind==="expense" ? "Paid by" : "Member"}
              <select
                value={r.member_id || ""}
                disabled={assignmentLocked || !master}
                onChange={(e) => {setMethod("");set("member_id", e.target.value || null)}}
              >
                {(r.kind === "plan" || !r.member_id) && (
                  <option value="">Shared</option>
                )}
                {r.member_id && !members.some(m=>m.id===r.member_id) && <option value={r.member_id}>Family member</option>}
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {r.kind==="expense"&&<PaymentField docs={master&&r.member_id===me.id?docs:[]} owner={me.id} rows={rows} shared={r.is_shared} method={method} setMethod={setMethod}/>}
          {r.kind==="expense"&&!readonly&&<ExtraTools preferred={currencyChoices} device={deviceMode} allowed={!recurring&&scope==="once"} receipt={r.receipt}
            apply={(patch,note)=>{if(patch.category)setSelectedBudget("");setR(prev=>({...prev,...patch,...(note?{notes:[prev.notes,note].filter(Boolean).join("\n")}:{})}))}}/>}
          {!readonly&&<label>Add tags<input value={tags} maxLength={100} placeholder="travel, work, weekend" onChange={e=>setTags(e.target.value)}/><small>Tags are saved as searchable hashtags in Remarks.</small></label>}
          <label>
            Remarks
            <textarea
              maxLength={2000}
              rows={3}
              value={r.notes}
              placeholder="Add a note (optional)"
              onChange={(e) => set("notes", e.target.value)}
            />
          </label>
        </fieldset>
      )}
      {recurring && readonly && (
        <p className="fieldnote">
          {previousEnd
            ? `Repeats monthly through ${monthLabel(previousEnd)}.`
            : "Repeats monthly with no end month."}
        </p>
      )}
      {!readonly && canRepeat && (!confirm || recurring) && (
        <div>
          {recurring ? (
            <label>
              {confirm ? "Remove from" : "Apply changes to"}
              <select
                value={scope}
                disabled={busy}
                onChange={(e) => setScope(e.target.value)}
              >
                <option value="once">This month only</option>
                <option value="future">This and future months</option>
              </select>
            </label>
          ) : (
            <div
              className="seg entryseg"
              role="group"
              aria-label="Entry frequency"
            >
              {[
                ["once", "One time"],
                ["future", "Repeat monthly"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={scope === value ? "active" : ""}
                  aria-pressed={scope === value}
                  disabled={busy || (value === "future" && !sameAssignment)}
                  type="button"
                  onClick={() => setScope(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {!confirm && scope === "future" && (
            <label>
              End month (optional)
              <input
                type="month"
                min={month}
                max="9999-12"
                value={endMonth}
                disabled={busy}
                onChange={(e) => setEndMonth(e.target.value)}
              />
            </label>
          )}
          {!confirm && (
            <p className="fieldnote" aria-live="polite">
              {scope === "future"
                ? (endMonth && validMonth.test(endMonth)
                    ? `Includes every month from ${period} through ${monthLabel(endMonth)}.`
                    : `Repeats every month from ${period} until stopped.`) +
                  (r.kind === "expense"
                    ? " Each occurrence counts as spending."
                    : "") +
                  " Shorter months use their last day when needed."
                : recurring
                  ? `This change applies only to ${period}.` +
                    (previousEnd
                      ? ` The schedule ends in ${monthLabel(previousEnd)}.`
                      : " The schedule continues monthly.")
                  : !sameAssignment
                    ? "Save the new member or entry type before starting a monthly schedule."
                    : `Appears only in ${period}.`}
            </p>
          )}
        </div>
      )}
      {err && (
        <div role="alert" className="feedback bad">
          {err}
        </div>
      )}
      {entry && !readonly && !confirm && duplicate && <button type="button" className="textlink v-repeat" disabled={busy} onClick={()=>duplicate(entry)}><Copy size={15}/>Repeat as a new entry</button>}
      <div className="formbuttons">
        {entry && !readonly && !confirm && (
          <button
            type="button"
            className="textlink red left"
            disabled={busy}
            onClick={() => {
              setErr("");
              setScope("once");
              setConfirm(true);
            }}
          >
            <Trash2 size={15} />
            Delete
          </button>
        )}
        <button type="button" className="btn" disabled={busy} onClick={cancel}>
          {readonly ? "Close" : "Cancel"}
        </button>
        {!readonly && (
          <button
            className={"btn " + (confirm ? "danger" : "purple")}
            disabled={busy}
          >
            {busy
              ? "Saving…"
              : confirm
                ? recurring
                  ? scope === "future"
                    ? "Stop repeating"
                    : "Skip this month"
                  : "Delete entry"
                : "Save entry"}
          </button>
        )}
      </div>
    </form>
  );
}
export function PersonForm({
  member,
  save,
  cancel,
  live,
  browserOnly = false,
  privateFamily = false,
  intent,
}) {
  const inviting =
    !privateFamily && intent === "invite" && live && member && !member.user_id;
  const maySetPassword = privateFamily && member?.role !== "master";
  const resetting = maySetPassword && member && intent === "password";
  const passwordRequired = maySetPassword && (!member || resetting);
  const [password, setPassword] = useState("");
  const [name, setName] = useState(member?.name || ""),
    [email, setEmail] = useState(member?.email || ""),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  return (
    <form
      className="formcontent"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr("");
        setBusy(true);
        try {
          if (!name.trim()) throw Error("Enter a name.");
          if (
            maySetPassword &&
            (passwordRequired || password) &&
            (password.length < 12 || password.length > 128)
          ) {
            throw Error("Enter a temporary password of 12 to 128 characters.");
          }
          await save(
            {
              name: name.trim(),
              email: privateFamily
                ? member?.email || null
                : email.trim().toLowerCase() || null,
            },
            member,
            intent,
            maySetPassword && password ? password : undefined,
          );
          setPassword("");
        } catch (e) {
          setErr(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="section-icon lilac">
        <UserRoundPlus />
      </div>
      <h2>
        {resetting
          ? `Reset password for ${member.name}`
          : inviting
            ? `Invite ${member.name}`
            : member
              ? "Edit family member"
              : "Add a family member"}
      </h2>
      <label>
        {privateFamily ? "Sign-in name" : "Display name"}
        <input
          required
          readOnly={Boolean(resetting)}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {privateFamily ? (
        <>
          {maySetPassword && (
            <label>
              {passwordRequired
                ? "Temporary password"
                : "New temporary password (optional)"}
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required={Boolean(passwordRequired)}
                autoFocus={Boolean(resetting)}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <p className="fieldnote">
            {!maySetPassword
              ? "A name change also changes your sign-in name."
              : resetting || password
                ? "This signs the member out. They have 30 minutes to sign in once and choose a new password."
                : member
                  ? "Leave the password blank to keep the current sign-in. Changing the name also changes the sign-in name."
                  : "Use 12 to 128 characters. Share it privately. The member has 30 minutes to sign in once and choose a new password."}
          </p>
        </>
      ) : browserOnly ? (
        <p className="fieldnote">Use this profile to assign income, budgets and expenses in this browser.</p>
      ) : (
        <>
          <label>
            {member?.user_id
              ? "Account email"
              : inviting
                ? "Invitation email"
                : "Invitation email (optional)"}
            <input
              type="email"
              autoFocus={Boolean(inviting)}
              required={Boolean(inviting)}
              disabled={!!member?.user_id || !live}
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <p className="fieldnote">
            {live
              ? member?.user_id
                ? "The account holder manages their sign-in email."
                : "Save the invitation email, then copy the invitation from the Family page. The member can join after verifying that email."
              : "Connect Supabase to invite members to sign in."}
          </p>
        </>
      )}
      {err && (
        <div className="feedback bad" role="alert">
          {err}
        </div>
      )}
      <div className="formbuttons">
        <button className="btn" type="button" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button className="btn purple" disabled={busy}>
          {busy
            ? "Saving…"
            : resetting
              ? "Reset password"
              : inviting
                ? "Save invitation"
                : "Save member"}
        </button>
      </div>
    </form>
  );
}
export function Tracker({
  rows, members, budget, edit, canEdit, copy, incomplete, initialWatchFor, initialCategory = "", master, month,
}) {
  const [comparison, setComparison] = useState(Boolean(initialWatchFor));
  const [attentionOnly, setAttentionOnly] = useState(Boolean(initialWatchFor));
  const [q, setQ] = useState(initialCategory), [kind, setKind] = useState("all");
  const [who, setWho] = useState(initialWatchFor || "all"), [page, setPage] = useState(0);
  const [sharing, setSharing] = useState("all");
  const [sort, setSort] = useState("newest"), [rangeOpen, setRangeOpen] = useState(false);
  const [minimum, setMinimum] = useState(""), [maximum, setMaximum] = useState("");
  const filtered = Boolean(q || who !== "all" || kind !== "all" || sharing !== "all" || minimum || maximum);
  function clearFilters() {
    setQ(""); setWho("all"); setKind("all"); setSharing("all"); setMinimum(""); setMaximum(""); setPage(0);
  }
  const {entries:visible, totals, error:rangeError} = useMemo(() => ledgerResults(comparison ? [] : rows, {
    query:q, who, scope:sharing, kind:budget ? "plan" : kind, sort, minimum, maximum, ownerLabel:row => entryOwnerName(members,row),
  }), [rows, comparison, members, q, who, sharing, kind, budget, sort, minimum, maximum]);
  const groups = useMemo(() => {
    if (!comparison) return [];
    const matched = budgetWatch(rows, who, q);
    return initialCategory && q === initialCategory
      ? matched.filter(g => g.name.trim().toLowerCase() === q.trim().toLowerCase()) : matched;
  }, [comparison, rows, who, q, initialCategory]);
  const attention = groups.filter(group => group.status !== "within");
  const displayed = attentionOnly ? attention : groups;
  const end = Math.max(0, Math.ceil(visible.length / 12) - 1),
    p = Math.min(page, end);
  return (
    <section className="panel ledgerpanel">
      <div className="cardtitle">
        <div>
          <div className="eyebrow">
            {budget ? "Allocations" : "Monthly activity"}
          </div>
          <h2>
            {comparison ? "Budget watch" : budget ? "Budget categories" : "Entry ledger"}{" "}
            <span className="counter">{comparison ? displayed.length : visible.length}</span>
          </h2>
        </div>
        {budget && master && (
          <button className="btn sm" onClick={copy}>
            <Copy size={15} />
            Copy previous month
          </button>
        )}
      </div>
      <div className="filters">
        {budget && (
          <div className="seg mini">
            <button
              aria-pressed={!comparison}
              className={!comparison ? "active" : ""}
              onClick={() => setComparison(false)}
            >
              Plan entries
            </button>
            <button
              aria-pressed={comparison}
              className={comparison ? "active" : ""}
              onClick={() => setComparison(true)}
            >
              Plan vs. spent
            </button>
          </div>
        )}
        <label className="search">
          <Search size={16} />
          <input
            placeholder={comparison ? "Search categories" : "Search entries"}
            aria-label={comparison ? "Search categories" : "Search entries"}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </label>
        {!budget && (
          <select
            aria-label="Filter by entry type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All entry types</option>
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Filter by member"
          value={who}
          onChange={(e) => {
            setWho(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All members</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
          {budget && <option value="shared">Shared</option>}
        </select>
        {!budget && <select aria-label="Filter by sharing" value={sharing} onChange={event => {setSharing(event.target.value);setPage(0);}}>
          <option value="all">All scopes</option><option value="shared">Shared household</option><option value="personal">Individual</option>
        </select>}
      </div>
      {!budget && <>
        <div className="ledger-refine">
          <label>Sort by <select value={sort} onChange={event => {setSort(event.target.value);setPage(0);}}>
            <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option><option value="lowest">Lowest amount</option>
          </select></label>
          <button type="button" className="btn sm" aria-expanded={rangeOpen} onClick={() => setRangeOpen(!rangeOpen)}>Amount range{!rangeOpen && (minimum || maximum) ? " · active" : ""}</button>
          {filtered && <button type="button" className="btn sm" onClick={clearFilters}>Clear filters</button>}
          <button type="button" className="btn sm result-export" disabled={incomplete || !visible.length} onClick={() => exportCSV(visible,members,"budget-panda-tracker-"+month+".csv")}><Download size={15}/>Export results</button>
        </div>
        {rangeOpen && <div className="ledger-range">
          <label>Minimum (₹)<input inputMode="decimal" value={minimum} placeholder="0" onChange={event=>{setMinimum(event.target.value);setPage(0);}}/></label>
          <label>Maximum (₹)<input inputMode="decimal" value={maximum} placeholder="No limit" onChange={event=>{setMaximum(event.target.value);setPage(0);}}/></label>
        </div>}
        {rangeError && <p role="alert" className="range-error">{rangeError}</p>}
        {visible.length > 0 && <dl className="result-totals" aria-label="Totals for matching entries">
          {[["expense","Spending"],["income","Income"],["plan","Budget"]].filter(([id]) => kind === "all" || id === kind).map(([id,label]) =>
            <div key={id}><dt>{label}</dt><dd>{money(totals[id]/100)}</dd></div>)}
        </dl>}
      </>}
      {comparison ? (
        <>
          <div className="comparison-filters">
            <div className="seg mini" role="group" aria-label="Budget status">
              <button aria-pressed={!attentionOnly} className={!attentionOnly ? "active" : ""} onClick={() => setAttentionOnly(false)}>All categories ({groups.length})</button>
              <button aria-pressed={attentionOnly} className={attentionOnly ? "active" : ""} onClick={() => setAttentionOnly(true)}>Needs attention ({attention.length})</button>
            </div>
          </div>
          {attentionOnly && !attention.length
            ? <div className="empty"><b>{groups.length ? "No categories need attention" : "No matching categories"}</b>
                <p>{groups.length ? "Each category is below 90% of its plan." : "Check the selected month, member or search."}</p></div>
            : <BudgetComparison initialCategory={initialCategory} groups={displayed} {...{rows, who, members, edit, canEdit}}/>}
        </>
      ) : (
        <>
          {!visible.length && !budget && (filtered || rangeError) ? <div className="empty"><b>{rangeError ? "Check the amount range" : "No matching entries"}</b>{!rangeError && <p>Try changing the search or clearing the filters.</p>}</div> : <Ledger
            rows={visible.slice(p * 12, (p + 1) * 12)}
            members={members}
            edit={edit}
            canEdit={canEdit}
          />}
          <div className="pager">
            <span>
              {visible.length ? p * 12 + 1 : 0}–
              {Math.min(visible.length, (p + 1) * 12)} of {visible.length}{" "}
              entries
            </span>
            <div>
              <button
                className="iconbtn bordered"
                disabled={!p}
                aria-label="Previous page"
                onClick={() => setPage(p - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="iconbtn bordered"
                disabled={p >= end}
                aria-label="Next page"
                onClick={() => setPage(p + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
export function Family({
  family,
  members,
  rows,
  master,
  live,
  browserOnly = false,
  privateFamily = false,
  edit,
  remove,
}) {
  const [copiedFor, setCopiedFor] = useState(null);
  const [inviteFallback, setInviteFallback] = useState(null);
  async function copyInvitation(member) {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set("workspace", "cloud");
    const invitation = `Join ${family.name} on Budget-Panda: ${url}\nSign in with ${member.email}, verify your email, and choose Join a family. Use family ID ${family.id}.`;
    setCopiedFor(null);
    setInviteFallback(null);
    try {
      await navigator.clipboard.writeText(invitation);
      setCopiedFor(member.id);
    } catch {
      setInviteFallback({ id: member.id, text: invitation });
    }
  }
  return (
    <div className="familygrid">
      {members.map((m, i) => {
        const own = rows.filter((r) => r.member_id === m.id);
        return (
          <section key={m.id} className="panel person">
            <div className="row">
              <Avatar name={m.name} index={i} />
              <span
                className={
                  "badge " + (m.role === "master" ? "plan" : "expense")
                }
              >
                {m.role === "master" ? (browserOnly ? "Budget owner" : "Family master") : "Member"}
              </span>
            </div>
            <h2>{m.name}</h2>
            {!privateFamily && !browserOnly && <p>{m.email || "No email added"}</p>}
            <small className="muted">
              {privateFamily
                ? "Signs in with this name"
                : !live
                  ? "Device profile"
                  : m.user_id
                    ? "Account linked"
                    : m.email
                      ? "Invitation ready"
                      : "Profile only"}
            </small>
            <dl>
              {["income", "plan", "expense"].map((k) => (
                <div key={k}>
                  <dt>{kinds[k]}</dt>
                  <dd>{money(total(own, k))}</dd>
                </div>
              ))}
            </dl>
            {master && (
              <div className="reportactions">
                <button
                  className="btn sm"
                  onClick={() => edit(m)}
                  aria-label={"Edit " + m.name}
                >
                  <Pencil size={14} /> Edit profile
                </button>
                {(live || browserOnly) && m.role !== "master" && <button className="textlink removal-link" onClick={()=>remove(m)} aria-label={"Remove "+m.name+" from the family"}><Trash2 size={14}/> Remove member</button>}
                {privateFamily && m.role !== "master" && (
                  <button
                    className="textlink"
                    onClick={() => edit(m, "password")}
                    aria-label={"Reset password for " + m.name}
                  >
                    <KeyRound size={14} /> Reset password
                  </button>
                )}
                {!privateFamily &&
                  live &&
                  !m.user_id &&
                  (m.email ? (
                    <button
                      className="textlink"
                      onClick={() => copyInvitation(m)}
                      aria-label={"Copy invitation for " + m.name}
                    >
                      <Copy size={14} />{" "}
                      {copiedFor === m.id
                        ? "Invitation copied"
                        : "Copy invitation"}
                    </button>
                  ) : (
                    <button
                      className="textlink"
                      onClick={() => edit(m, "invite")}
                      aria-label={"Invite " + m.name}
                    >
                      <UserRoundPlus size={14} /> Invite
                    </button>
                  ))}
              </div>
            )}
            {master && inviteFallback?.id === m.id && (
              <label>
                Copy this invitation
                <textarea
                  readOnly
                  aria-label="Invitation text"
                  rows={4}
                  value={inviteFallback.text}
                  onFocus={(event) => event.target.select()}
                />
              </label>
            )}
          </section>
        );
      })}
    </div>
  );
}
export function Reports({
  organizerError,
  month,
  rows,
  members,
  me,
  master,
  family,
  importRows,
  notice,
}) {
  const input = useRef(null);
  const [preview, setPreview] = useState(null),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(fn) {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  const previewRows = (records, name) => {
    if (records.length > 2000) throw Error("Use up to 2,000 rows per import.");
    if (!master) {
      const existing = new Map(rows.map(row => [row.id,row]));
      for (const row of records) {
        if (row.kind === "expense" && row.member_id === me.id) continue;
        const prior = existing.get(row.id);
        if (!prior || !sameRecord(row, prior))
          throw Error("Members can import their own expenses. Shared and read-only entries must match the current ledger.");
      }
    }
    setPreview({ records, name });
  };
  async function file(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setPreview(null);
    await run(async () => {
      if (f.size > MAX_CSV_BYTES)
        throw Error("Choose a CSV file of 5 MiB or less.");
      previewRows(await parseImport(await f.text(), members, month, rows), f.name);
    });
  }
  return (
    <>
      <div className="reportgrid">
        <section className="panel toolcard">
          <span className="section-icon lilac">
            <UploadCloud />
          </span>
          <h2>Import records</h2>
          <p>
            Upload a CSV and review its rows before adding them to the ledger.
          </p>
          <div className="reportactions">
            <button
              className="btn purple"
              disabled={busy || !!organizerError}
              onClick={() => input.current.click()}
            >
              <UploadCloud size={16} />
              Choose CSV
            </button>
            <button
              className="textlink"
              onClick={() => downloadSample(month, me, master)}
            >
              <Download size={14} />
              Sample CSV
            </button>
            <input
              hidden
              ref={input}
              type="file"
              accept=".csv,text/csv"
              onChange={file}
            />
          </div>
        </section>
        <section className="panel toolcard">
          <span className="section-icon mint">
            <FileSpreadsheet />
          </span>
          <h2>Export data</h2>
          <p>
            Download this month’s visible income, budget and expense entries as
            a reusable CSV.
          </p>
          <button
            className="btn"
            disabled={!!organizerError || !rows.length}
            onClick={() => exportCSV(rows, members, "hearth-" + month + ".csv")}
          >
            <Download size={15} />
            Export CSV
          </button>
        </section>
        <section className="panel toolcard">
          <span className="section-icon peach">
            <FileText />
          </span>
          <h2>Monthly report</h2>
          <p>
            Save a PDF with monthly totals, member summaries and an itemized
            transaction list. {!master && "The member report includes your entries and shared household entries."}
          </p>
          <button
            className="btn"
            disabled={busy || !!organizerError}
            onClick={() =>
              run(async () => {
                await downloadPDF({ family, month, rows, members, memberView: !master });
                notice("PDF report downloaded");
              })
            }
          >
            <Download size={15} />
            Download PDF
          </button>
        </section>
      </div>
      {err && (
        <div className="feedback bad" role="alert">
          {err}
        </div>
      )}
      {preview && (
        <section className="panel ledgerpanel">
          <div className="cardtitle">
            <div>
              <div className="eyebrow">Import preview</div>
              <h2>{preview.name}</h2>
              <p>
                {preview.records.length} rows ·{" "}
                {Array.from(
                  new Set(preview.records.map((r) => r.date.slice(0, 7))),
                )
                  .sort()
                  .join(", ")}{" "}
                · showing first 10
              </p>
            </div>
          </div>
          <div className="tablescroll">
            <table>
              <thead>
                <tr>
                  {["Date", "Kind", "Category", "Member", "Amount"].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.records.slice(0, 10).map((r, i) => (
                  <tr key={i}>
                    <td>{r.date}</td>
                    <td>{kinds[r.kind]}</td>
                    <td>{r.category}</td>
                    <td>{entryOwnerName(members, r)}</td>
                    <td>{money(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="formbuttons pad">
            <button
              className="btn"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              Cancel
            </button>
            <button
              className="btn purple"
              disabled={busy || !!organizerError}
              onClick={() =>
                run(async () => {
                  const result = await importRows(preview.records);
                  setPreview(null);
                  notice(
                    result.inserted +
                      " imported · " +
                      result.skipped +
                      " already present",
                  );
                })
              }
            >
              {busy ? "Importing…" : "Confirm import"}
            </button>
          </div>
        </section>
      )}
      <section className="panel guide">
        <h2>CSV format</h2>
        <p>
          Use the sample columns below. Dates use YYYY-MM-DD and amounts are in
          rupees. Member names must match the Family page.
        </p>
        <div className="chips">
          {[
            "date",
            "kind",
            "category",
            "type",
            "member",
            "amount",
            "notes",
            "id",
          ].map((c) => (
            <code key={c}>{c}</code>
          ))}
        </div>
        <p>
          Each CSV row represents one dated entry. A recurring entry exports its
          amount for the selected month. To continue its schedule after a
          transfer, edit the imported entry and select Repeat monthly. Repeat
          imports skip entries whose IDs and details already match.
        </p>
      </section>
    </>
  );
}
