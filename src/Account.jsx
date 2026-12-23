import {brand,profile,enabled,preferences,translate} from "./platform";
import {Alternate} from "./Identity";
import {RegionalFields,regionalParams} from "./Preferences";
import AccessCover from "./AccessCover";
import React, { useState } from "react";
import {
  Database,
  CheckCircle2,
  ChevronDown,
  Download,
  KeyRound, Eye, EyeOff,
  HousePlus,
  Users,
  ShieldCheck,
  LogIn,
  PlugZap,
  ArrowUpRight,
} from "lucide-react";
import {saveDoc} from './organizer-store.js';
import { today, uid, asset, publicConfig, testConfig, unwrap } from "./data";
import { serviceCall } from "./service-message.js";
import { sameConfig } from "./project-auth.js";
export function Setup({ config, onConnect, pinned, onCancel, standalone = false }) {
  const Heading = standalone ? "h1" : "h2";
  const [url, setUrl] = useState(config?.url || ""),
    [key, setKey] = useState(config?.key || ""),
    [tested, setTested] = useState(null),
    [busy, setBusy] = useState(false),
    [err, setErr] = useState("");
  let candidate;
  try {
    candidate = publicConfig(url, key);
  } catch {}
  const checked = sameConfig(tested, candidate);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const c = publicConfig(url, key);
      if (checked && !pinned) await onConnect(c);
      else {
        await testConfig(c);
        if (standalone && !pinned) await onConnect(c);
        else setTested(c);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="setup bp-connection">
      <div className="section-icon lilac">
        <Database size={22} />
      </div>
      <Heading>{pinned?"Workspace connection":"Connect Supabase"}</Heading>
      {pinned?<><p>Your administrator manages this connection. Test it here if you have trouble syncing.</p>
        <div className="bp-address"><code>{config?.url}</code></div></>:
      <><p>Connect your project to share a household and sync records across devices.</p>
      <details className="bp-disclose"><summary><ChevronDown size={16}/>Setup checklist and database SQL</summary>
      <ol className="setupsteps">
        <li>
          Create a Supabase project with email and password sign-in enabled.
        </li>
        <li>
          Run the{" "}
          <a href={asset("setup.sql")} download>
            database setup SQL <Download size={13} />
          </a>{" "}
          in its SQL Editor.
        </li>
        <li>
          Set your deployed URL in Authentication → URL Configuration. Configure
          an SMTP sender for invitation sign-ups and password recovery.
        </li>
      </ol></details></>}
      <form onSubmit={submit}>
        {!pinned&&<><label>
          Project URL
          <input
            type="url"
            placeholder="https://your-project.supabase.co"
            required
            readOnly={pinned || busy}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setTested(null);
              setErr("");
            }}
          />
        </label>
        <label>
          Publishable key
          <input
            autoComplete="off"
            spellCheck="false"
            maxLength="4096" placeholder="sb_publishable_…"
            required
            readOnly={pinned || busy}
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setTested(null);
              setErr("");
            }}
          />
        </label>
        <p className="fieldnote">
          Use a publishable or legacy anon key only. Switching projects signs out the previous account on this device.
        </p></>}
        {checked && (
          <div role="status" className="feedback okay">
            <CheckCircle2 size={17} />
            Auth and database schema verified.
          </div>
        )}
        {err && (
          <div role="alert" className="feedback bad">
            {err}
          </div>
        )}
        <div className="formbuttons">
          {onCancel && (
            <button className="btn" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="btn purple" disabled={busy}>
            {checked ? <CheckCircle2 size={16} /> : <PlugZap size={16} />}{" "}
            {busy
              ? "Testing…"
              : standalone && !pinned ? "Verify and continue to sign in"
              : checked && !pinned
                ? "Save connection"
                : "Test connection"}
          </button>
        </div>
      </form>
    </div>
  );
}
export function Login({
  client,
  projectUrl,
  callbackMessage,
  onSettings,
  recovery,
  onRecovered,
  onCancelRecovery, onInvitation,
}) {
  const [mode, setMode] = useState("login"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible,reveal] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    if(busy)return;
    reveal(false);
    setBusy(true);
    setError("");
    setMsg("");
    try {
      const redirectTo = location.origin + location.pathname;
      if (recovery) {
        unwrap(await serviceCall(() => client.auth.updateUser({ password })));
        onRecovered();
      } else if (mode === "signup") {
        const d = unwrap(
          await serviceCall(() => client.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: redirectTo },
          })),
        );
        if (!d.session)
          setMsg("Open the confirmation email in this browser, then sign in.");
      } else if (mode === "reset") {
        unwrap(await serviceCall(() => client.auth.resetPasswordForEmail(email, { redirectTo })));
        setMsg(
          "If an account exists, a recovery link will arrive by email. Open it in this browser.",
        );
      } else {
        unwrap(await serviceCall(() => client.auth.signInWithPassword({ email, password })));
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function change(m) {
    reveal(false);
    setPassword("");
    setMode(m);
    setMsg("");
    setError("");
  }
  return (
    <div className="access-card">
      <AccessCover />
      <section className="access-fields authform">
        <div className="section-icon lilac">
          <KeyRound size={23} />
        </div>
        <h1>
          {recovery
            ? "Choose a new password"
            : mode === "signup"
              ? "Create an account"
              : mode === "reset"
                ? "Reset your password"
                : "Welcome back"}
        </h1>
        <p>
          {recovery
            ? "Set a password for your account."
            : mode === "signup"
              ? "Create or join your family after signing up."
              : "Sign in to your family workspace."}
        </p>
        {callbackMessage && (
          <div role="alert" className="feedback bad">
            {callbackMessage}
          </div>
        )}
        <form onSubmit={submit}>
          {!recovery && (
            <label>
              Email address
              <input
                type="email"
                required
                value={email}
                autoComplete="email"
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          {(recovery || mode !== "reset") && (
            <><div className="bp-secret">
            <label>
              Password
              <input
                type={visible?"text":"password"}
                spellCheck={false} autoCapitalize="none"
                aria-describedby={mode==="signup"||recovery?"password-hint":undefined}
                minLength={mode === "signup" || recovery ? (profile.auth?.minPassword||8) : 1}
                required
                autoComplete={
                  mode === "signup" || recovery
                    ? "new-password"
                    : "current-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button type="button" disabled={busy} aria-label={visible?"Hide password":"Show password"} onClick={()=>reveal(!visible)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button>
            </div>
            {(recovery||mode==="signup")&&<p className="fieldnote" id="password-hint">Use at least {profile.auth?.minPassword||8} characters.</p>}</>
          )}
          {error && (
            <div className="feedback bad" role="alert">
              {error}
            </div>
          )}
          {msg && (
            <div className="feedback okay" role="status">
              {msg}
            </div>
          )}
          <button className="btn purple wide" aria-busy={busy} disabled={busy}>
            {busy
              ? "Please wait…"
              : recovery
                ? "Save password"
                : mode === "signup"
                  ? "Create account"
                  : mode === "reset"
                    ? "Send recovery email"
                    : "Sign in"}
          </button>
        </form>
        {!recovery&&mode==="login"&&<Alternate onInvitation={onInvitation} client={client} email={email}/>}
        {!recovery && (
          <div className="authlinks">
            <button
              disabled={busy} hidden={mode==="login"&&profile.auth?.registration==="invite"} onClick={() => change(mode === "login" ? "signup" : "login")}
            >
              {mode === "login" ? "Create an account" : "Back to sign in"}
            </button>
            {mode === "login" && (
              <button disabled={busy} onClick={() => change("reset")}>Forgot password?</button>
            )}
          </div>
        )}
        <div className="bp-access-paths">
        {!recovery && <a className="btn" href="?workspace=device">Use this browser</a>}
        {!recovery && brand.guests!==false && <a className="btn" href="?workspace=cloud&area=guest">Group guest sign-in</a>}
        <p className="fieldnote bp-project-name">
          {profile.mode==="postgres"?"Workspace":"Supabase project"} · {new URL(projectUrl).host}
        </p>
        </div>
        {recovery
          ? <button className="textlink configlink" disabled={busy} onClick={onCancelRecovery}>Cancel and sign out</button>
          : <button className="textlink configlink" onClick={onSettings}>
              <Database size={14} /> Connection settings
            </button>}
      </section>
    </div>
  );
}
export function Onboard({ client, refresh, onLogout }) {
  const [p,set]=useState(()=>preferences("onboard"));
  const [account,setAccount]=useState(""),[opening,balance]=useState("0");
  const [mode, setMode] = useState("create"),
    [family, setFamily] = useState(""),
    [name, setName] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      unwrap(
        await client.rpc(
          mode === "create" ? "hearth_create_family" : "hearth_join_family",
          mode === "create"
            ? { p_name: family.trim(), p_display_name: name.trim() }
            : {
                p_display_name: name.trim(),
                ...(family.trim() ? { p_family_name: family.trim() } : {}),
              },
        ),
      );
      try{
        const u=(await client.auth.getSession()).data.session.user;
        const {data:m}=await client.from("members").select("id,family_id").eq("user_id",u.id).single();
        if(m){
          if(mode==="create"&&brand.regions){const r=await client.rpc("bp_set_region",regionalParams(p,m.family_id));if(r.error)throw Error()}
          if(mode==="create"&&enabled("accounts")&&account.trim()){
            await saveDoc({client,familyId:m.family_id},uid(),0,{kind:"bp3",type:"Bank",name:account.trim(),amount:Math.round(Number(opening)*100),updated:today()});
          }
          localStorage.setItem("bp.locale.1."+new URL(client.supabaseUrl).origin+"."+m.id,JSON.stringify(p));
        }
      }catch{window.alert("Membership saved. Check Accounts and your regional preferences in Settings.")}
      refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="onboarding panel">
      <div className="section-icon lilac">
        <HousePlus />
      </div>
      <h2>Your family workspace</h2>
      <div className="seg">
        <button
          className={mode === "create" ? "active" : ""}
          onClick={() => {
            setMode("create");
            setFamily("");
            setErr("");
          }}
        >
          Create a family
        </button>
        <button
          hidden={brand.families===false}
          className={mode === "join" ? "active" : ""}
          onClick={() => {
            setMode("join");
            setFamily("");
            setErr("");
          }}
        >
          Join a family
        </button>
      </div>
      <p>
        {mode === "create"
          ? "You’ll be the family master and can manage all member details and records."
          : "Sign in with the verified email address your family master invited."}
      </p>
      <form onSubmit={submit}>
        <label>
          Your name
          <input
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Family name{mode === "join" ? " (optional)" : ""}
          <input
            required={mode === "create"}
            maxLength={80}
            value={family}
            onChange={(e) => setFamily(e.target.value)}
          />
        </label>
        {err && (
          <p className="feedback bad" role="alert">
            {err}
          </p>
        )}
        <details className="bp-spread" open={Boolean(brand.currency&&brand.currency!=="INR")}><summary>{translate("Your preferences",p.language)}</summary>
          <RegionalFields p={p} set={set} locked={mode==="join"&&brand.regions}/>
          {mode==="create"&&enabled("accounts")&&<div className="bp-region"><label>First bank account (optional)<input maxLength="64" placeholder="Everyday account" value={account} onChange={e=>setAccount(e.target.value)}/></label>
          {account.trim()&&<label>Opening balance (INR)<input type="number" step=".01" min="0" max="999999999.99" value={opening} onChange={e=>balance(e.target.value)}/></label>}</div>}
          <p>Android launcher address · <code>{location.origin}</code></p>
        </details>
        <div className="formbuttons">
          <button className="btn" type="button" onClick={onLogout}>
            Sign out
          </button>
          <button className="btn purple" disabled={busy}>
            {busy
              ? "Saving…"
              : mode === "create"
                ? "Create family"
                : "Accept invitation"}
          </button>
        </div>
      </form>
    </section>
  );
}
