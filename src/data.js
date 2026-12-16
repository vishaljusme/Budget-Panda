import {brand} from "./platform.js";
import {serviceMessage} from "./service-message.js";
import { projectFetch, resolveProject } from "./project-auth.js";
export { publicConfig } from "./project-auth.js";
export const hosted = import.meta.env.VITE_HEARTH_HOSTED === "1";
export const asset = (file) => new URL("./" + file, document.baseURI).href;
export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // A LAN deployment may have getRandomValues without randomUUID.
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
const indiaDate = new Intl.DateTimeFormat("sv-SE", {timeZone:brand.timezone||"Asia/Kolkata"});
const monthFormat = new Intl.DateTimeFormat("en-IN",{month:"long",year:"numeric"});
export const today = () => indiaDate.format(new Date());
export const initialMonth = today().slice(0,7);
export const monthLabel = month => monthFormat.format(new Date(month+"-15T12:00:00"));
const currency = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
export const money = n => currency.format(n);
export const types = [
  "Family Expense",
  "Investment",
  "Savings",
  "Debt",
  "Transport Expense",
  "Personal Expense",
  "Education",
  "Salary",
  "Other",
];
export const kinds = { income: "Income", plan: "Budget", expense: "Expense" };
export const total = (rows, kind) =>
  rows
    .filter((r) => r.kind === kind)
    .reduce((sum, r) => sum + Math.round(r.amount * 100), 0) / 100;
export const monthEnd = (m) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10);
export const previousMonth = (m) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1))
    .toISOString()
    .slice(0, 7);
export function readConfig() {
  return resolveProject({
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  }, localStorage);
}
export async function makeClient(c, guest = false) {
  const {createClient} = await import("@supabase/supabase-js");
  return createClient(c.url, c.key, {
    global: { fetch: projectFetch(c.url) },
    auth: {
      storageKey: (guest ? "budget-panda-trip-guest-" : "hearth-auth-") + new URL(c.url).host,
      flowType: "pkce",
      detectSessionInUrl: false,
    },
  });
}
export async function testConfig(c) {
  const send = projectFetch(c.url),
    signal = AbortSignal.timeout(12000);
  const auth = await send(c.url + "/auth/v1/settings", {
    headers: { apikey: c.key },
    signal,
  });
  if (!auth.ok)
    throw Error(
      "Auth connection failed. Check the project URL and public key.",
    );
  const {createClient} = await import("@supabase/supabase-js");
  const test = createClient(c.url, c.key, {
    global: { fetch: send },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "hearth-test",
    },
  });
  const { data, error } = await test.rpc("hearth_client_status").abortSignal(signal);
  if (error || !Number.isInteger(data) || data < 7)
    throw Error(
      "Auth is reachable. Apply the 2.0.2 SQL update for an existing 2.0.1 project or run setup.sql for a new project. Then test again.",
    );
  return true;
}
export function unwrap({ data, error }) {
  if (error) throw Error(serviceMessage(error));
  return data;
}
export async function readFamily(client, user) {
  const me = unwrap(
    await client
      .from("members")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
  );
  if (!me) return null;
  const [f, m] = await Promise.all([
    client.from("families").select("*").eq("id", me.family_id).single(),
    client
      .from("members")
      .select("*")
      .eq("family_id", me.family_id)
      .order("name"),
  ]);
  const region=brand.regions?unwrap(await client.from("bp_workspace").select("*").eq("family_id",me.family_id).maybeSingle()):null;
  return { region, family: unwrap(f), me, members: unwrap(m).filter(member=>!member.removed) };
}
export async function readRows(client, familyId, month) {
  let out = [],
    offset = 0;
  const limit = 500;
  while (true) {
    const page = unwrap(
      await client
        .from("records")
        .select("*")
        .eq("family_id", familyId)
        .gte("date", month + "-01")
        .lte("date", monthEnd(month))
        .order("date", { ascending: false })
        .order("id")
        .range(offset, offset + limit - 1),
    );
    out.push(...page);
    if (page.length < limit) return out;
    offset += limit;
  }
}
export async function stableId(value) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  const h = Array.from(bytes.slice(0, 16), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  return (
    h.slice(0, 8) +
    "-" +
    h.slice(8, 12) +
    "-" +
    h.slice(12, 16) +
    "-" +
    h.slice(16, 20) +
    "-" +
    h.slice(20)
  );
}
export const memberName = (members, id) =>
  id ? members.find((x) => x.id === id)?.name || "Member" : "Shared";
export const entryOwnerName = (members, row) => row.is_shared
  ? "Shared · " + memberName(members, row.member_id) : memberName(members, row.member_id);
export const slim = (r) => ({
  ...(r.is_shared ? {is_shared:true} : {}),
  ...Object.fromEntries(
    [
      "id",
      "date",
      "kind",
      "category",
      "type",
      "amount",
      "notes",
      "member_id",
    ].map((k) => [k, r[k] ?? (k === "notes" ? "" : null)]),
  )});
export const sameRecord = (a, b) =>
  Boolean(a.is_shared) === Boolean(b.is_shared) && Object.keys(slim(a)).every((k) =>
    k === "amount"
      ? Number(a[k]) === Number(b[k])
      : (a[k] ?? null) === (b[k] ?? null),
  );

export async function readSeries(client, familyId) {
  const all = [];
  for (let offset = 0; ; offset += 500) {
    const result = await client
      .from("hearth_series")
      .select("id,family_id,member_id,kind,events,revision")
      .eq("family_id", familyId)
      .order("id")
      .range(offset, offset + 499);
    if (["42P01", "PGRST205"].includes(result.error?.code)) return [];
    const page = unwrap(result);
    all.push(...page);
    if (page.length < 500) return all;
  }
}
