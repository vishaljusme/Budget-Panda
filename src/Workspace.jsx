import Glide from "./Glide";
import {PlannerShortcut, usePayday} from "./PlannerShortcut";
import {transferLimit} from "./payday.js";
import {CalendarRange} from "lucide-react";
const Planner = React.lazy(()=>import("./Planner"));
import {brand,preferences,allowedTab,translate} from "./platform.js";
import Preferences,{Reporting} from "./Preferences";
import {needsFactor,SecondFactor} from "./Identity";
import {Month} from "./Calendar";
import AccountRemoval from "./AccountRemoval";
import {projectBills} from "./finance-core.js";
import {Insights, SearchPanel} from "./Planning";
import Portfolio from "./Portfolio";
import {PrivacyButton} from "./PrivacyButton";
import "./v3.css";
import {Plane, CalendarClock, ChartColumn,ChartNoAxesCombined,Target,Landmark,Repeat2,Search} from "lucide-react";
import {listDocs,listMyOrganizerDocs,saveDoc} from "./organizer-store.js";
import {mergeOrganizerRows, organizerImportIndex, organizerRows} from "./organizer-ledger.js";
const TripFrame = React.lazy(() => import("./TripFrame"));
const Trips = React.lazy(() => import("./Trips"));
const QuickExpense = React.lazy(()=>import("./MoneyTools").then(m=>({default:m.QuickExpense})));
const Upcoming = React.lazy(()=>import("./MoneyTools").then(m=>({default:m.Upcoming})));
const Review = React.lazy(()=>import("./MoneyTools").then(m=>({default:m.Review})));
import React, { useEffect, useState, useRef } from "react";
import { familyRequest } from "./family-request";
import { useFamilyMembership } from "./useFamilyMembership.js";
const PasswordSettings = React.lazy(() => import("./FamilyLogin").then(m => ({default:m.PasswordSettings})));
import {
  LayoutDashboard,
  ArrowLeftRight,
  WalletCards,
  UsersRound,
  Files,
  Settings2,
  ChevronRight,
  Plus,
  Menu,
  X,
  CheckCircle2,
  LogOut,
  House,
  ShieldCheck,
  PlugZap,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import {
  asset,
  initialMonth,
  monthLabel,
  hosted,
  readConfig,
  readFamily,
  readRows,
  readSeries,
  unwrap,
  slim,
  sameRecord,
  stableId,
  previousMonth,
  uid,
} from "./data";
import { Login, Setup, Onboard } from "./Account";
import { Dashboard, Avatar, LedgerGestures } from "./Dashboard";
import {
  EntryForm,
  PersonForm,
  Modal,
  Tracker,
  Reports,
  Family,
} from "./Tools";
import ThemePicker from "./ThemePicker";
import { monthLedger, scheduleChange } from "./recurrence";
import "./style.css";
import { finishCallback, sameConfig } from "./project-auth.js";


const primaryNav = [
  ["Overview", LayoutDashboard,"Home"],
  ["Money planner",CalendarRange],
  ["Tracker", ArrowLeftRight,"Money"],
  ["Accounts",Landmark],["Budget plan", WalletCards,"Plan"],
  ["Goals",Target],["Upcoming",CalendarClock],["Subscriptions",Repeat2],
  ["Family",UsersRound,"Groups"],["Groups",Plane],
  ["Insights",ChartNoAxesCombined,"Insights"],["Month-end review",ChartColumn]
];
const ownersOnly = new Set(["Money planner","Groups","Upcoming","Month-end review","Subscriptions","Goals","Accounts"]);
const secondaryNav = [
  ["Reports & data", Files],
  ["Settings", Settings2],
];
const subtitles = {
  "Money planner":"See what’s available before payday and explore your next move.",
  Goals:"Set targets and update your progress as you save.",
  Accounts:"Track cash, bank accounts, card balances and loans.",
  Subscriptions:"Schedule subscriptions and monthly loan installments.",
  Insights:"See what changed, where you spent and what’s coming up.",
  Groups:"Track group spending, split costs and settle balances.", Upcoming:"Schedule bills and record payments.", "Month-end review":"Compare spending and review outstanding balances.",
  Overview: "Your income, allocations and spending in one view.",
  Tracker: "Record spending and review your monthly ledger.",
  "Budget plan": "Plan monthly amounts by category and member.",
  Family: "Manage household profiles and account access.",
  "Reports & data":
    "Import records, export your ledger and download monthly reports.",
  Settings: "Manage your preferences, devices and account security.",
};
export function App({ config, pinned, callback, client }) {
  const recoveryKey = "budget-panda.recovery." + new URL(config.url).host;
  const [session, setSession] = useState(client ? undefined : null),
    [recoveryUser, setRecoveryUser] = useState(() => {
      try { return localStorage.getItem(recoveryKey); } catch { return null; }
    }),
    [accessEnded, setAccessEnded] = useState(false),
    [callbackMessage, setCallbackMessage] = useState("");
  function markRecovery(userId) {
    setRecoveryUser(userId);
    try {
      if (userId) localStorage.setItem(recoveryKey, userId);
      else localStorage.removeItem(recoveryKey);
    } catch { /* The SDK also uses in-memory sessions when storage is blocked. */ }
  }
  useEffect(() => {
    if (!client) return;
    let active = true,
      initializing = Boolean(callback),
      lastSession;
    const { data } = client.auth.onAuthStateChange((event, s) => {
      lastSession = s;
      if (!active || initializing) return;
      setSession(s);
      if (event === "PASSWORD_RECOVERY") markRecovery(s?.user?.id || null);
      if (event === "SIGNED_OUT") {
        setAccessEnded(false);
        markRecovery(null);
        setCallbackMessage("");
      }
    });
    if (callback) {
      async function exchange() {
        try {
          const result = await finishCallback(client.auth, callback);
          if (active) {
            markRecovery(result.recovery ? result.session.user.id : null);
            if (lastSession === undefined) lastSession = result.session;
          }
        } catch (e) {
          if (active) setCallbackMessage(e.message);
        } finally {
          initializing = false;
          if (active && lastSession !== undefined) setSession(lastSession);
        }
      }
      void exchange();
    }
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client, callback]);
  useEffect(() => {
    const changed = (e) => {
      if (e.key === recoveryKey) setRecoveryUser(e.newValue);
      if (!pinned && (e.key === "hearth.connection" || e.key === null)) {
        const current = readConfig().config;
        if ((current || config) && !sameConfig(config, current))
          location.reload();
      }
    };
    const resumed = (e) => {
      if (client && e.persisted) location.reload();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("pageshow", resumed);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("pageshow", resumed);
    };
  }, [client, config, pinned]);
  // Remount on identity changes so another account never inherits previews,
  // drafts, names, or in-flight state belonging to the last workspace.
  const recovery = !!recoveryUser && recoveryUser === session?.user.id;
  async function endAccess() {
    setAccessEnded(true);
    // Hide the old workspace even if the provider cannot finish sign-out yet.
    try {
      const result = await client.auth.signOut({scope:"local"});
      if (!result.error) {
        setSession(null);
        setAccessEnded(false);
      }
    } catch { /* Leave the safe retry screen in place. */ }
  }
  if (accessEnded) return <main className="access-page">
    <section className="panel"><h1>Family access ended</h1>
      <p>Finish signing out to open a different account.</p>
      <button className="btn" onClick={endAccess}>Sign out</button>
    </section>
  </main>;
  if (needsFactor(session)) return <SecondFactor client={client} end={endAccess} done={()=>location.reload()}/>;
  if (recovery) return <main className="access-page">
    <Login client={client} projectUrl={config.url} recovery
      onRecovered={() => markRecovery(null)} onCancelRecovery={endAccess}/>
  </main>;
  const scope = client
    ? session === undefined
      ? "loading"
      : session?.user.id || "login"
    : "local";
  return (
    <Workspace
      key={scope}
      {...{
        config,
        pinned,
        client,
        session,
        onAccessEnded: endAccess, onInvitation:markRecovery,
        callbackMessage,
      }}
    />
  );
}
export function Workspace({
  familyAccount, familyLogout, device, DeviceSettings,
  config,
  pinned,
  client,
  session,
  onAccessEnded, onInvitation,
  callbackMessage,
}) {
  const monthKey = "hearth.month." + (device?.id || familyAccount?.id || session?.user.id || "setup");
  const [month, selectMonth] = useState(() => {
    let saved;
    try { saved = sessionStorage.getItem(monthKey); } catch {}
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(saved || "")) return saved;
    return initialMonth;
  }),

    [tab, setTab] = useState("Overview"),
    [budgetWatchFor, setBudgetWatchFor] = useState(null),
    [drawer, setDrawer] = useState(false),
    [modal, setModal] = useState(null),
    [toast, setToast] = useState(""),
    [data, setData] = useState(null),
    [state, setState] = useState("loading"),
    [failure, setFailure] = useState(""),
    [tick, setTick] = useState(0),
    [working, setWorking] = useState(false);
  const [manageMfa,showMfa]=useState(false);
  const [search,setSearch]=useState(false),[undo,setUndo]=useState(null);
  const jumpTo=useRef(null),swipe=useRef(null);
  const setMonth = next => { setBudgetWatchFor(null); selectMonth(next); try { sessionStorage.setItem(monthKey,next); } catch {} };
  const firstView = useRef(new URLSearchParams(location.search).get("view"));
  const ledgerService = device || familyAccount;
  const request = device ? device.request : input => familyRequest(input, familyAccount.id);
  useEffect(() => device?.subscribe(() => setTick(t => t+1)), [device]);
  const pending = useRef(false),
    refresh = () => setTick((t) => t + 1),
    live = !!familyAccount || !!client,
    master = data?.me.role === "master";
  useFamilyMembership(client, session?.user.id, data?.me, onAccessEnded);
  useEffect(() => {
    let active = true;
    setFailure("");
    if (!data || data.loadedMonth !== month) {setState("loading");setData(null);}
    async function load() {
      if (client && !session) {
        if (active) setState(session === undefined ? "loading" : "login");
        return;
      }
      let d;
      if (ledgerService) {
        d = await request(month);
        if (familyAccount && (d.me.id !== familyAccount.id || d.family.id !== familyAccount.family_id)) {
          window.dispatchEvent(new Event("hearth-family-expired"));
          return;
        }
        d.rows = await monthLedger(d.records, d.series, month, stableId);
      } else if (client) {
        const profile = await readFamily(client, session.user);
        if (!profile) {
          if (!active) return;
          if (data?.me) onAccessEnded();
          else setState("onboard");
          return;
        }
        const [records, series] = await Promise.all([
          readRows(client, profile.family.id, month),
          readSeries(client, profile.family.id),
        ]);
        d = {
          ...profile,
          series,
          rows: await monthLedger(records, series, month, stableId),
        };
      } else return;
      d.loadedMonth = month;
      {
        try {
          if (!device) {
            const readDocs = d.me.role === "master" ? listDocs : listMyOrganizerDocs;
            d.docs = await readDocs({client,request,familyId:d.family.id});
          }
          if(d.me.role==="master") d.docs=projectBills(d.docs||[],month,d.members);
          const derived=await organizerRows(d.docs,month,d.family.id,stableId);
          d.rows = mergeOrganizerRows(d.rows, derived);
        } catch (e) { d.docs = []; d.organizerError = e.message; }
      }
      d.rows.sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          (a.kind === "expense" ? 0 : 1) - (b.kind === "expense" ? 0 : 1) ||
          a.category.localeCompare(b.category),
      );
      if (active) {
        if (["groups","trips"].includes(firstView.current) && d.me.role === "master") setTab("Groups");
        if(firstView.current==="planner" && d.me.role==="master" && allowedTab("Money planner"))setTab("Money planner");
        if(firstView.current==="insights")setTab("Insights");
        firstView.current=null;
        setData(d);
        setState("ready");
      }
    }
    load().catch((e) => {
      if (active) {
        setFailure(e.message);
        setState("error");
      }
    });
    return () => {
      active = false;
    };
  }, [device, client, session?.user?.id, session === undefined, familyAccount?.id, month, tick]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);
  const go = (t, watchFor = null) => {
      if(!allowedTab(t))return;
      setBudgetWatchFor(watchFor);
      setTab(t);
      setDrawer(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    },
    notice = (msg) => setToast(msg);
  const close = () => {
      if (!pending.current) setModal(null);
    },
    canEdit = (r) =>
      master || (!r._organizer && r.kind === "expense" && r.member_id === data?.me.id);
  async function guard(fn) {
    if (pending.current) throw Error("Another change is being saved.");
    pending.current = true;
    setWorking(true);
    try {
      return await fn();
    } finally {
      pending.current = false;
      setWorking(false);
    }
  }
  async function connect(c) {
    if (pinned && !familyAccount)
      throw Error(
        "This deployment’s Supabase project is administrator-managed.",
      );
    if (sameConfig(config, c)) {
      setModal(null);
      notice("Connection verified");
      return;
    }
    if (client && config.url !== c.url)
      unwrap(await client.auth.signOut({ scope: "local" }));
    localStorage.setItem("hearth.connection", JSON.stringify(c));
    localStorage.removeItem("hearth.localOnly");
    location.replace(location.pathname + (hosted ? "?workspace=cloud" : ""));
  }
  async function logout() {
    try {
      if (familyLogout) return await familyLogout();
      unwrap(await client.auth.signOut({ scope: "local" }));
    } catch (e) {
      notice(e.message);
    }
  }
  async function removeAccount(successor,closeFamily) {
    await guard(async()=>{
      const member=modal.member;
      if (device) {
        if (!member) throw Error("Open Settings to clear this browser budget.");
        await request({action:"removeProfile",id:member.id,previous:member.name});
        setModal(null);refresh();notice("Profile removed");
        return;
      }
      const target=member?.id??null;
      const expectedUser=member ? (member.user_id??null) : (familyAccount?.id||session.user.id);
      if(familyAccount) {
        await request({action:"removeAccount",target,expectedUser,successor,closeFamily});
      } else {
        const result=await client.rpc("hearth_remove_account",{
          p_target:target,p_expected_user:expectedUser,p_successor:successor,p_close_family:closeFamily
        });
        if(result.error?.code==="PGRST202") throw Error("Apply the updated database setup to enable account deletion.");
        unwrap(result);
      }
      if(!member) {
        if(client) {
          try{await client.auth.signOut({scope:"local"});} finally {
            const key="hearth-auth-"+new URL(config.url).host;
            localStorage.removeItem(key);
            location.replace(location.pathname+"?workspace=cloud");
          }
        } else location.replace(location.pathname);
        return;
      }
      setModal(null);refresh();notice("Member removed");
    });
  }
  async function changeRecord(row, old, scope = "once", endMonth, del = false) {
    await guard(async () => {
      if (scope === "future" || old?._series) {
        if (!canEdit(row) || (old && !canEdit(old))) throw Error("You may edit your own expenses.");
        const series = old?._series,
          source = series ? null : old,
          id = series?.id || uid(),
          revision = series?.revision || 0;
        const events = scheduleChange(
          series,
          month,
          scope,
          del ? null : row,
          old,
          endMonth,
        );
        if (ledgerService) {
          await request({action:"saveSeries",change:{id, revision, owner:row.member_id, kind:row.kind, source:source ? slim(source) : null, events}});
        } else {
          if (row.is_shared || old?.is_shared) unwrap(await client.from("records").select("is_shared").limit(0));
          const result = await client.rpc("hearth_save_series", {
            p_id: id,
            p_events: events,
            p_expected: revision,
            p_source: source?.id || null,
            p_original: source ? slim(source) : null,
          });
          if (result.error?.code === "PGRST202")
            throw Error(
              "Run the updated setup.sql to enable monthly schedules.",
            );
          unwrap(result);
        }
        setModal(null);
        refresh();
        notice(
          scope === "once"
            ? "Updated this month only"
            : "Updated this and future months",
        );
        return;
      }
      if (ledgerService) {
        await request({...(device?{receipt:row.receipt,priorReceipt:old?.receipt}:{}),action:del ? "deleteRecord" : "saveRecord", row:slim(row), old:old ? slim(old) : null});
      } else {
        if (old) {
          const result = await client.rpc("hearth_change_record", {
            p_original: { ...slim(old), amount: Number(old.amount) },
            p_replacement: del ? null : slim(row),
          });
          if (result.error?.code === "PGRST202")
            throw Error("Ask the workspace owner to run the Budget-Panda 2.0.2 SQL update before editing entries.");
          if (unwrap(result) !== true)
            throw Error(
              "This entry changed in another session. Close the editor and refresh the ledger.",
            );
        } else
          unwrap(
            await client
              .from("records")
              .insert({ ...slim(row), family_id: data.family.id }),
          );
      }
      setModal(null);
      refresh();
      if(del){setUndo({row:old,owner:data.me.id,month});setToast("")}else{setUndo(null);notice("Entry saved")};
    });
  }
  async function addMember(v, old, intent, password) {
    await guard(async () => {
      if (ledgerService)
        await request({action:"saveMember", ...(device ? {previous:old?.name} : {}), name:v.name, email:v.email || null, id:old?.id, password:password || undefined});
      else
        unwrap(
          await client.rpc(old ? "hearth_edit_member" : "hearth_add_member", {
            ...(old ? { p_id: old.id } : {}),
            p_name: v.name,
            p_email: v.email,
          }),
        );
      setModal(null);
      refresh();
      notice("Member saved");
    });
  }
  async function importRows(records) {
    if (data.organizerError) throw Error("Reload bills and group shares before importing.");
    return guard(async () => {
      const generated = await organizerImportIndex(data.docs, data.family.id, stableId);
      // Allow exact replays of visible read-only history, never new assignments.
      const activeMembers = new Set(data.members.map(member => member.id));
      for (const row of data.rows) {
        if ((row.member_id && !activeMembers.has(row.member_id)) ||
            (!master && (row.member_id !== data.me.id || row.kind !== "expense"))) {
          generated.set(row.id, row);
        }
      }
      for (const month of new Set(records.map((r) => r.date.slice(0, 7))))
        for (const item of await monthLedger(
          [],
          data.series || [],
          month,
          stableId,
        ))
          generated.set(item.id, item);
      const count = records.length;
      records = records.filter((r) => {
        const current = generated.get(r.id);
        if (!current) {
          if (r.member_id && !activeMembers.has(r.member_id))
            throw Error("Select a current member for new entries.");
          if (!master && (r.kind !== "expense" || r.member_id !== data.me.id))
            throw Error("Members can import their own expenses.");
          return true;
        }
        if (!sameRecord(r, current))
          throw Error(
            "An imported row differs from an existing schedule, linked expense or read-only entry. Review the original before importing.",
          );
        return false;
      });
      const skipped = count - records.length;
      if (!records.length) return { inserted: 0, skipped };
      let result;
      if (ledgerService)
        result = await request({action:"import",records:records.map(slim)});
      else {
        if(records.some(r=>r.is_shared)) unwrap(await client.from("records").select("is_shared").limit(0));
        result = unwrap(
          await client.rpc("hearth_import", { p_rows: records.map(slim) }),
        );
      }
      refresh();
      return { ...result, skipped: result.skipped + skipped };
    });
  }
  async function copyPlan() {
    try {
      if (data.rows.some((r) => r.kind === "plan" || r.kind === "income"))
        throw Error(
          "Choose a month without budget or income entries to copy a plan.",
        );
      const prev = previousMonth(month);
      const records = ledgerService ? (await request(prev)).records : await readRows(client, data.family.id, prev);
      const source = await monthLedger(records, data.series || [], prev, stableId);
      const active = new Set(data.members.map(member => member.id));
      const rows = await Promise.all(
        source
          .filter(r => r.kind !== "expense" && (!r.member_id || active.has(r.member_id)))
          .map(async (r) => ({
            ...slim(r),
            id: await stableId(
              "copy|" + data.family.id + "|" + month + "|" + r.id,
            ),
            date: month + "-01",
          })),
      );
      if (!rows.length)
        throw Error("The previous month has no budget or income entries.");
      setModal({ kind: "copy", rows });
    } catch (e) {
      notice(e.message);
    }
  }
  const [previous,setPrevious] = useState(null);
  useEffect(() => {
    let active=true;
    setPrevious(null);
    if (!["Month-end review","Insights"].includes(tab) || !data || data.loadedMonth!==month) return;
    const prev=previousMonth(month);
    async function fetchPrevious() {
      const records=ledgerService ? (await request(prev)).records : await readRows(client,data.family.id,prev);
      const result=await monthLedger(records,data.series || [],prev,stableId);
      const linked = await organizerRows(data.docs,prev,data.family.id,stableId);
      if(active) setPrevious(mergeOrganizerRows(result,linked).filter(r=>master||r.member_id===data.me.id));
    }
    fetchPrevious().catch(e=>{if(active) notice(e.message)});
    return ()=>{active=false};
  },[data,tab,month]);
  async function saveOrganizer(id,revision,body) {
    return guard(async()=>{
      const result=await saveDoc({client,request,familyId:data.family.id},id,revision,body);
      refresh();
      return result;
    });
  }
  async function moveBudget(from,to,paise) {
    if(!master||data.organizerError||familyAccount||!Number.isSafeInteger(paise)||paise<=0||
        !data.rows.includes(from)||!data.rows.includes(to)||paise>transferLimit(from,to,data.rows))
      throw Error("Refresh your budget and choose two current allocations.");
    await guard(async()=>{
      let moved;
      if(device) moved=await request({action:"moveBudget",from:slim(from),to:slim(to),paise});
      else {
        const result=await client.rpc("bp_move_budget",{
          p_from:{...slim(from),amount:Number(from.amount)},p_to:{...slim(to),amount:Number(to.amount)},p_paise:paise
        });
        if(result.error?.code==="PGRST202")
          throw Error("This server needs the planner update (009) before you can move a budget.");
        moved=unwrap(result);
      }
      if(moved!==true)throw Error("The budget changed. Refresh both entries and try again.");
      refresh();
      notice("Budget moved");
    });
  }
  const sections=[...primaryNav.filter(([t])=>master||!ownersOnly.has(t)),...secondaryNav].filter(([t])=>allowedTab(t));
  async function loadMonth(m){
    const records=ledgerService?(await request(m)).records:await readRows(client,data.family.id,m);
    const rows=await monthLedger(records,data.series||[],m,stableId);
    const linked=await organizerRows(data.docs,m,data.family.id,stableId);
    return mergeOrganizerRows(rows,linked).filter(r=>master||r.member_id===data.me.id);
  }
  const ready = state === "ready" && data?.loadedMonth === month,
    edit = (r) => r._organizer && master ? go(r._organizer) : setModal({ kind: "entry", entry: r, initialKind: r.kind }),
    add = () =>
      setModal({
        kind: "entry",
        initialKind: tab === "Budget plan" ? "plan" : "expense",
      });
  const myRows = ready
    ? master
      ? data.rows
      : data.rows.filter((r) => r.member_id === data.me.id)
    : [];
  const addOnDay=date=>setModal({kind:"entry",initialKind:"expense",date});
  function openResult(r){
    const when=r.date.slice(0,7);
    if(when===month){edit(r);return}
    jumpTo.current={id:r.id,when};setMonth(when);go("Tracker");
  }
  useEffect(()=>{
    if(!ready||!jumpTo.current)return;
    const next=jumpTo.current;jumpTo.current=null;
    if(next.when!==month)return;
    const hit=myRows.find(r=>r.id===next.id);
    if(hit)edit(hit);else notice("This entry is no longer available.");
  },[ready,month]);
  useEffect(()=>{
    if(!ready||modal||tab==="Groups")return;
    function key(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!document.querySelector("dialog[open]")){e.preventDefault();setSearch(true)}}
    document.addEventListener("keydown",key);
    return ()=>document.removeEventListener("keydown",key);
  },[ready,modal,tab]);
  useEffect(()=>{
    if(!undo)return;
    const id=setTimeout(()=>setUndo(null),8000);
    return ()=>clearTimeout(id);
  },[undo]);
  function swipeEnd(event){
    const start=swipe.current;swipe.current=null;
    const end=event.changedTouches[0];
    if(!start||!end||!ready||modal||Math.abs(start.x-end.clientX)<85||Math.abs(start.y-end.clientY)>38)return;
    const date=new Date(month+"-15T12:00:00Z");
    date.setUTCMonth(date.getUTCMonth()+(start.x>end.clientX?1:-1));
    if(date.getUTCFullYear()>=1900&&date.getUTCFullYear()<=9999)setMonth(date.toISOString().slice(0,7));
  }
  const localeId=(config?.url||"local")+"."+(data?.me?.id||device?.id||"new");
  const prefs=preferences(localeId,data?.region),tr=x=>translate(x,prefs.language);
  useEffect(()=>{document.documentElement.lang=prefs.language},[prefs.language]);
  const canPlan=ready&&master&&!data.organizerError&&allowedTab("Money planner");
  const payday=usePayday(canPlan&&["Overview","Money planner"].includes(tab)?data:null,prefs.zone,loadMonth);
  const reviewExpense=(draft,date)=>setModal({kind:"entry",initialKind:"expense",preset:draft,date});
  if (manageMfa&&client) return <SecondFactor client={client} manage end={()=>showMfa(false)} done={()=>location.reload()}/>;
  if (ready && master && allowedTab("Groups") && tab==="Groups") return <React.Suspense fallback={<main className="panel">Opening groups…</main>}><TripFrame local={!!device} controls={<button className="btn" onClick={()=>go("Overview")}>Family dashboard</button>}>
    {data.organizerError ? <section className="panel"><p role="alert">{data.organizerError}</p><button className="btn" onClick={refresh}>Retry</button></section> :
     <Trips local={!!device} allowDeviceImport accountId={familyAccount?.id} docs={data.docs} save={saveOrganizer} members={data.members} notice={notice} project={config} pinned={pinned} cloud={!!client}/>}
    {toast&&<div className="toast" role="status">{toast}</div>}
  </TripFrame></React.Suspense>;
  return (
    <div className="frame" data-access={state==="login"||state==="onboard"?"yes":undefined}>
      {drawer && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={"sidebar " + (drawer ? "open" : "")}>
        <button className="brand" onClick={() => go("Overview")}>
          <img src={brand.logo||asset("panda-mark.webp")} alt="" />
          <span>
            {brand.name||"Budget-Panda"}<small>Family finance</small>
          </span>
        </button>
        <div className="navgroups">
          <Glide active={tab}/>

          {primaryNav.filter(([name])=>allowedTab(name)&&(master || !ownersOnly.has(name))).map(([t,I,group]) => (
          <React.Fragment key={t}>{group&&<div className="navtitle">{group}</div>}
            <button
              key={t}
              className={"navitem " + (tab === t ? "selected" : "")}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => go(t)}
            >
              <I size={18} />
              {tr(t)}
            </button></React.Fragment>
          ))}
          <div className="navtitle second">Management</div>
          {secondaryNav.filter(([name])=>allowedTab(name)).map(([t, I]) => (
            <button
              key={t}
              className={"navitem " + (tab === t ? "selected" : "")}
              aria-current={tab === t ? "page" : undefined}
              onClick={() => go(t)}
            >
              <I size={18} />
              {tr(t)}
            </button>
          ))}
        </div>
        <div className="sidebottom">
          <div className="connection">
            <div className="row">
              <span className={"statusdot " + (live ? "online" : "")} />
              <b>
                {device ? "Browser workspace" : familyAccount ? "Private family workspace" : "Supabase workspace"}
              </b>
            </div>
            <p>
              {live
                ? "Family records sync online."
                : "Changes are saved on this device."}
            </p>
            <button
              onClick={() => {
                setDrawer(false);
                go("Settings");
              }}
            >
              <PlugZap size={14} />
              Workspace settings
            </button>
            <a className="bp-switch-link" href="?workspace=choose"><LayoutDashboard size={14}/>All workspaces</a>
          </div>
          <div className="account">
            <Avatar name={data?.me.name || "H"} index={0} />
            <div>
              <b>{data?.me.name || "Budget-Panda workspace"}</b>
              <small>
                {ready
                  ? device ? "Local budget owner" : master
                    ? "Family master"
                    : "Family member"
                  : live
                    ? "Account"
                    : "Local profile"}
              </small>
            </div>
            {session && (
              <button
                className="iconbtn"
                onClick={logout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={15} />
              </button>
            )}
          </div>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          <div className="crumb">
            <button
              className="mobile-menu iconbtn"
              aria-label="Open navigation"
              onClick={() => setDrawer(true)}
            >
              <Menu size={21} />
            </button>
            <House size={15} />
            <span>Workspace</span>
            <ChevronRight size={14} />
            <b>{tr(tab)}</b>
          </div>
          <div className="top-tools">
            {ready&&<><button className="v-find" aria-keyshortcuts="Control+k Meta+k" aria-label="Search workspace" title="Search · Ctrl K" onClick={()=>setSearch(true)}><Search size={17}/><span>Search</span><kbd aria-hidden="true"/></button><PrivacyButton scope={data.me.id}/></>}
            <ThemePicker />
            <div className="topfamily">
              <span className="family-mark">
                <UsersRound size={16} />
              </span>
              <span className="family-name" title={data?.family.name || "Family workspace"}>
                {data?.family.name || "Family workspace"}
              </span>
            </div>
          </div>
        </header>
        <LedgerGestures.Provider value={(r,mode)=>{
          if(!canEdit(r)||r._organizer)return;
          setModal({kind:"entry",initialKind:r.kind,...(mode==="copy"?{preset:r}:{entry:r,initialConfirm:mode==="delete"})})
        }}>
        <main onTouchStart={e=>{const pt=e.touches[0];swipe.current=["Overview","Budget plan","Insights","Tracker","Upcoming","Month-end review"].includes(tab)&&e.touches.length===1&&pt.clientX>24&&!e.target.closest("a,button,input,textarea,select,dialog,table,.tablescroll,.seg")?{x:pt.clientX,y:pt.clientY}:null}} onTouchCancel={()=>swipe.current=null} onTouchEnd={swipeEnd}>
          {state === "login" && tab !== "Settings" ? (
            <Login
              projectUrl={config.url}
              callbackMessage={callbackMessage} onInvitation={onInvitation}
              client={client}
              onSettings={() => setModal({ kind: "setup" })}
            />
          ) : state === "onboard" && tab !== "Settings" ? (
            <Onboard client={client} refresh={refresh} onLogout={logout} />
          ) : (
            <>
              <div className="pageheading" key={tab}>
                <div>
                  <h1>
                    {tr(tab === "Overview"
                      ? master === false
                        ? "My financial overview"
                        : "Financial overview"
                      : tab === "Family"
                        ? "Family members"
                        : tab === "Tracker"
                          ? "Spending tracker"
                          : tab)}
                  </h1>
                  {tab!=="Overview" && <p>{device && tab === "Family" ? "Manage the profiles used in your browser budget." : device && tab === "Settings" ? "Personalize your reports, appearance and browser storage." : subtitles[tab]}</p>}
                </div>
                <div className="headingactions">
                  {!["Settings","Goals","Accounts","Family"].includes(tab) && (
                    <Month month={month} change={setMonth} />
                  )}{" "}
                  {ready &&
                    ["Overview", "Tracker", "Budget plan"].includes(tab) &&
                    (tab !== "Budget plan" || master) && (
                      <button className="btn purple" onClick={add}>
                        <Plus size={17} />
                        {tr("Add entry")}
                      </button>
                    )}
                  {ready && tab === "Family" && master && (
                    <button
                      className="btn purple"
                      onClick={() => setModal({ kind: "person" })}
                    >
                      <Plus size={17} />
                      Add member
                    </button>
                  )}
                </div>
              </div>
              {tab==="Settings"&&ready&&<Preferences key={localeId} id={localeId} {...{prefs,client,config,master,data,refresh}} rows={myRows} go={()=>showMfa(true)}
                storage={device&&<DeviceSettings family={data.family} save={request} refresh={refresh} notice={notice} onReports={allowedTab("Reports & data")?()=>go("Reports & data"):null}/>}/>}
              {tab === "Settings" && device && ready ? null : tab === "Settings" && !device ? (
                <div className="settingsgrid">
                  <section className="panel">
                    <Setup
                      pinned={pinned && !familyAccount}
                      config={config}
                      onConnect={connect}
                    />
                  </section>
                  <section className="panel info">
                    <span className="section-icon mint">
                      <ShieldCheck />
                    </span>
                    <h2>Workspace access</h2>
                    <p>
                      The family master manages members and all household
                      records. Members can view their own details, see shared
                      plans and household expenses, and manage the expenses they paid.
                    </p>
                    {(ready || state==="onboard" && session?.user) && <div className="account-removal"><h3>Account deletion</h3><button className="btn removal-link" onClick={()=>setModal({kind:"removeAccount"})}>Delete my account</button></div>}
                    <a className="btn" href="?workspace=device">Open browser workspace</a>
                    {familyAccount && <PasswordSettings account={familyAccount}/>}
                    {hosted && !familyAccount && <a className="btn" href="?workspace=online">Family sign-in</a>}
                    {client && !pinned && (
                      <button
                        className="btn"
                        onClick={() => setModal({ kind: "disconnect" })}
                      >
                        Disconnect Supabase
                      </button>
                    )}
                  </section>
                </div>
              ) : state === "loading" ? (
                <div className="panel loading" role="status">
                  Loading workspace…
                </div>
              ) : state === "error" ? (
                <div className="panel errorpage">
                  <AlertCircle />
                  <h2>Workspace unavailable</h2>
                  <p>{failure}</p>
                  <button className="btn" onClick={refresh}>
                    <RefreshCw size={15} />
                    Retry
                  </button>
                  {device ? <a className="btn" href="?workspace=choose">Choose workspace</a> :
                    <button className="btn" onClick={() => go("Settings")}>Connection settings</button>}
                </div>
              ) : (
                ready && (
                  <>
                    {data.organizerError && <div role="alert" className="feedback bad">
                      Totals may be incomplete. Bills and group shares could not load. Imports and exports are paused. {data.organizerError}{" "}
                      <button className="btn" onClick={refresh}>Retry</button>
                    </div>}
                    {master && !data.organizerError && tab==="Upcoming" && <Upcoming docs={data.docs} save={saveOrganizer} members={data.members} month={month} notice={notice}/>}
                    {master && !data.organizerError && tab==="Month-end review" && <Review docs={data.docs} rows={myRows} previous={previous} month={month}/>}

                    {master&&!data.organizerError&&["Accounts","Goals","Subscriptions"].includes(tab)&&<Portfolio key={tab+month} tab={tab} docs={data.docs} rows={myRows} members={data.members} month={month} save={saveOrganizer} go={go} notice={notice}/>}
                    {tab==="Insights"&&<Insights key={month} {...{previous,master,month,go,edit,addOnDay}} rows={myRows} docs={master?data.docs:[]}/>}
                    {tab==="Overview"&&(prefs.unit!=="INR"||prefs.language!=="en"||prefs.numbers!=="auto"||prefs.date==="iso")&&<Reporting p={prefs} rows={myRows} month={month}/>}
                    {canPlan && tab==="Money planner" &&
                      <React.Suspense fallback={<p role="status">Opening planner…</p>}>
                        <Planner key={month+payday.today} {...{data,payday,prefs,month,go,reviewExpense,notice,refresh,setMonth,edit}}
                          save={saveOrganizer} move={familyAccount?null:moveBudget}/>
                      </React.Suspense>}
                    {tab === "Overview" && (
                      <Dashboard
                        key={month}
                        docs={master && !data.organizerError ? data.docs : null}
                        addOnDay={addOnDay} storage={data.me.id}
                        planner={canPlan&&<PlannerShortcut {...{payday,go,month,prefs}}/>}
                        addPlan={()=>setModal({kind:"entry",initialKind:"plan"})}
                        addIncome={()=>setModal({kind:"entry",initialKind:"income"})}
                        openBudgetWatch={category => go("Budget plan", { who:master ? "all" : data.me.id, category })}
                        quickExpense={<QuickExpense docs={master?data.docs:[]} rows={data.rows} members={data.members} me={data.me} month={month} save={row=>changeRecord(row,null)} notice={notice}/>}
                        month={month}
                        rows={myRows}
                        members={data.members}
                        master={master}
                        edit={edit}
                        canEdit={canEdit}
                        go={go}
                      />
                    )}
                    {["Tracker", "Budget plan"].includes(tab) && (
                      <Tracker
                        key={tab + month}
                        incomplete={Boolean(data.organizerError)}
                        rows={data.rows}
                        members={data.members}
                        master={master}
                        budget={tab === "Budget plan"}
                        month={month}
                        initialWatchFor={tab === "Budget plan" ? budgetWatchFor?.who : null}
                        initialCategory={tab === "Budget plan" ? budgetWatchFor?.category : undefined}
                        canEdit={canEdit}
                        edit={edit}
                        copy={copyPlan}
                      />
                    )}
                    {tab === "Family" && (
                      <Family
                        {...data}
                        live={live}
                        master={master}
                        browserOnly={!!device}
                        privateFamily={!!familyAccount}
                        remove={member=>setModal({kind:"removeAccount",member})}
                        edit={(m,intent) => setModal({ kind: "person", member: m, intent })}
                      />
                    )}
                    {tab === "Reports & data" && (
                      <Reports
                        key={data.family.id + month}
                        {...data}
                        month={month}
                        master={master}
                        importRows={importRows}
                        notice={notice}
                      />
                    )}
                  </>
                )
              )}
            </>
          )}
        </main>
        </LedgerGestures.Provider>
        {search&&ready&&<SearchPanel key={month} rows={myRows} members={data.members} sections={sections} close={()=>setSearch(false)} edit={openResult} go={go} month={month} loadMonth={loadMonth}/>}
        {ready && !drawer && !modal && <nav className="bp-dock" aria-label="Quick navigation">
          <Glide active={tab}/>
          {[[ "Overview","Overview",LayoutDashboard ],["Tracker","Tracker",ArrowLeftRight],
            ["Add","Add",Plus],["Budget plan","Plan",WalletCards],
            master?["Groups","Groups",Plane]:["Family","Family",UsersRound]].map(([section,label,Icon])=>
            section==="Add" ? <button key="Add" type="button" className="dock-add" aria-label="Create entry"
              onClick={()=>setModal({kind:"entry",initialKind:master && tab==="Budget plan"?"plan":"expense"})}><Plus size={24}/></button> :
            <button type="button" key={section} aria-current={tab===section?"page":undefined}
              aria-label={"Go to "+section.toLowerCase()} onClick={()=>go(section)}><Icon size={20}/>{label}</button>)}
        </nav>}
      </div>
      {undo&&ready&&undo.owner===data.me.id&&undo.month===month&&!modal&&<div role="status" className="toast v-undo">Entry deleted<button type="button" onClick={async()=>{try{await changeRecord(undo.row,null);notice("Entry restored")}catch(e){setUndo(null);notice(e.message)}}} disabled={working}>Undo</button></div>}
      {modal && (
        <Modal
          title={
            {
              setup: "Backend connection",
              entry: "Ledger entry",
              person: "Member profile",
              copy: "Copy budget",
              disconnect: "Switch workspace",
              removeAccount: modal.member?"Remove family member":"Delete my account",
            }[modal.kind]
          }
          onClose={close}
        >
          {modal.kind==="removeAccount"?<AccountRemoval browserOnly={!!device} member={modal.member} me={data?.me} members={data?.members||[]} hostedFamily={!!familyAccount} busy={working} onSave={removeAccount} onCancel={close}/>:modal.kind === "setup" ? (
            <Setup
              pinned={pinned}
              config={config}
              onConnect={connect}
              onCancel={close}
            />
          ) : modal.kind === "entry" && ready ? (
            <EntryForm
              currencyChoices={[prefs.unit,...prefs.extra]}
              {...data}
              entry={modal.entry}
              initialConfirm={modal.initialConfirm}
              preset={modal.preset}
              date={modal.date}
              deviceMode={!!device}
              duplicate={r=>setModal({kind:"entry",initialKind:r.kind,preset:r})}
              key={modal.entry?.id||"new"}
              month={month}
              master={master}
              initialKind={modal.initialKind}
              readonly={modal.entry && !canEdit(modal.entry)}
              cancel={close}
              save={changeRecord}
              remove={(r, scope) => changeRecord(r, r, scope, undefined, true)}
            />
          ) : modal.kind === "person" ? (
            <PersonForm
              browserOnly={!!device}
              privateFamily={!!familyAccount}
              intent={modal.intent}
              member={modal.member}
              live={live}
              save={addMember}
              cancel={close}
            />
          ) : modal.kind === "copy" ? (
            <div className="formcontent">
              <h2>Copy previous plan?</h2>
              <p>
                Add {modal.rows.length} income and budget entries to{" "}
                {monthLabel(month)}. Expenses stay in their original month.
              </p>
              <div className="formbuttons">
                <button className="btn" onClick={close}>
                  Cancel
                </button>
                <button
                  className="btn purple"
                  disabled={working}
                  onClick={async () => {
                    try {
                      await importRows(modal.rows);
                      setModal(null);
                      notice("Monthly plan copied");
                    } catch (e) {
                      notice(e.message);
                    }
                  }}
                >
                  Copy plan
                </button>
              </div>
            </div>
          ) : modal.kind === "disconnect" ? (
            <div className="formcontent">
              <h2>Disconnect Supabase?</h2>
              <p>
                Sign out on this device and return to connection setup. Your household data stays in your Supabase project.
              </p>
              <div className="formbuttons">
                <button className="btn" onClick={close}>
                  Cancel
                </button>
                <button
                  className="btn purple"
                  onClick={async () => {
                    try {
                      if (pinned) return;
                      if (client)
                        unwrap(await client.auth.signOut({ scope: "local" }));
                      localStorage.removeItem("hearth.connection");
                      localStorage.removeItem("hearth.localOnly");
                      location.replace(location.pathname);
                    } catch (e) {
                      notice(e.message);
                    }
                  }}
                >
                  Switch workspace
                </button>
              </div>
            </div>
          ) : null}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={16} />
          {toast}
          <button aria-label="Dismiss" onClick={() => setToast("")}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
