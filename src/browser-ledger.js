// One household per browser profile and site origin. Transactions commit the
// current value and the change together, so competing tabs cannot lose edits.
import { monthEnd, sameRecord, slim, stableId, uid } from "./data.js";

import {transferLimit} from "./payday.js";
import {monthLedger} from "./recurrence.js";
import {mergeOrganizerRows, organizerRows} from "./organizer-ledger.js";

const dbName = "budget-panda.household";
const settingsKey = "household";
const allStores = ["settings", "records", "series", "documents"];
const changedKey = "budget-panda.household.changed";
const idPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const monthPattern = /^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/;
const conflict = () => Error("This entry changed in another tab. Close the editor, refresh and try again.");
const storageError = () => Error("Browser storage is unavailable or full. Allow site storage or free some space, then retry.");

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function openDatabase() {
  return new Promise((resolve, reject) => {
    let request;
    try { request = indexedDB.open(dbName, 1); } catch { reject(storageError()); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore("settings");
      db.createObjectStore("records", {keyPath:"id"}).createIndex("date", "date");
      db.createObjectStore("series", {keyPath:"id"});
      db.createObjectStore("documents", {keyPath:"id"});
    };
    let blocked = false;
    request.onblocked = () => { blocked = true; reject(Error("Close other Budget-Panda tabs, then retry opening browser storage.")); };
    request.onerror = () => reject(storageError());
    request.onsuccess = () => {
      if (blocked) { request.result.close(); return; }
      resolve(request.result);
    };
  });
}
async function transact(db, names, mode, task) {
  let tx;
  try { tx = db.transaction(names, mode); } catch { throw storageError(); }
  const completed = new Promise(resolve => {
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => resolve(false);
  });
  try {
    const value = await task(tx);
    if (!await completed) throw storageError();
    return value;
  } catch (error) {
    try { tx.abort(); } catch { /* Already finished. */ }
    await completed;
    if (error instanceof DOMException) throw storageError();
    throw error;
  }
}
// Read only group documents on explicit import, without initializing a new household.
export async function readHouseholdGroups() {
  const db = await openDatabase();
  try {
    const docs = await transact(db, ["documents"], "readonly", tx =>
      result(tx.objectStore("documents").getAll()));
    return docs.filter(doc => doc.body?.kind === "trip");
  } finally { db.close(); }
}

function textValue(value, max) {
  return typeof value === "string" && !value.includes("\0") && [...value].length <= max;
}
function validName(value) {
  if (!textValue(value, 80) || !value.trim()) throw Error("Enter a name of 1 to 80 characters.");
  return value.trim();
}
function validateRow(row, members, previousOwner) {
  const date = new Date(row.date + "T12:00:00Z");
  if (!idPattern.test(row.id) || !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || row.date < "1900-01-01" ||
      !Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10) !== row.date) throw Error("Choose a valid entry date.");
  if (!["income","plan","expense"].includes(row.kind) || !textValue(row.category,100) || !row.category.trim() ||
      !textValue(row.type,100) || !row.type.trim() || !textValue(row.notes,2000)) throw Error("Check the entry category, type and notes.");
  const scaled = row.amount * 100;
  if (!Number.isFinite(row.amount) || row.amount < 0 || row.amount > 999999999.99 ||
      Math.abs(scaled - Math.round(scaled)) > 0.00002) throw Error("Enter an amount with up to two decimal places.");
  if (row.member_id ? !members.some(m => m.id === row.member_id && (!m.removed || m.id === previousOwner)) : row.kind !== "plan")
    throw Error("Choose a household member for this entry.");
  if (row.is_shared && row.kind !== "expense") throw Error("Only expense entries can use shared spending.");
}
function subscribe(refresh) {
  const storage = event => { if (event.key === changedKey || event.key === null) refresh(); };
  const visible = () => { if (document.visibilityState === "visible") refresh(); };
  window.addEventListener("storage", storage);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", visible);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", visible);
  };
}

export async function openBrowserLedger() {
  const db = await openDatabase();
  db.onversionchange = () => db.close();
  let workspace;
  try {
    workspace = await transact(db, ["settings"], "readwrite", async tx => {
      const settings = tx.objectStore("settings");
      const saved = await result(settings.get(settingsKey));
      if (saved) return saved;
      const family = {id:uid(), name:"My household"};
      const owner = {id:uid(), family_id:family.id, name:"Me", role:"master"};
      const initial = {family, ownerId:owner.id, members:[owner]};
      await result(settings.add(initial, settingsKey));
      return initial;
    });
  } catch (error) { db.close(); throw error; }

  const familyId = workspace.family.id;
  async function run(names, mode, task) {
    const value = await transact(db, ["settings", ...names], mode, async tx => {
      const current = await result(tx.objectStore("settings").get(settingsKey));
      if (current?.family.id !== familyId) throw Error("This browser budget was cleared in another tab. Reopen the browser workspace.");
      return task(tx, current);
    });
    if (mode === "readwrite") {
      try { localStorage.setItem(changedKey, uid()); } catch { /* Focus refresh still works. */ }
    }
    return value;
  }
  async function monthData(month) {
    if (!monthPattern.test(month)) throw Error("Choose a valid budget month.");
    return run(["records","series","documents"], "readonly", async (tx, current) => {
      const range = IDBKeyRange.bound(month+"-01", monthEnd(month));
      const [records,series,docs] = await Promise.all([
        result(tx.objectStore("records").index("date").getAll(range)),
        result(tx.objectStore("series").getAll()), result(tx.objectStore("documents").getAll()),
      ]);
      const members = current.members.filter(m => !m.removed);
      return {family:current.family, me:members.find(m => m.id === current.ownerId), members, records, series, docs};
    });
  }
  async function request(input) {
    if (typeof input === "string") return monthData(input);
    if (input.familyId && input.familyId !== familyId) throw conflict();
    switch (input.action) {
      case "moveBudget": {
        const {from,to,paise:n}=input;
        if(!from||!to||typeof from.date!=="string"||!monthPattern.test(from.date.slice(0,7))||
            !Number.isSafeInteger(n)||n<=0)throw conflict();
        const month=from.date.slice(0,7);
        // The planner displays recurring occurrences and paid organizer entries.
        // Compute the identical projection outside IndexedDB (Web Crypto is
        // asynchronous and could deactivate a transaction). Recheck every input
        // to that projection under a single write transaction before committing.
        const snapshot=await monthData(month);
        const monthly=await monthLedger(snapshot.records,snapshot.series,month,stableId);
        const projected=mergeOrganizerRows(monthly,await organizerRows(snapshot.docs,month,familyId,stableId));
        const a=projected.find(r=>r.id===from.id),b=projected.find(r=>r.id===to.id);
        if(!a||!b||!sameRecord(a,from)||!sameRecord(b,to)||n>transferLimit(a,b,projected))throw conflict();
        return run(["records","series","documents"], "readwrite", async (tx,current)=>{
          const store=tx.objectStore("records");
          const [records,series,docs]=await Promise.all([
            result(store.index("date").getAll(IDBKeyRange.bound(month+"-01",monthEnd(month)))),
            result(tx.objectStore("series").getAll()),
            result(tx.objectStore("documents").getAll()),
          ]);
          if(JSON.stringify(records)!==JSON.stringify(snapshot.records)||
             JSON.stringify(series)!==JSON.stringify(snapshot.series)||
             JSON.stringify(docs)!==JSON.stringify(snapshot.docs))throw conflict();
          for(const [row,delta] of [[a,-n],[b,n]]) {
            const next={...row,amount:(Math.round(row.amount*100)+delta)/100};
            validateRow(next,current.members);
            await result(store.put(next));
          }
          return true;
        });
      }
      case "saveRecord":
      case "deleteRecord":
        return run(["records"], "readwrite", async (tx, current) => {
          const store = tx.objectStore("records");
          const row = slim(input.row);
          const stored = await result(store.get(row.id));
          if (input.old ? !stored || !sameRecord(stored, input.old) || input.old.id !== row.id : !!stored) throw conflict();
          if (input.old && Object.hasOwn(input,"priorReceipt") && (stored.receipt||null)!==(input.priorReceipt||null)) throw conflict();
          if (input.action === "deleteRecord") {
            if (!input.old) throw conflict();
            return result(store.delete(row.id));
          }
          validateRow(row,current.members,stored?.member_id);
          const image=input.receipt===undefined?stored?.receipt:input.receipt;
          if(image!=null){
            if(typeof image!=="string"||image.length>1450000||!/^data:image\/jpeg;base64,[0-9A-Za-z+/]+={0,2}$/.test(image))throw Error("Invalid receipt image.");
            row.receipt=image;
          }
          return result(store.put({...row,family_id:familyId}));
        });
      case "saveSeries":
        return run(["series","records"], "readwrite", async (tx, current) => {
          const {id,revision,source,kind,owner,events} = input.change;
          const store = tx.objectStore("series");
          const prior = await result(store.get(id));
          if ((prior?.revision || 0) !== revision) throw conflict();
          if (!idPattern.test(id) || !Array.isArray(events) || !events.length) throw Error("Check the monthly schedule.");
          for (const event of events) {
            if (!monthPattern.test(event.from) || !["future","once"].includes(event.scope) ||
                (event.until && (!monthPattern.test(event.until) || event.until < event.from))) throw Error("Check the schedule dates.");
            if (event.row) {
              if (event.row.kind !== kind || event.row.member_id !== owner || !Number.isInteger(event.row.day) ||
                  event.row.day < 1 || event.row.day > 31) throw Error("Check the scheduled entry.");
              validateRow({...event.row,id,date:event.from+"-01"},current.members,prior?.member_id);
            }
          }
          if (source) {
            const records = tx.objectStore("records");
            const original = await result(records.get(source.id));
            if (!original || !sameRecord(original,source)) throw conflict();
            if(original.receipt)throw Error("Save the entry without its receipt before making a schedule.");
            await result(records.delete(source.id));
          }
          return result(store.put({id, family_id:familyId, member_id:owner, kind, events, revision:revision+1}));
        });
      case "import":
        return run(["records"], "readwrite", async (tx, current) => {
          const store = tx.objectStore("records");
          let inserted = 0, skipped = 0;
          for (const inputRow of input.records) {
            const row = slim(inputRow);
            const previous = await result(store.get(row.id));
            validateRow(row,current.members,previous?.member_id);
            if (previous) {
              if (!sameRecord(previous,row)) throw Error("An imported ID conflicts with an existing entry. No rows were imported.");
              skipped++;
            } else {
              await result(store.add({...row,family_id:familyId}));
              inserted++;
            }
          }
          return {inserted,skipped};
        });
      case "saveMember":
      case "removeProfile":
      case "renameHousehold":
        return run(input.action === "removeProfile" ? ["documents"] : [], "readwrite", async (tx, current) => {
          if (input.action === "renameHousehold") {
            if (input.previous !== current.family.name) throw conflict();
            current.family.name = validName(input.name);
          } else {
            const existing = current.members.find(m => m.id === input.id && !m.removed);
            if (input.id && (!existing || input.previous !== existing.name)) throw conflict();
            if (input.action === "removeProfile") {
              if (!existing || existing.role === "master") throw Error("Choose a household member to remove.");
              existing.removed = true;
              existing.name = "Removed member";
              const store = tx.objectStore("documents");
              for (const doc of await result(store.getAll())) {
                if (doc.body?.kind !== "trip" ||
                    !doc.body.participants?.some(p => p.member_id === existing.id)) continue;
                for (const p of doc.body.participants) {
                  if (p.member_id !== existing.id) continue;
                  p.name = existing.name;
                  p.inactive = true;
                  delete p.guest_email;
                  delete p.trip_login_email;
                }
                doc.revision++;
                await result(store.put(doc));
              }
            } else {
              const name = validName(input.name);
              if (current.members.some(m => !m.removed && m !== existing && m.name.toLowerCase() === name.toLowerCase()))
                throw Error("Choose a distinct profile name.");
              if (existing) existing.name = name;
              else current.members.push({id:uid(), family_id:familyId, role:"member", name});
            }
          }
          return result(tx.objectStore("settings").put(current,settingsKey));
        });
      case "organizerSave":
        return run(["documents"], "readwrite", async tx => {
          const store = tx.objectStore("documents");
          const prior = await result(store.get(input.id));
          if ((prior?.revision || 0) !== input.revision) throw conflict();
          const next = {id:input.id, revision:input.revision+1, body:input.body};
          await result(store.put(next));
          return {revision:next.revision};
        });
      case "clearHousehold":
        return run(allStores.slice(1), "readwrite", tx => Promise.all(allStores.map(name => result(tx.objectStore(name).clear()))));
      default:
        throw Error("This action requires a synced family account.");
    }
  }
  return {id:familyId, request, subscribe, close:() => db.close()};
}
