import {withTabSession} from "./family-auth.js";
export async function familyRequest(input, accountId) {
  input = withTabSession(typeof input === "string" ? {action:"month",month:input} : input);
  const read = typeof input === "string";
  const response = await fetch("/api/family" + (read ? "?month=" + encodeURIComponent(input) : ""), {
    method: read ? "GET" : "POST",
    headers: {Accept:"application/json", "X-Hearth-Account":accountId, ...(read ? {} : {"Content-Type":"application/json"})},
    credentials: "same-origin", cache: "no-store", redirect: "error",
    ...(read ? {} : {body: JSON.stringify(input)}),
  });
  const data = await response.json().catch(() => null);
  if (response.status === 401 || response.status === 428)
    window.dispatchEvent(new Event("hearth-family-expired"));
  if (!response.ok || !data) throw Error(data?.error || "The family service is unavailable. Please retry.");
  return data;
}
