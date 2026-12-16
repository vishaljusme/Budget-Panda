import { pathToFileURL } from "node:url";

const setupMessages = new Set([
  "Provide three distinct valid profile names.", "Provide three distinct valid email addresses.",
  "The master must sign up and confirm this email first.", "This master belongs to a different household.",
  "Existing master details differ. Review the family first.", "Requested member already belongs to another family.",
  "Existing member details differ. Review the family first.", "Overlapping member profiles must be reviewed first.",
]);

function provisioningError(status, data) {
  if (status === 401 || status === 403) return "Check the server-side provisioning credentials.";
  if (status === 429) return "Too many provisioning requests. Try again later.";
  if (data?.code === "PGRST202") return "Install provision/verified-family.sql in your Supabase SQL Editor first.";
  if (setupMessages.has(data?.message)) return data.message;
  return "Provisioning failed. Review the Supabase project logs.";
}

export async function provisionFamily(env, send = fetch) {
  let url;
  try {
    url = new URL(env.SUPABASE_URL);
  } catch {}
  if (
    !url ||
    url.protocol !== "https:" ||
    url.pathname !== "/" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error(
      "Set SUPABASE_URL to the HTTPS origin of your own Supabase project.",
    );
  const key = env.SUPABASE_SECRET_KEY;
  const modern =
    typeof key === "string" && /^sb_secret_[A-Za-z0-9_-]+$/.test(key);
  let legacy = false;
  if (!modern)
    try {
      legacy =
        key.split(".").length === 3 &&
        JSON.parse(Buffer.from(key.split(".")[1], "base64url")).role ===
          "service_role";
    } catch {}
  if (!modern && !legacy)
    throw Error(
      "Supply a server-only Supabase secret key or legacy service-role key.",
    );
  const emails = [
    env.HEARTH_MASTER_EMAIL,
    env.HEARTH_MEMBER_ONE_EMAIL,
    env.HEARTH_MEMBER_TWO_EMAIL,
  ].map((s) => s?.trim().toLowerCase());
  if (
    emails.some(
      (s) => !s || s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
    ) ||
    new Set(emails).size !== 3
  )
    throw Error("Supply three distinct real account emails.");
  const names = [env.HEARTH_FAMILY_NAME, env.HEARTH_MEMBER_ONE_NAME, env.HEARTH_MEMBER_TWO_NAME].map(name => name?.trim());
  if (names.some(name => !name || name.length > 80) || new Set(names.map(name => name.toLowerCase())).size !== 3)
    throw Error("Supply three distinct family and profile names of up to 80 characters.");
  const request = {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: key,
      ...(legacy ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      p_family_name: names[0], p_first_name: names[1], p_second_name: names[2],
      p_master_email: emails[0],
      p_first_email: emails[1],
      p_second_email: emails[2],
    }),
  };
  let response;
  try {
    response = await send(url.origin + "/rest/v1/rpc/hearth_provision_profiles", request);
  } catch {
    throw Error("Could not reach the provisioning service. Check the project URL and connectivity.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Error(provisioningError(response.status, data));
  if (data?.profiles !== 3 || !data.family_id)
    throw Error("The server did not confirm provisioning.");
  return data;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await provisionFamily(process.env);
    console.log(
      "Family ready. Members can verify their email, sign in and join the family.",
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
