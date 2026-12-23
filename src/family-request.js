import {expireTabSession,withTabSession} from "./family-auth.js";
import {hostedMessage,serviceCall} from "./service-message.js";

export async function familyRequest(input, accountId) {
  // Month reads also use POST. Keep the tab session out of URLs and logs.
  const payload = withTabSession(typeof input === "string" ? {action:"month",month:input} : input);
  const response = await serviceCall(() => fetch("/api/family", {
    method: "POST",
    headers: {Accept:"application/json", "X-Hearth-Account":accountId, "Content-Type":"application/json"},
    credentials: "same-origin", cache: "no-store", redirect: "error", referrerPolicy:"no-referrer",
    body: JSON.stringify(payload),
  }));
  const data = await response.json().catch(() => null);
  if (response.status === 428 || (response.status === 401 && expireTabSession(payload.tabSession)))
    window.dispatchEvent(new Event("hearth-family-expired"));
  if (!response.ok || !data) throw Error(hostedMessage(data,response.status));
  return data;
}
