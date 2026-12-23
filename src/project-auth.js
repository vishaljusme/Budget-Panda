export function publicConfig(url, key) {
  let u;
  try {
    u = new URL(String(url || "").trim());
  } catch {}
  if (
    !u ||
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    u.pathname !== "/"
  )
    throw Error("Enter the HTTPS project origin from Supabase Settings → API.");
  key = String(key || "").trim();
  let permitted = /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  if (!permitted) {
    try {
      const p = key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
      permitted =
        JSON.parse(atob(p)).role === "anon" && key.split(".").length === 3;
    } catch {}
  }
  if (!permitted || key.length > 4096)
    throw Error(
      "Enter a publishable key or the legacy anon key. Secret and service-role keys are blocked.",
    );
  return { url: u.origin, key };
}
export function resolveProject(env, storage) {
  if (env.VITE_SUPABASE_URL || env.VITE_SUPABASE_PUBLISHABLE_KEY) {
    return {
      pinned: true,
      config: publicConfig(
        env.VITE_SUPABASE_URL || "",
        env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
      ),
    };
  }
  try {
    const saved = JSON.parse(storage.getItem("hearth.connection") || "null");
    if (saved)
      return { pinned: false, config: publicConfig(saved.url, saved.key) };
  } catch {}
  return { pinned: false, config: null };
}
export function projectFetch(origin, send = fetch) {
  return (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== origin || url.username || url.password)
      throw Error("The request did not match the configured Supabase origin.");
    return send(input, {
      ...init,
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
  };
}
export const sameConfig = (a, b) =>
  !!a && !!b && a.url === b.url && a.key === b.key;

// The app accepts a single PKCE code. Keep other sign-in material out of
// history, including unsupported formats and callbacks to disabled routes.
const unsupported = [
  "access_token", "refresh_token", "provider_token", "provider_refresh_token",
  "id_token", "token_hash", "token", "code_verifier",
  "error", "error_code", "error_description", "error_uri",
];
export const callbackFields = Object.freeze([
  ...unsupported, "code", "state", "session_state", "expires_at", "expires_in", "token_type",
]);
const invalidLink = "This sign-in link is expired or uses an older format. Sign in or request another email link.";

export function takeCallback(href, clean) {
  const url = new URL(href);
  const query = url.searchParams;
  const hash = new URLSearchParams(url.hash.slice(1));
  const hasTransient = params => callbackFields.some(k => params.has(k));
  const hasUnsupported = params => unsupported.some(k => params.has(k));
  const fragment = hasTransient(hash);
  if (!fragment && !hasTransient(query)) return null;
  const codes = query.getAll("code");
  const rejected = hash.has("code") || hasUnsupported(hash) || hasUnsupported(query);
  for (const params of [query, hash]) {
    if (!hasTransient(params)) continue;
    for (const k of callbackFields) params.delete(k);
    params.delete("type");
  }
  if (fragment) url.hash = hash.toString();
  clean(url.pathname + url.search + url.hash);
  if (!rejected && !codes.length) return null;
  if (rejected || codes.length !== 1 || !codes[0].trim() || codes[0].length > 2048)
    return { error: invalidLink };
  return { code: codes[0] };
}

export async function finishCallback(auth, callback) {
  if (callback?.error || !callback?.code) throw Error(invalidLink);
  try {
    const { data, error } = await auth.exchangeCodeForSession(callback.code);
    if (error || !data?.session?.user?.id) throw Error();
    return {
      session: data.session,
      recovery: ["PASSWORD_RECOVERY", "recovery"].includes(data.redirectType),
    };
  } catch {
    // A transport exception may include a complete URL or provider diagnostics.
    throw Error("Open the newest email link in the browser that requested it, or request another link.");
  }
}
