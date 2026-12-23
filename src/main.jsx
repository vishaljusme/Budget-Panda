import {brand,enabled} from "./platform";
import React, {lazy, Suspense} from "react";
import {createRoot} from "react-dom/client";
import {hosted, makeClient, readConfig} from "./data";
import {workspaceTransport} from "./workspace-transport.js";
import {guestProject} from "./guest-link";
import {takeCallback,callbackFields} from "./project-auth";
import {initializeTheme} from "./ThemePicker";
import "./style.css";
import "./platform.css";
import "./glacier.css";
import "./motion.css";
import {motion} from "./motion.js";
import AccessCover from "./AccessCover";
const Welcome = lazy(() => import("./Welcome"));
import {workspaceChoice, rememberWorkspace} from "./workspace-choice.js";

const HostedAccess = lazy(() => import("./FamilyLogin"));
const Workspace = lazy(() => import("./Workspace").then(m => ({default:m.Workspace})));
const App = lazy(() => import("./Workspace").then(m => ({default:m.App})));
const Setup = lazy(() => import("./Account").then(m => ({default:m.Setup})));
const root = createRoot(document.getElementById("root"));
initializeTheme();
motion();
if(brand.name)document.title=brand.name;
function render(content) {
  root.render(<Suspense fallback={<main className="workspace-loading" role="status">
    <div className="bp-boot"><img src={brand.logo||"./panda-mark.webp"} width="44" height="44" alt=""/><span>Opening {brand.name||"Budget-Panda"}…</span><i aria-hidden="true"/></div>
  </main>}>{content}</Suspense>);
}
async function start() {
  const callback = takeCallback(location.href, clean => history.replaceState(history.state,"",clean));
  const query = new URLSearchParams(location.search);
  if((!enabled("groups")&&["guest","groups"].includes(query.get("area")))||(brand.guests===false&&query.get("area")==="guest")){
    render(<main className="access-page"><a className="btn" href="?workspace=choose">Groups unavailable · Return home</a></main>);return
  }
  const transport = workspaceTransport(location.href);
  if (transport !== "accounts") {
    const groups = transport === "local" && query.get("area") === "groups";
    history.replaceState(null, "", location.pathname + (groups ? "?area=groups" : ""));
    if (groups) {
      const {default:DeviceGroups} = await import("./DeviceGroups");
      render(<DeviceGroups/>);
    } else {
      const secure = new URL(location.pathname, location.origin);
      secure.protocol = "https:";
      render(<main className="panel errorpage"><h1>Open your secure workspace</h1>
        <p>Family accounts and guest sign-in require HTTPS. Open the address supplied by your workspace owner.</p>
        {location.protocol === "http:" && <a className="btn" href={secure.href}>Open HTTPS address</a>}
        {transport === "local" && <a className="btn" href="?area=groups">Open local test groups</a>}
      </main>);
    }
    return;
  }
  if(location.hash.startsWith("#trip-summary=")) {
    history.replaceState(null,"",location.pathname+"?area=guest"+(query.get("workspace")==="cloud"?"&workspace=cloud":""));
    query.set("area","guest");
  }
  if(query.get("area")==="groups" && !callback){
    const {default:DeviceGroups}=await import("./DeviceGroups");
    render(<DeviceGroups/>);return;
  }
  if(query.get("area")==="guest"){
    const {default:GuestPortal}=await import("./TripGuest");
    const useSite=hosted && query.get("workspace")!=="cloud";
    const confirmGuestProject = (origin, replacingKey) => new Promise(resolve => render(
      <main className="access-page"><div className="access-card"><AccessCover/><section className="access-fields">
        <h1>{replacingKey ? "Replace the saved project key?" : "Connect to this group?"}</h1>
        <p>{replacingKey ? <>This invitation has a different public key for <strong>{new URL(origin).host}</strong>. Confirm the change with your organizer. Cancelling keeps your saved key.</> : <>Your organizer’s invitation uses <strong>{new URL(origin).host}</strong> for guest sign-in. Check this address with your organizer before entering your email.</>}</p>
        <button className="btn purple" onClick={() => resolve(true)}>{replacingKey ? "Replace key and continue" : "Continue to group sign-in"}</button>
        <a className="btn" href={location.pathname}>Cancel</a>
      </section></div></main>));
    const config=useSite?null:await guestProject(readConfig(),location.href,localStorage,clean=>history.replaceState(null,"",clean),confirmGuestProject);
    render(<GuestPortal projectHost={config&&new URL(config.url).host} site={useSite} client={config?await makeClient(config,true):null} callback={callback}/>);
    return;
  }
  const choice = workspaceChoice(query, callback);
  if (choice === "device") {
    const {default:BrowserWorkspace} = await import("./BrowserWorkspace");
    render(<BrowserWorkspace/>);
    return;
  }
  if (choice === "choose") {
    render(<Welcome/>);
    return;
  }
  if (!callback && ["online","cloud"].includes(query.get("workspace"))) rememberWorkspace("online");
  const cloud = callback || query.has("setup") || query.get("workspace") === "cloud";
  if (hosted && !cloud) {
    render(<HostedAccess>{(account,logout) => <Workspace key={account.id} familyAccount={account} familyLogout={logout} session={{user:{id:account.id}}}/>}</HostedAccess>);
    return;
  }
  const project = readConfig();
  if (project.config) {
    render(<App {...project} client={await makeClient(project.config)} callback={callback}/>);
  } else {
    const setupLink = "?workspace=cloud&setup=1";
    const setupRequested = query.get("setup") === "1";
    render(<main className="access-page"><div className="access-card"><AccessCover/><section className="access-fields">
      {setupRequested ? <Setup standalone onConnect={async config => {
        localStorage.setItem("hearth.connection", JSON.stringify(config));
        if (!readConfig().config) throw Error("This browser could not save the connection. Ask the site administrator to configure the deployment.");
        const client = await makeClient(config);
        history.replaceState(null, "", location.pathname + "?workspace=cloud");
        render(<App config={config} pinned={false} client={client} callback={callback}/>);
      }}/> : <>
        <h1>Family sign-in</h1>
        <p>Connect your family’s Supabase project to sign in and sync across devices.</p>
        <a className="btn" href={setupLink}>Connection settings</a>
      </>}
      <a className="btn" href="?workspace=device">Use this browser</a>
      <a className="btn" href="?workspace=cloud&area=guest">Group guest sign-in</a>
      {hosted && <a className="btn" href="?workspace=online">Family sign-in</a>}
    </section></div></main>);
  }
}
// Opening another invitation in this tab can change only the fragment. Re-run
// startup so the previous guest identity and project cannot survive that handoff.
window.addEventListener("hashchange", () => {
  const fields = new URLSearchParams(location.hash.slice(1));
  if (["project","key","trip-summary",...callbackFields].some(field => fields.has(field))) {
    location.reload();
  }
});
start().catch(() => render(<main className="panel errorpage"><h1>Workspace unavailable</h1>
  <p>Check the workspace address or open a fresh sign-in or invitation link.</p>
  <a className="btn" href="?workspace=device">Use this browser</a>
  <a className="btn" href="?workspace=online">Return to sign-in</a></main>));
