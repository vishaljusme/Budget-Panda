import {useEffect, useRef} from "react";

// Recheck only the signed-in profile. A routine check must not reset open forms.
export function useFamilyMembership(client, userId, me, onAccessEnded) {
  const endAccess = useRef(onAccessEnded);
  endAccess.current = onAccessEnded;
  const memberId = me?.id, familyId = me?.family_id, role = me?.role;
  useEffect(() => {
    if (!client || !userId || !memberId) return;
    let active = true, checking = false;
    async function check() {
      if (document.hidden || !active || checking) return;
      checking = true;
      try {
        const {data, error, status} = await client.from("members")
          .select("id,family_id,role").eq("user_id", userId)
          .abortSignal(AbortSignal.timeout(12000)).maybeSingle();
        if (!active) return;
        if (error && status !== 401 && status !== 403) return;
        if (error || !data || data.id !== memberId || data.family_id !== familyId) {
          active = false;
          endAccess.current();
        } else if (role !== data.role) {
          // A change of family head must also rebuild the available navigation.
          location.reload();
        }
      } catch { /* Preserve the draft on a temporary outage. */ }
      finally { checking = false; }
    }
    const timer = setInterval(check, 60000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [client, userId, memberId, familyId, role]);
}
