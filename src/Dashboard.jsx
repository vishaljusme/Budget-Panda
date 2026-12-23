import {PlanPulse,SpendingCalendar,WidgetBoard} from "./Planning";
import {GoalWidget} from "./Portfolio";
import Lumen from "./Lumen";
import React, { useId, useMemo, useState } from "react";
import {
  Wallet, Pencil, Eye, ChartSpline, List, Activity, Gauge,
  Coins,
  ReceiptText,
  ArrowUpRight, ArrowDownLeft, ArrowRight, CalendarClock,
  ShoppingBasket,
  GraduationCap,
  Landmark,
  Fuel,
  PiggyBank,
  Tag,
  ChartNoAxesCombined,
  UsersRound,
  Plus,
} from "lucide-react";
import "./Dashboard.css";
import Cashflow from "./Cashflow";
import Modal from "./Modal";
import {budgetBreakdown} from "./budget-breakdown.js";
import {budgetWatch} from "./money-tools-core";
import {monthlyCashflow} from "./monthly-cashflow.js";
import { money, total, entryOwnerName, kinds, monthEnd, monthLabel, today, initialMonth } from "./data";
const percent = new Intl.NumberFormat("en-IN", {maximumFractionDigits: 1});
export const palette = Array.from({ length: 8 }, (_, i) => `var(--chart-${i + 1})`);
const categoryIndex = new Map([
  ["Investment", 0], ["Savings", 1], ["Family Expense", 2], ["Debt", 3],
  ["Transport Expense", 4], ["Personal Expense", 5], ["Education", 6],
]);
export const categoryColor = (s, i = 0) =>
  palette[categoryIndex.get(s) ?? (i % palette.length)];
export const shortType = (s) =>
  ({
    "Family Expense": "Family expenses",
    "Personal Expense": "Personal",
    "Transport Expense": "Transport",
    Investment: "Investments",
  })[s] || s;
export const categoryIcon = (s) =>
  ({
    Investment: ChartNoAxesCombined,
    Savings: PiggyBank,
    Debt: Landmark,
    "Family Expense": ShoppingBasket,
    "Transport Expense": Fuel,
    Education: GraduationCap,
    Salary: Coins,
  })[s] || Tag;
export function Avatar({ name = "", index = 0 }) {
  return (
    <span aria-hidden="true" className={"avatar a" + (index % 5)}>
      {name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase() || "•"}
    </span>
  );
}
export function MemberStats({ rows, members, limit = 4 }) {
  const masterView = members.some((m) => m.role === "master");
  return members.slice(0, limit).map((m, i) => {
    const own = rows.filter((r) => r.member_id === m.id),
      income = total(own, "income"),
      shared = total(
        rows.filter((r) => r.member_id === null),
        "plan",
      ),
      planned =
        total(own, "plan") +
        (masterView
          ? (Math.floor(Math.round(shared * 100) / members.length) +
              (i < Math.round(shared * 100) % members.length ? 1 : 0)) /
            100
          : 0),
      rest = income - planned;
    return (
      <div key={m.id} className="contribution">
        <div className="row memberline">
          <Avatar name={m.name} index={i} />
          <div className="grow">
            <b>{m.name}</b>
            <small>{money(income)} income</small>
          </div>
          <div className="r">
            <b>{money(planned)}</b>
            <small>planned</small>
          </div>
        </div>
        <div className="bar">
          <i
            style={{
              width:
                Math.min(
                  100,
                  income ? (planned / income) * 100 : planned ? 100 : 0,
                ) + "%",
              background: palette[i % palette.length],
            }}
          />
        </div>
        <div className="row sub">
          <span>
            {income
              ? Math.round((planned / income) * 100) + "% of income"
              : "No income entered"}
          </span>
          <span>
            {money(Math.abs(rest))} {rest < 0 ? "over" : "left"}
          </span>
        </div>
      </div>
    );
  });
}
function WeeklyTrend({ weeks, kind }) {
  const id = useId();
  const values = weeks.map(week => week[kind]);
  const maximum = Math.max(...values, 1);
  const points = values.map((value, index) => {
    const x = 2 + index * 196 / Math.max(1, values.length - 1);
    return [x, 43 - value / maximum * 38];
  });
  const path = points.map(([x, y], i) => {
    if (!i) return "M" + x + " " + y;
    const [px,py]=points[i-1], mid=(x+px)/2;
    return "C"+mid+" "+py+" "+mid+" "+y+" "+x+" "+y;
  }).join(" ");
  const amounts = weeks.map((w, i) => w.start + "–" + w.end + ": " + money(values[i] / 100));
  return (
    <svg className="weekly-trend" viewBox="0 0 200 46" preserveAspectRatio="none" role="img" aria-labelledby={id}>
      <title id={id}>Weekly {kind === "expense" ? "spending" : "income"}. {amounts.join(", ")}</title>
      <defs><linearGradient id={id + "-fill"} x2="0" y2="1">
        <stop stopColor="currentColor" stopOpacity=".22" />
        <stop offset="1" stopColor="currentColor" stopOpacity=".025" />
      </linearGradient></defs>
      <path d={path + " L198 45 H2 Z"} fill={"url(#" + id + "-fill)"} />
      <path className="trend-line" d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"
        strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength="1" />
    </svg>
  );
}

function Summary({rows, master, weeks, toggleExpense, quickOpen, addIncome}) {
  const income = total(rows, "income");
  const spent = total(rows, "expense");
  const planned = total(rows, "plan");
  const unallocated = income - planned;
  const remaining = planned - spent;
  const usage = planned>0?Math.round(spent/planned*100):null;
  const metrics = [
    {title: "Income", amount: income, kind: "income", Icon: ArrowDownLeft,
      detail: unallocated < 0 ? "Overallocated" : "Available to allocate", value: unallocated},
    {title: "Spending", amount: spent, kind: "expense", Icon: ArrowUpRight,
      detail: remaining < 0 ? "Over budget" : "Budget remaining", value: remaining},
  ];
  return (
    <div className="summary-grid">
      <section className="balance-card">
        <div className="engraving" aria-hidden="true"><Lumen/></div>
        <div className="balance-top"><span className="balance-symbol"><Wallet size={17}/></span>
          {master ? "Household balance" : "My monthly balance"}
        </div>
        <strong className="balance-number">{money(income - spent)}</strong>
        <p>Income less recorded spending</p>
        <div className="balance-actions">
          <button className="btn" aria-expanded={quickOpen} aria-controls="overview-quick-expense" onClick={toggleExpense}>
            <Plus size={15}/>{quickOpen ? "Close quick expense" : "Quick expense"}
          </button>
          {master && <button className="btn" onClick={addIncome}>Add income</button>}
        </div>
      </section>
      {metrics.map(({title, amount, kind, Icon, detail, value}) => (
        <section key={kind} className={"metric-card " + kind}>
          <header><span className="metric-icon"><Icon size={18}/></span><h2>{title}</h2></header>
          <strong>{money(amount)}</strong>
          <WeeklyTrend weeks={weeks} kind={kind}/>
          <footer><span>{detail}</span><b>{money(Math.abs(value))}</b></footer>
        </section>
      ))}
      <section className="metric-card plan">
        <header><span className="metric-icon"><Gauge size={18}/></span><h2>Planned budget</h2></header>
        <strong>{money(planned)}</strong>
        <div className="bp-meter" aria-hidden="true">
          {Array.from({length:32},(_,i)=><i key={i} style={{"--index":i}} data-lit={!!planned&&i<Math.round(spent/planned*32)}/>)}
        </div>
        <footer><span>{usage===null?"No budget yet":remaining<0?"Over budget":"Budget used"}</span>
          <b className={remaining<0?"bp-over":undefined}>{usage===null?"—":(usage===0&&spent>0?"<1":usage)+"%"}</b></footer>
      </section>
    </div>
  );
}

const compactINR = new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",notation:"compact",maximumFractionDigits:1});
function curveData(rows, month) {
  const days = Number(monthEnd(month).slice(-2)), byDay = Array(days + 1).fill(0);
  let planned = 0, lastPosted = 0;
  for (const row of rows) {
    if (!row.date.startsWith(month)) continue;
    const paise = Math.round(row.amount * 100), day = Number(row.date.slice(-2));
    if (row.kind === "plan") planned += paise;
    if (row.kind === "expense" && day >= 1 && day <= days) {
      byDay[day] += paise;
      lastPosted = Math.max(lastPosted,day);
    }
  }
  let sum = 0;
  const cumulative = byDay.map(value => sum += value);
  const now = today(), currentMonth = now.slice(0,7);
  const elapsed = month < currentMonth ? days : month === currentMonth ? Number(now.slice(-2)) : 0;
  return { days, planned, cumulative, lastDay: Math.max(lastPosted, elapsed), max: Math.max(planned, sum, 100) };
}
function SpendingPace({rows, month}) {
  const [weekly,setWeekly] = useState(false);
  const fillId = useId();
  const {days,planned,cumulative,lastDay,max} = useMemo(() => curveData(rows,month), [rows,month]);
  const x = day => (day / days * 500).toFixed(2);
  const y = paise => (112 - paise / max * 106).toFixed(2);
  const path = "M 0 112" + cumulative.slice(1,lastDay+1).map((amount,index) => ` H ${x(index+1)} V ${y(amount)}`).join("");
  const weeks = [...new Set([7,14,21,28,days,lastDay].filter(Boolean))].sort((a,b) => a-b);
  const hasAmounts = planned > 0 || cumulative[lastDay] > 0;
  return <div className="pace-panel">
    <div className="cardtitle"><span className="pace-sub">Cumulative spending</span>
      <div className="seg mini view-switch" role="group" aria-label="Spending pace display">
        <button aria-label="Show spending chart" aria-pressed={!weekly} className={!weekly ? "active" : ""} onClick={() => setWeekly(false)}><ChartSpline size={16}/></button>
        <button aria-label="Show weekly figures" aria-pressed={weekly} className={weekly ? "active" : ""} onClick={() => setWeekly(true)}><List size={16}/></button>
      </div></div>
    {!hasAmounts ? <div className="pace-empty"><Activity size={24}/><p>Add a budget or expense to see spending pace.</p></div> :
      weekly ? <div className="pace-table"><table aria-label="Cumulative spending through each date"><thead><tr><th scope="col">Through day</th><th scope="col">Budget pace</th><th scope="col">Recorded</th></tr></thead><tbody>{weeks.map(day=><tr key={day}><td>{day}</td><td>{money(Math.round(planned*day/days)/100)}</td><td>{day <= lastDay ? money(cumulative[day]/100) : "—"}</td></tr>)}</tbody></table></div> :
      <><div className="pace-key"><span><i/>Recorded</span><span><i/>Budget pace</span></div>
        <div className="pace-figure" role="img" aria-label={`Recorded spending ${money(cumulative[lastDay]/100)} against a monthly budget of ${money(planned/100)}. The weekly figures contain the exact amounts.`}>
          <div className="pace-scale"><span>{compactINR.format(max/100)}</span><span>{compactINR.format(max/200)}</span><span>₹0</span></div>
          <div className="pace-gridplot"><svg viewBox="0 0 500 116" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--chart-1)" stopOpacity=".26"/><stop offset="1" stopColor="var(--chart-1)" stopOpacity=".02"/></linearGradient></defs>
            {[6,59,112].map(v=><path key={v} className="pace-gridline" d={`M0 ${v} H500`}/>)}
            {planned > 0 && <path className="pace-plan" d={`M0 112 L500 ${y(planned)}`}/>}
            {lastDay > 0 && <><path fill={`url(#${fillId})`} d={path+" V112 H0 Z"}/><path className="pace-line" pathLength="1" d={path}/></>}
          </svg><div className="pace-dates">{[0,7,14,21,days].map(day=><span key={day} style={{left:day/days*100+"%"}}>{day || "Start"}</span>)}</div></div>
        </div></>}
    {hasAmounts && <p className="pace-note">Budget pace spreads the monthly plan evenly across {days} days.</p>}
  </div>;
}
const entryDate = new Intl.DateTimeFormat("en-IN", {day: "numeric", month: "short"});

export function Breakdown({rows, members, month}) {
  const [mode, setMode] = useState("plan");
  const [openedType, setOpenedType] = useState(null);
  const [hoveredType, setHoveredType] = useState(null);
  const {total, slices} = useMemo(() => budgetBreakdown(rows, month, mode), [rows, month, mode]);
  const opened = slices.find(slice => slice.type === openedType);
  const highlighted = opened || slices.find(slice => slice.type === hoveredType);
  const planned = mode === "plan";

  function changeMode(value) {
    setMode(value);
    setOpenedType(null);
    setHoveredType(null);
  }

  return (
    <section className="panel breakdown">
      <div className="cardtitle">
        <h2>Budget breakdown</h2>
        <div className="seg mini" role="group" aria-label="Chart amounts">
          {["plan", "expense"].map(value => (
            <button key={value} className={mode === value ? "active" : ""}
              aria-pressed={mode === value} onClick={() => changeMode(value)}>
              {value === "plan" ? "Planned" : "Spent"}
            </button>
          ))}
        </div>
      </div>
      <div className="chartlayout">
        <div className="donut">
          <svg viewBox="0 0 200 200" role="group" aria-label={planned ? "Budget by type" : "Spending by type"}>
            <circle cx="100" cy="100" r="78" fill="none" stroke="var(--track)" strokeWidth="34" aria-hidden="true"/>
            {slices.map((slice, i) => (
              <path key={slice.type} d={slice.path} fill={categoryColor(slice.type, i)}
                className="budget-slice" role="button" tabIndex={0} aria-haspopup="dialog"
                aria-label={shortType(slice.type) + ", " + money(slice.paise / 100) + ", view entries"}
                onMouseEnter={() => setHoveredType(slice.type)} onMouseLeave={() => setHoveredType(null)}
                onFocus={() => setHoveredType(slice.type)} onBlur={() => setHoveredType(null)}
                onClick={() => setOpenedType(slice.type)}
                onKeyDown={event => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (!event.repeat) setOpenedType(slice.type);
                  }
                }}>
                <title>{shortType(slice.type)} · {money(slice.paise / 100)}</title>
              </path>
            ))}
          </svg>
          <div className="chartcenter">
            <small>{highlighted ? shortType(highlighted.type) : planned ? "Total planned" : "Total spent"}</small>
            <b>{money((highlighted?.paise ?? total) / 100)}</b>
          </div>
        </div>
        <div className="legend">
          {slices.map((slice, i) => (
            <button key={slice.type} className={highlighted?.type === slice.type ? "hover" : ""}
              aria-haspopup="dialog" onClick={() => setOpenedType(slice.type)}
              onMouseEnter={() => setHoveredType(slice.type)} onMouseLeave={() => setHoveredType(null)}
              onFocus={() => setHoveredType(slice.type)} onBlur={() => setHoveredType(null)}>
              <i style={{background: categoryColor(slice.type, i)}}/>
              <span className="allocation-name">{shortType(slice.type)}<small>{percent.format(slice.percent)}%</small></span>
              <b>{money(slice.paise / 100)}</b>
            </button>
          ))}
          {!slices.length && <p className="muted">Add a {planned ? "budget" : "spending"} entry to see the breakdown.</p>}
        </div>
      </div>
      {slices.length > 0 && <p className="pace-note">Select a slice or category to see its entries.</p>}
      {opened && <Modal title={shortType(opened.type)} className="breakdown-dialog" onClose={() => setOpenedType(null)}>
        <div className="breakdown-summary">
          <p>{monthLabel(month)} · {planned ? "Planned" : "Spent"}</p>
          <strong>{money(opened.paise / 100)}</strong>
          <small>{percent.format(opened.percent)}% of {planned ? "monthly budget" : "monthly spending"} · {opened.rows.length} {opened.rows.length === 1 ? "entry" : "entries"}</small>
        </div>
        <ul className="breakdown-entries" aria-label="Category entries">
          {opened.rows.map(row => (
            <li key={row.id}>
              <div><b>{row.category}</b>
                <small><time dateTime={row.date}>{entryDate.format(new Date(row.date + "T12:00:00"))}</time> · {entryOwnerName(members, row)}</small>
                {row.notes && <p>{row.notes}</p>}
              </div>
              <strong>{money(Number(row.amount))}</strong>
            </li>
          ))}
        </ul>
      </Modal>}
    </section>
  );
}
export const LedgerGestures=React.createContext(null);
function useEntryGesture(){
  const action=React.useContext(LedgerGestures);
  const start=React.useRef(null),block=React.useRef(0);
  function reset(){
    if(start.current)clearTimeout(start.current.timer);
    start.current=null;
  }
  React.useEffect(()=>reset,[]);
  function fire(r,mode){reset();block.current=performance.now()+420;action(r,mode)}
  return (r,enabled)=>!enabled||!action||r._organizer?{}:{
    onTouchStart(e){
      reset();
      if(e.touches.length!==1||window.innerWidth>850||e.target.closest(".iconbtn"))return;
      const {clientX:x,clientY:y}=e.touches[0];
      start.current={x,y,timer:setTimeout(()=>fire(r,"copy"),590)};
    },
    onTouchMove(e){
      const a=start.current,t=e.touches[0];
      if(!a)return;
      if(!t||e.touches.length!==1||Math.abs(t.clientY-a.y)>20)return reset();
      if(Math.abs(t.clientX-a.x)>12)clearTimeout(a.timer);
    },
    onTouchCancel:reset,
    onTouchEnd(e){
      const a=start.current,t=e.changedTouches[0];reset();
      if(!a||!t||Math.abs(t.clientY-a.y)>20||Math.abs(t.clientX-a.x)<64)return;
      fire(r,t.clientX<a.x?"delete":"edit");
    },
    onClickCapture(e){
      if(e.detail&&performance.now()<block.current){e.preventDefault();e.stopPropagation()}
    }
  }
}
export function Ledger({ rows, members, edit, canEdit, compact = false }) {
  const gestures=useEntryGesture();
  return rows.length ? (
    <div className="tablescroll ledger-scroll">
      <table role="table" aria-label="Ledger entries">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">Category</th>
            <th role="columnheader" scope="col">Member</th>
            <th role="columnheader" scope="col">Entry type</th>
            <th role="columnheader" scope="col">Date</th>
            <th role="columnheader" scope="col" className="r">Amount</th>
            <th role="columnheader" scope="col"><span className="screen-only-label">Action</span></th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((r, i) => {
            const Icon = categoryIcon(r.type),
              name = entryOwnerName(members, r), editable = canEdit(r), ActionIcon = editable ? Pencil : Eye;
            return (
              <tr role="row" key={r.id} {...gestures(r,editable)}>
                <td role="cell">
                  <button
                    className="entrybutton"
                    onClick={() => edit(r)}
                    aria-label={"Open " + r.category}
                  >
                    <span
                      className="categoryicon"
                      style={{
                        background: `color-mix(in srgb, ${categoryColor(r.type, i)} 14%, var(--white))`,
                        color: `color-mix(in srgb, ${categoryColor(r.type, i)} 65%, var(--ink))`,
                      }}
                    >
                      <Icon size={17} />
                    </span>
                    <span>
                      {r.category}
                      <small>{r.type}</small>
                    </span>
                  </button>
                </td>
                <td role="cell">
                  <span className="tableperson">
                    <i
                      style={{
                        background:
                          palette[
                            Math.max(
                              0,
                              members.findIndex((m) => m.id === r.member_id),
                            ) % palette.length
                          ],
                      }}
                    />
                    {name}
                  </span>
                </td>
                <td role="cell">
                  <span className={"badge " + r.kind}>{kinds[r.kind]}</span>
                </td>
                <td role="cell" className="date">
                  {new Date(r.date + "T12:00:00").toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </td>
                <td role="cell" className="r money">{money(Number(r.amount))}</td>
                <td role="cell" className="ledger-action"><button className="ledger-row-action" onClick={() => edit(r)} aria-label={(editable ? "Edit " : "View ") + r.category}><ActionIcon size={14}/>{editable ? "Edit" : "View"}</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {rows.some(r=>!r._organizer&&canEdit(r))&&<small className="v-touch-hint">Swipe right to edit or left to review deletion. Hold an entry to repeat it.</small>}
    </div>
  ) : (
    <div className="empty">
      <span className="section-icon lilac">
        <ReceiptText />
      </span>
      <b>No entries to show</b>
      <p>Try another month or add an entry.</p>
    </div>
  );
}
function PersonalSpending({rows,go}) {
  const groups = useMemo(() => {
    const categories = new Map();
    for (const r of rows) {
      if (r.kind !== "expense") continue;
      const key = r.category.trim().toLowerCase();
      const bucket = categories.get(key) || {name:r.category,paise:0,count:0};
      bucket.paise += Math.round(r.amount*100); bucket.count++;
      categories.set(key,bucket);
    }
    return [...categories.values()].sort((a,b) => b.paise-a.paise || a.name.localeCompare(b.name)).slice(0,3);
  }, [rows]);
  return <section className="panel household-strip"><div className="cardtitle"><div><div className="eyebrow">My spending</div><h2>Top expense categories</h2></div><button className="btn sm" onClick={() => go("Tracker")}>Open tracker</button></div>
    {groups.length ? <div className="strip-grid">{groups.map((g,i) => <div className="expense-rank" key={g.name}><b>{g.name}</b><strong>{money(g.paise/100)}</strong><div className="bar" aria-hidden="true"><i style={{width:(groups[0].paise ? g.paise/groups[0].paise*100 : 0)+"%",background:palette[i]}}/></div><small>{g.count} {g.count===1 ? "expense" : "expenses"}</small></div>)}</div> :
    <p className="pace-note">Your categories appear when you record expenses.</p>}
  </section>;
}
function BillsDue({docs,month,go}) {
  const end=monthEnd(month);
  const due=docs.map(doc=>doc.body).filter(b=>b?.kind==="bill"&&!b.paid&&b.date<=end)
    .sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
  const amount=due.reduce((sum,b)=>sum+Math.round(b.amount*100),0)/100;
  return <section className="panel bill-preview"><div className="cardtitle"><h2>Bills due</h2><button className="btn sm" onClick={()=>go("Upcoming")}>Open bills <ArrowRight size={14}/></button></div>
    <div className="bill-total"><CalendarClock size={21}/><div><strong>{money(amount)}</strong><small>Unpaid through {new Date(end+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</small></div></div>
    {due.length?<ul>{due.slice(0,3).map((b,i)=><li key={i}><span>{b.name}<small>{new Date(b.date+"T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</small></span><b>{money(b.amount)}</b></li>)}</ul>:<p>No unpaid bills due by month end.</p>}</section>;
}

export function Dashboard({planner,rows,members,go,edit,canEdit,master,month=initialMonth,quickExpense,addIncome,addPlan,openBudgetWatch,docs,addOnDay,storage}) {
  const [quickOpen,setQuickOpen]=useState(false),[analysis,setAnalysis]=useState("flow"),[filter,setFilter]=useState("all");
  const weeks=useMemo(()=>monthlyCashflow(rows,month),[rows,month]);
  const attention = useMemo(() => budgetWatch(master ? rows : rows.filter(r => !r.is_shared)).filter(group => group.status !== "within"), [rows,master]);
  const overage = attention.reduce((sum, group) => sum + Math.max(0, group.spent - group.plan), 0);
  const recent=filter==="all"?rows:rows.filter(r=>r.kind===filter);
  return <div className="overview-page">
    <Summary {...{rows,master,weeks,quickOpen,addIncome}} toggleExpense={()=>setQuickOpen(!quickOpen)}/>
    {planner}
    <div id="overview-quick-expense" hidden={!quickOpen}>{quickOpen&&quickExpense}</div>
    {master && rows.length===0 && !quickOpen && <section className="bp-first" aria-label="Monthly setup">
      <span><Wallet size={21}/></span>
      <div><h2>Plan {monthLabel(month)}</h2>
        <p>Set a category budget or bring in entries from a spreadsheet.</p>
      </div>
      <div><button className="btn sm" onClick={addPlan}>Set a budget</button>
        <button className="btn sm" onClick={()=>go("Reports & data")}>Import from CSV <ArrowRight size={14}/></button>
      </div>
    </section>}
    {attention.length > 0 && <section className="watch-notice" aria-label="Budget watch">
      <span className="watch-icon"><Gauge size={19} aria-hidden="true"/></span>
      <div><h2>Budget watch</h2>
        <p>{attention.length} {attention.length === 1 ? "category needs" : "categories need"} attention.
          {overage > 0 ? " Spending exceeds category plans by " + money(overage / 100) + "." : " Spending has reached at least 90% of the plan."}</p>
      </div>
      <button className="btn sm" onClick={() => openBudgetWatch()}>Review categories</button>
      <div className="watch-categories">{attention.slice(0,3).map(group => {
        const left = group.plan - group.spent;
        const amount = money(Math.abs(left) / 100);
        const detail = group.status === "unplanned" ? money(group.spent / 100) + " unplanned"
          : left < 0 ? amount + " over budget" : left === 0 ? "Budget fully used" : amount + " left";
        return <button type="button" key={group.name} data-status={group.status} onClick={() => openBudgetWatch(group.name)}>
          <strong>{group.name}</strong><span>{detail}</span></button>;
      })}</div>
    </section>}
    <WidgetBoard storage={storage} slots={{
      health:(!master||docs)&&<PlanPulse {...{rows,docs,month,go}}/>,
      flow:<div className="overview-analytics v-cash">
      <section className="panel cash-panel"><div className="cardtitle"><h2>Cash flow</h2><div className="seg mini" role="group" aria-label="Cash flow view">
        {[["flow","Weekly"],["pace","Budget pace"]].map(([id,label])=><button key={id} aria-pressed={analysis===id} className={analysis===id?"active":""} onClick={()=>setAnalysis(id)}>{label}</button>)}</div></div>
        {analysis==="flow"?<Cashflow weeks={weeks}/>:<SpendingPace rows={rows} month={month}/>}</section>
      </div>,
      breakdown:<div className="overview-analytics v-breakdown"><Breakdown rows={rows} members={members} month={month}/></div>,
      activity:<section className="panel ledgerpanel"><div className="cardtitle"><h2>{master?"Recent activity":"My recent activity"}</h2><button className="btn sm" onClick={()=>go("Tracker")}>View tracker <ArrowRight size={14}/></button></div>
      <div className="activity-filters" role="group" aria-label="Filter recent activity">{[["all","All entries"],["expense","Spending"],["income","Income"],["plan","Budget"]].map(([id,name])=><button key={id} className={id===filter?"selected":""} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{name}</button>)}</div>
      <Ledger rows={recent.slice(0,5)} members={members} edit={edit} canEdit={canEdit}/>
    </section>,
      calendar:<SpendingCalendar {...{rows,docs,month,edit,addOnDay,go}}/>,
      goals:master&&docs&&<GoalWidget docs={docs} go={go}/>,
      people:master?<section className="panel household-strip"><div className="cardtitle"><h2>Member contributions</h2><button className="btn sm" onClick={()=>go("Family")}><UsersRound size={15}/>View family</button></div>
        <div className="strip-grid"><MemberStats rows={rows} members={members}/></div></section>:<PersonalSpending rows={rows} go={go}/>,
      bills:master&&docs&&<BillsDue docs={docs} month={month} go={go}/>
    }}/>
  </div>;
}
