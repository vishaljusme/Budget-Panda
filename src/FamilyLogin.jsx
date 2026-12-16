import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Database,
  Fingerprint,
  House,
  KeyRound,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import AccessCover from "./AccessCover";
import { hostedSessionRequest } from "./family-auth";

const channelName = "hearth.private.session";
function useHostedSession() {
  const [auth, setAuth] = useState({ status: "checking", account: null });
  const generation = useRef(0),
    controller = useRef(null),
    saving = useRef(false);
  const check = useCallback(async (lockScreen = false) => {
    if (saving.current && !lockScreen) return;
    const seq = ++generation.current;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    if (lockScreen) setAuth({ status: "checking", account: null });
    try {
      const result = await hostedSessionRequest(null, ctrl.signal);
      if (seq === generation.current) setAuth(result);
    } catch (e) {
      if (!ctrl.signal.aborted && seq === generation.current)
        setAuth({ status: "error", account: null, message: e.message });
    }
  }, []);
  useEffect(() => {
    const sync = () => {
      void check(true);
    };
    const focus = () => {
      if (!document.hidden) void check();
    };
    const restored = (e) => {
      if (e.persisted) sync();
    };
    const otherTab = (e) => {
      if (e.key === channelName) sync();
    };
    window.addEventListener("storage", otherTab);
    window.addEventListener("pageshow", restored);
    window.addEventListener("hearth-family-expired", sync);
    document.addEventListener("visibilitychange", focus);
    sync();
    return () => {
      ++generation.current;
      controller.current?.abort();
      window.removeEventListener("storage", otherTab);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("hearth-family-expired", sync);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [check]);
  async function change(payload) {
    if (saving.current) throw Error("A session change is already in progress.");
    saving.current = true;
    const seq = ++generation.current;
    controller.current?.abort();
    try {
      const result = await hostedSessionRequest(payload);
      if (seq === generation.current) setAuth(result);
      else void check(true);
      try {
        localStorage.setItem(channelName, crypto.randomUUID());
      } catch {}
    } finally {
      saving.current = false;
    }
  }
  return { auth, change, check };
}
function FamilySignIn({ auth, change, retry }) {
  const [mode, setMode] = useState("login"),
    [family, setFamily] = useState(""),
    [name, setName] = useState("");
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const rotate = auth.status === "rotate",
    create = mode === "create" && !rotate;
  function choose(next) {
    setMode(next);
    setError("");
    setPassword("");
    setConfirm("");
    setFamily("");
    setName("");
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if ((rotate || create) && password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await change(
        rotate
          ? { action: "password", password }
          : {
              action: create ? "create" : "login",
              family: family.trim(),
              name: name.trim(),
              password,
            },
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function quit() {
    setError("");
    setBusy(true);
    try {
      await change({ action: "logout" });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="access-page">
      <div className="access-card">
        <AccessCover />
        <section className="access-fields authform">
          {auth.status === "checking" ? (
            <div role="status">
              <div className="section-icon lilac">
                <ShieldCheck />
              </div>
              <h1>Checking your session…</h1>
            </div>
          ) : auth.status === "error" ? (
            <div role="alert">
              <div className="section-icon peach">
                <KeyRound />
              </div>
              <h1>Couldn’t open your session</h1>
              <p>{auth.message}</p>
              <button type="button" className="btn" onClick={() => retry(true)}>
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="section-icon lilac">
                {rotate ? <KeyRound /> : create ? <House /> : <Fingerprint />}
              </div>
              <h1>
                {rotate
                  ? "Choose your new password"
                  : create
                    ? "Create a family"
                    : "Sign in to Budget-Panda"}
              </h1>
              <p>
                {rotate
                  ? "Set a new password to open your records."
                  : create
                    ? "Create a separate household and its first master login."
                    : "Enter your family name, profile name and password."}
              </p>
              <form onSubmit={submit}>
                {rotate ? (
                  <p className="family-profile-chip">
                    <UsersRound size={15} />
                    {auth.account.name}
                  </p>
                ) : (
                  <>
                    <label>
                      Family name
                      <input
                        required
                        maxLength={80}
                        autoComplete="organization"
                        value={family}
                        onChange={(e) => {
                          setFamily(e.target.value);
                          setPassword("");
                        }}
                      />
                    </label>
                    <label>
                      {create ? "Master profile name" : "Profile name"}
                      <input
                        required
                        maxLength={80}
                        autoComplete="username"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setPassword("");
                        }}
                      />
                    </label>
                  </>
                )}
                <label>
                  {rotate || create ? "New password" : "Password"}
                  <input
                    type="password"
                    required
                    minLength={rotate || create ? 12 : 1}
                    maxLength={128}
                    autoComplete={
                      rotate || create ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                {(rotate || create) && (
                  <>
                    <p className="fieldnote">Use at least 12 characters.</p>
                    <label>
                      Confirm password
                      <input
                        type="password"
                        required
                        maxLength={128}
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                      />
                    </label>
                  </>
                )}
                {error && (
                  <div role="alert" className="feedback bad">
                    {error}
                  </div>
                )}
                <button disabled={busy} className="btn purple wide">
                  {busy
                    ? "Please wait…"
                    : rotate
                      ? "Save password"
                      : create
                        ? "Create family"
                        : "Sign in"}
                </button>
              </form>
              <div className="authlinks">
                {rotate ? (
                  <button type="button" disabled={busy} onClick={quit}>
                    Sign out
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => choose(create ? "login" : "create")}
                  >
                    {create ? "Back to sign in" : "Create a new family"}
                  </button>
                )}
              </div>
            </>
          )}
          {!rotate && <a className="btn wide" href="?workspace=device">Use this browser</a>}
          {!rotate && <a className="btn wide" href="?area=guest">Group guest sign-in</a>}
          {!rotate && (
            <a className="textlink configlink" href="?workspace=cloud">
              <Database size={15} />
              Open a Supabase workspace
            </a>
          )}
        </section>
      </div>
    </main>
  );
}
export function HostedAccess({ children }) {
  const { auth, change, check } = useHostedSession();
  if (auth.status === "active")
    return (
      <React.Fragment key={auth.account.family_id + "/" + auth.account.id}>
        {children(auth.account, () => change({ action: "logout" }))}
      </React.Fragment>
    );
  return (
    <FamilySignIn
      key={auth.status + ":" + (auth.account?.id || "")}
      auth={auth}
      change={change}
      retry={check}
    />
  );
}
export function PasswordSettings() {
  const [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [status, setStatus] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setError("");
    setStatus("");
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await hostedSessionRequest({
        action: "password",
        currentPassword: current,
        password,
      });
      setCurrent("");
      setPassword("");
      setConfirm("");
      setStatus("Your password has been updated.");
      try {
        localStorage.setItem(channelName, crypto.randomUUID());
      } catch {}
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel setup">
      <span className="section-icon lilac">
        <KeyRound />
      </span>
      <h2>Change your password</h2>
      <form onSubmit={save}>
        <label>
          Current password
          <input
            type="password"
            required
            autoComplete="current-password"
            maxLength={128}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          New password
          <input
            type="password"
            required
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <p className="fieldnote">Use 12–128 characters.</p>
        <label>
          Confirm new password
          <input
            type="password"
            required
            maxLength={128}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        {error && (
          <div role="alert" className="feedback bad">
            {error}
          </div>
        )}
        {status && (
          <div role="status" className="feedback okay">
            {status}
          </div>
        )}
        <button className="btn purple" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </button>
      </form>
    </section>
  );
}
export default HostedAccess;
