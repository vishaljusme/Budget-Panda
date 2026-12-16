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
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
  };
}
export const sameConfig = (a, b) =>
  !!a && !!b && a.url === b.url && a.key === b.key;

// Remove callback secrets from history before rendering. Exchange only a PKCE
// code, with the verifier held in this project's existing storage namespace.
export function takeCallback(href, clean) {
  const url = new URL(href),
    hash = new URLSearchParams(url.hash.slice(1));
  const fields = [
    "access_token",
    "refresh_token",
    "provider_token",
    "provider_refresh_token",
    "token_hash",
    "expires_at",
    "expires_in",
    "token_type",
    "error",
    "error_code",
    "error_description",
    "code",
    "type",
  ];
  const secretFields = ["access_token", "refresh_token", "provider_token", "provider_refresh_token", "token_hash"];
  const triggers = [...secretFields, "error", "error_code", "error_description", "code"];
  const fragment = triggers.some(k => hash.has(k));
  if (!fragment && !triggers.some(k => url.searchParams.has(k))) return null;
  const codes = url.searchParams.getAll("code");
  const code = codes.length === 1 ? codes[0] : null;
  const rejected = fragment || [...secretFields, "error", "error_code", "error_description"].some(k => url.searchParams.has(k));
  if (fragment) {
    for (const k of fields) hash.delete(k);
    url.hash = hash.toString();
  }
  for (const k of fields) url.searchParams.delete(k);
  clean(url.pathname + url.search + url.hash);
  if (rejected || !code || code.length > 2048)
    return {
      error:
        "This sign-in link is expired or uses an older format. Sign in or request another email link.",
    };
  return { code };
}
export async function finishCallback(auth, callback) {
  if (callback.error) throw Error(callback.error);
  const { data, error } = await auth.exchangeCodeForSession(callback.code);
  if (error || !data?.session)
    throw Error(
      "Open the newest email link in the browser that requested it, or request another link.",
    );
  return {
    session: data.session,
    recovery: ["PASSWORD_RECOVERY", "recovery"].includes(data.redirectType),
  };
}
