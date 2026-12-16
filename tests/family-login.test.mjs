import test from "node:test";
import assert from "node:assert/strict";
import {
  sessionState,
  hostedSessionRequest,
} from "../src/family-auth.js";
import { provisionFamily } from "../provision/family.mjs";
const base = {
  id: "profile",
  family_id: "family",
  name: "Taylor",
  role: "member",
  mustChange: false,
};
test("password rotation is checked before granting the workspace", () => {
  assert.equal(sessionState(null).status, "signedOut");
  assert.equal(sessionState({ ...base, mustChange: true }).status, "rotate");
  assert.equal(sessionState(base).status, "active");
  assert.throws(() => sessionState({ ...base, mustChange: 0 }));
  assert.throws(() => sessionState({ ...base, role: "unknown" }));
});
test("only server-confirmed cookie sessions are accepted", async () => {
  const calls = [];
  const send = async (url, o) => {
    calls.push([url, o]);
    return Response.json({ account: base });
  };
  await hostedSessionRequest(null, undefined, send);
  await hostedSessionRequest(
    {
      action: "password",
      currentPassword: "fixture",
      password: "fixture replacement",
    },
    undefined,
    send,
  );
  assert.equal(calls[0][0], "/api/family?session=1");
  assert.equal(calls[0][1].method, "GET");
  assert.equal(calls[1][0], "/api/family");
  assert.equal(calls[1][1].credentials, "same-origin");
  assert.equal(calls[1][1].redirect, "error");
  assert.equal(calls[0][1].cache, "no-store");
  assert.equal(
    (
      await hostedSessionRequest(
        null,
        undefined,
        async () => new Response(null, { status: 401 }),
      )
    ).status,
    "signedOut",
  );
  await assert.rejects(
    () => hostedSessionRequest(null, undefined, async () => Response.json({})),
    /incomplete/,
  );
});
test("server-only provisioning validates credentials and recipient identity before sending", async () => {
  const env = {
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_SECRET_KEY: "sb_secret_fixture",
    HEARTH_FAMILY_NAME: "Test household", HEARTH_MEMBER_ONE_NAME: "Taylor", HEARTH_MEMBER_TWO_NAME: "Morgan",
    HEARTH_MASTER_EMAIL: "master@example.com",
    HEARTH_MEMBER_ONE_EMAIL: "first@example.com",
    HEARTH_MEMBER_TWO_EMAIL: "second@example.com",
  };
  const calls = [];
  const send = async (url, o) => {
    calls.push([url, o]);
    return Response.json({ family_id: "family", profiles: 3 });
  };
  await assert.rejects(
    provisionFamily(
      { ...env, SUPABASE_SECRET_KEY: "sb_publishable_test" },
      send,
    ),
  );
  await assert.rejects(
    provisionFamily(
      { ...env, HEARTH_MEMBER_ONE_EMAIL: env.HEARTH_MASTER_EMAIL },
      send,
    ),
  );
  assert.equal(calls.length, 0);
  assert.equal((await provisionFamily(env, send)).profiles, 3);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].redirect, "error");
  assert.equal(
    calls[0][0],
    env.SUPABASE_URL + "/rest/v1/rpc/hearth_provision_profiles",
  );
  assert.equal(
    JSON.parse(calls[0][1].body).p_second_email,
    env.HEARTH_MEMBER_TWO_EMAIL,
  );
});
