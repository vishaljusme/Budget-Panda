import {HardDrive,Download,Trash2} from "lucide-react";
import React, {useEffect, useState} from "react";
import {openBrowserLedger} from "./browser-ledger.js";
import {rememberWorkspace} from "./workspace-choice.js";
import {Workspace} from "./Workspace";
import AccessCover from "./AccessCover";

export default function BrowserWorkspace() {
  const [device, setDevice] = useState(null), [failure, setFailure] = useState(""), [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true, current;
    setFailure("");
    openBrowserLedger().then(ledger => {
      if (!active) {ledger.close(); return;}
      current = ledger;
      rememberWorkspace("device");
      setDevice(ledger);
    }, error => { if (active) setFailure(error.message || "Could not open browser storage."); });
    return () => { active = false; current?.close(); };
  }, [retry]);
  if (device) return <Workspace key={device.id} device={device} DeviceSettings={BrowserSettings}/>;
  if (!failure) return <main className="workspace-loading" role="status">Opening your browser budget…</main>;
  return <main className="access-page"><div className="access-card"><AccessCover/><section className="access-fields">
    <h1>Browser storage unavailable</h1><p role="alert">{failure}</p>
    <button className="btn purple wide" onClick={() => setRetry(n=>n+1)}>Retry browser storage</button>
    <a className="btn wide" href="?workspace=online">Open online workspace</a>
  </section></div></main>;
}

function BrowserSettings({family, save, refresh, notice, onReports}) {
  const [name, setName] = useState(family.name), [original, setOriginal] = useState(family.name);
  const [confirm, setConfirm] = useState(false), [phrase, setPhrase] = useState("");
  const [error,setError] = useState(""), [busy,setBusy] = useState(false);
  useEffect(() => {setName(family.name);setOriginal(family.name);}, [family.name]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);setError("");
    try {
      await save({action:"renameHousehold",name,previous:original});refresh();notice("Household name saved");
    } catch(e) {setError(e.message);} finally {setBusy(false);}
  }
  async function clear() {
    if (phrase !== "CLEAR" || busy) return;
    setError("");setBusy(true);
    try {
      await save({action:"clearHousehold"});rememberWorkspace("choose");location.replace(location.pathname+"?workspace=choose");
    } catch(e) {setError(e.message);setBusy(false);}
  }
  return <section className="panel bp-section bp-local"><h2><HardDrive size={20}/>Browser storage</h2>
      <p>Your budget stays in this browser profile on this site. Anyone using this profile can open it. Clearing site data or ending a private browsing session can erase it.</p>
      <form className="formcontent browser-household-name" onSubmit={submit}>
        <label>Household name<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
        <button className="btn" disabled={busy || !name.trim() || name.trim() === family.name}>Save household name</button>
      </form>
      {onReports&&<button className="textlink" onClick={onReports}><Download size={15}/>Export a monthly CSV or PDF</button>}
      <div className="bp-danger">
      <h3><Trash2 size={16}/>Clear this browser budget</h3><p>This removes the local household, its entries, schedules, bills and linked groups.</p>
      {confirm ? <div className="formcontent"><label>Type CLEAR to confirm<input value={phrase} onChange={e=>setPhrase(e.target.value)} autoComplete="off"/></label>
        <div className="formbuttons"><button className="btn" disabled={busy} onClick={()=>{setConfirm(false);setPhrase("");}}>Cancel</button>
          <button className="btn removal-confirm" disabled={busy||phrase !== "CLEAR"} onClick={clear}>Erase browser budget</button></div></div> :
        <button className="btn removal-link" onClick={()=>setConfirm(true)}>Clear browser budget</button>}
      </div>
      {error && <p role="alert" className="feedback bad">{error}</p>}
    </section>;
}
