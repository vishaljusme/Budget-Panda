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
let tabSession;
export const withTabSession = payload => tabSession ? {...payload,tabSession} : payload;
export async function hostedSessionRequest(payload, signal, send = fetch) {
  const reading = !payload;
  if (!payload && tabSession) payload = {action:"session"};
  const response = await send(
    payload ? "/api/family" : "/api/family?session=1",
    {
      method: payload ? "POST" : "GET",
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal,
      headers: payload
        ? { "Content-Type": "application/json", Accept: "application/json" }
        : { Accept: "application/json" },
      ...(payload ? { body: JSON.stringify(withTabSession({...payload,tabMode:true})) } : {}),
    },
  );
  if (reading && response.status === 401) return sessionState(null);
  const result = await response.json().catch(() => null);
  if (!response.ok)
    throw Error(
      typeof result?.error === "string"
        ? result.error
        : "The family service is unavailable. Try again.",
    );
  if (!result || !Object.hasOwn(result, "account"))
    throw Error("The family service returned an incomplete session.");
  if (result.tabSession) tabSession = result.tabSession;
  if (!result.account) tabSession = undefined;
  if (payload?.action === "logout") tabSession = undefined;
  return sessionState(result.account);
}
