import {finishCallback} from "./project-auth.js";

// A trip desk is mounted for one verified session identity. Supabase sends an
// initial session and broadcasts subsequent sign-outs and account changes.
export function watchGuestSession(auth, callback, update, fail) {
  let active = true;
  let exchanging = Boolean(callback);
  let latest;
  const {data} = auth.onAuthStateChange((event, session) => {
    if (!active) return;
    latest = session;
    if (!exchanging || event === "SIGNED_OUT") update(session?.user.id || null, session?.user.email || "", session);
  });
  if (callback) {
    finishCallback(auth, callback).then(({session}) => {
      const user = (latest === undefined ? session : latest)?.user;
      if (active) update(user?.id || null, user?.email || "", latest === undefined ? session : latest);
    }).catch(error => {
      if (active) fail(error.message);
    }).finally(() => { exchanging = false; });
  }
  return () => { active = false; data.subscription.unsubscribe(); };
}

// Read denials revoke the trip view. A rejected expense can still belong to
// a readable trip, for example when an organizer closes it for new entries.
export function lostGuestAccess(action, status, error) {
  if (status === 401 || ["PGRST301", "PGRST303"].includes(error?.code)) return true;
  if (["This trip is unavailable to this account.", "Sign in with your verified guest email."].includes(error?.message)) return true;
  return ["guestTrip", "guestStatus"].includes(action) && (status === 403 || error?.code === "42501");
}
