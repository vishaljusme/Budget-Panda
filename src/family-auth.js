import {hostedMessage,serviceCall} from "./service-message.js";

export function sessionState(account) {
  if (account === null) return { status: "signedOut", account: null };
  if (
    !account ||
    !account.id ||
    !account.family_id ||
    typeof account.name !== "string" ||
    !["master", "member"].includes(account.role) ||
    typeof account.mustChange !== "boolean"
  ) {
    throw Error("The family session could not be verified. Try again.");
  }
  return { status: account.mustChange ? "rotate" : "active", account };
}
// Tab credentials are memory-only. A later session transition always wins
// over an earlier read, including when the earlier response arrives last.
let tabSession;
let generation = 0;
export function expireTabSession(expected) {
  if (tabSession !== expected) return false;
  generation++;
  tabSession = undefined;
  return true;
}
export const withTabSession = payload => tabSession ? {...payload,tabSession} : payload;
export async function hostedSessionRequest(payload, signal, send = fetch) {
  const reading = !payload;
  if (!payload && tabSession) payload = {action:"session"};
  const ticket = ++generation;
  const response = await serviceCall(() => send(
    payload ? "/api/family" : "/api/family?session=1",
    {
      method: payload ? "POST" : "GET",
      credentials: "same-origin",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "no-store",
      signal,
      headers: payload
        ? { "Content-Type": "application/json", Accept: "application/json" }
        : { Accept: "application/json" },
      ...(payload ? { body: JSON.stringify(withTabSession({...payload,tabMode:true})) } : {}),
    },
  ));
  const result = await response.json().catch(() => null);
  if (signal?.aborted || ticket !== generation) return sessionState(null);
  if (response.status === 401) {
    expireTabSession(tabSession);
    if (reading) return sessionState(null);
    if (payload?.action === "login")
      throw Error("Check the family name, member name and password.");
  }
  if (!response.ok) throw Error(hostedMessage(result,response.status));
  if (!result || !Object.hasOwn(result, "account"))
    throw Error("The family service returned an incomplete session.");
  if (payload?.action === "logout" || result.account === null) {
    expireTabSession(tabSession);
    return sessionState(null);
  }
  const state = sessionState(result.account);
  if (result.tabSession != null) {
    if (typeof result.tabSession !== "string" || !result.tabSession.trim())
      throw Error("The family session could not be verified. Try again.");
    tabSession = result.tabSession;
  } else if (payload?.action === "login" || payload?.action === "create") {
    tabSession = undefined;
  }
  return state;
}
