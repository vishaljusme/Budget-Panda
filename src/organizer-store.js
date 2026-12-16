import {serviceMessage} from "./service-message.js";
const pageSize = 16;
const maxBytes = 262144;

function ensureContext({ client, request, familyId }) {
  if (!familyId || (!client && typeof request !== "function"))
    throw Error("Sign in to your family to open the organizer.");
}

async function rpc(client, name, args) {
  const { data, error } = await client.rpc(name, args);
  if (error) {
    if (error.code === "PGRST202")
      throw Error("Run the latest setup.sql in your Supabase project to enable the family organizer.");
    throw Error(serviceMessage(error));
  }
  return data;
}

export const listDocs = context => listPages(context, false);
export const listMyOrganizerDocs = context => listPages(context, true);

async function listPages(context, mine) {
  ensureContext(context);
  const { client, request, familyId } = context;
  const all = [];
  let after = "";
  while (true) {
    const page = client
      ? await rpc(client, mine ? "hearth_organizer_mine" : "hearth_organizer_list", { p_family_id: familyId, p_after: after })
      : await request({ action: mine ? "organizerMine" : "organizerList", familyId, after });
    if (!Array.isArray(page)) throw Error("Invalid response while loading the organizer.");
    all.push(...page);
    if (page.length < pageSize) return all;
    const next = page[page.length - 1].id;
    if (typeof next !== "string" || next === after) throw Error("Could not load the next organizer page.");
    after = next;
  }
}

export async function saveDoc(context, id, revision, body) {
  ensureContext(context);
  const { client, request, familyId } = context;
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw Error("The organizer document must be a JSON object.");
  const json = JSON.stringify(body);
  if (new TextEncoder().encode(json).length > maxBytes)
    throw Error("The organizer document exceeds 256 KiB.");
  const snapshot = JSON.parse(json);
  const next = client
    ? await rpc(client, "hearth_organizer_save", {p_family_id: familyId, p_id: id, p_revision: revision, p_json: json})
    : (await request({action:"organizerSave", familyId, id, revision, body:snapshot})).revision;
  if (!Number.isInteger(next) || next !== revision + 1) throw Error("The save could not be confirmed. Reload the organizer.");
  return { id, revision: next, body: snapshot };
}
