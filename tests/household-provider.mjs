// Loopback test double for Supabase Auth and the small PostgREST subset used here.
// Requests pass through the production SDK. Postgres runs the packaged schema,
// with the subject established from an in-memory test session for each request.
import {PGlite} from "@electric-sql/pglite";
import {createHash, randomInt, randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";

const project = "https://fixture.supabase.co";
const key = "sb_publishable_LocalFixture";
const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");

export async function householdProvider(context) {
  const db = new PGlite();
  const users = new Map(), sessions = new Map(), mail = new Map();
  const state = {unavailable:false, requests:[], unhandled:[], signedOut:0};
  const query = async (sql, params = []) => (await db.query(sql, params)).rows;
  const scalar = async (sql, params) => (await query(sql, params))[0].result;
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key,email text unique,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `);
  await db.exec(await readFile(new URL("../public/setup.sql",import.meta.url),"utf8"));
  const password = randomUUID();
  for (const name of ["owner","member","guest"]) {
    const email = name+"@example.test", id = randomUUID();
    users.set(email,{user:{id,email,aud:"authenticated",role:"authenticated",user_metadata:{},app_metadata:{}},password});
    await query("insert into auth.users values ($1,$2,now())",[id,email]);
  }

  function createSession(user) {
    const exp = Math.floor(Date.now()/1000)+3600;
    const token = [encode({alg:"HS256",typ:"JWT"}),encode({sub:user.id,role:user.role,aud:user.aud,exp,session_id:randomUUID()}),"fixture"].join(".");
    sessions.set("Bearer "+token,user);
    return {user,access_token:token,token_type:"bearer",expires_at:exp,expires_in:3600,refresh_token:randomUUID()};
  }

  async function setIdentity(id) {
    await db.exec("reset role");
    await query("select set_config('request.jwt.claim.sub',$1,false)",[id || ""]);
    await db.exec(id ? "set role authenticated" : "set role anon");
  }

  async function handle(route) {
    const request = route.request(), url = new URL(request.url());
    const path = url.pathname, params = url.searchParams, method = request.method();
    const body = request.postDataJSON() || {};
    const auth = request.headers().authorization, user = sessions.get(auth);
    const ok = (json,status=200) => route.fulfill({status,json});
    const fail = (code,status=400) => ok({code,error_code:code,message:"Fixture service error"},status);
    if (path==="/auth/v1/settings") return ok({});
    if (path==="/rest/v1/rpc/hearth_client_status") {
      if (state.needsUpgrade) return fail("PGRST202",404);
      return ok(await scalar("select public.hearth_client_status() result"));
    }
    if (path==="/auth/v1/token") {
      if (params.get("grant_type")==="password") {
        const identity=users.get(body.email);
        if (!identity || identity.password!==body.password) return fail("invalid_credentials");
        return ok(createSession(identity.user));
      }
      const pending=mail.get(body.auth_code);
      assert.ok(pending);
      mail.delete(body.auth_code);
      assert.equal(createHash("sha256").update(body.code_verifier).digest("base64url"),pending.challenge);
      return ok(createSession(pending.user));
    }
    if (path==="/auth/v1/recover" || path==="/auth/v1/otp") {
      const code=randomUUID(), redirect=new URL(params.get("redirect_to"));
      assert.equal(redirect.origin,"https://budget.test");
      assert.equal(body.code_challenge_method,"s256");
      redirect.searchParams.set("code",code);
      mail.set(code,{user:users.get(body.email).user,challenge:body.code_challenge});
      if(path==="/auth/v1/otp"){
        state.emailCode={address:body.email,token:String(randomInt(100000,1000000)),code};
      }
      state.link=redirect.href;
      return ok({});
    }
    if (path==="/auth/v1/verify") {
      const pending=state.emailCode;
      if (method!=="POST" || body.type!=="email" || !pending || pending.address!==body.email ||
          pending.token!==body.token || !mail.has(pending.code)) return fail("otp_expired");
      const entry=mail.get(pending.code);
      mail.delete(pending.code);
      delete state.emailCode;
      return ok(createSession(entry.user));
    }
    if (!user) return fail("invalid_session",401);
    if (path==="/auth/v1/logout") {
      sessions.delete(auth);
      state.signedOut++;
      return route.fulfill({status:204});
    }
    if (path==="/auth/v1/user") {
      if (method==="PUT" && body.password==="fixture-weak") return fail("weak_password");
      if (method==="PUT") users.get(user.email).password=body.password;
      return ok(user);
    }

    state.requests.push({method,path,fields:[...params.keys()]});
    await setIdentity(user.id);
    const eq = name => params.get(name)?.replace(/^eq\./,"");
    switch (path) {
      case "/rest/v1/members":
        if (state.profileOutage) return fail("outage",500);
        if (params.has("user_id")) return ok(await query("select * from public.members where user_id=$1",[eq("user_id")]));
        return ok(await query("select * from public.members where family_id=$1 order by name",[eq("family_id")]));
      case "/rest/v1/families":
        return ok((await query("select * from public.families where id=$1",[eq("id")]))[0]);
      case "/rest/v1/records":
        if (method==="POST") {
          await scalar("select public.hearth_import($1::jsonb) result",[JSON.stringify([body])]);
          return route.fulfill({status:201});
        }
        assert.equal(method,"GET");
        return ok(await query("select r.*, r.amount::double precision as amount, to_char(r.date,'YYYY-MM-DD') as date from public.records r where family_id=$1 and date between $2 and $3 order by r.date desc,r.id",
          [eq("family_id"),...params.getAll("date").map(value=>value.slice(4))]));
      case "/rest/v1/hearth_series":
        return ok(await query("select * from public.hearth_series where family_id=$1",[eq("family_id")]));
      case "/rest/v1/rpc/hearth_create_family":
        return ok(await scalar("select public.hearth_create_family($1,$2) result",[body.p_name,body.p_display_name]));
      case "/rest/v1/rpc/hearth_add_member":
        return ok(await scalar("select public.hearth_add_member($1,$2) result",[body.p_name,body.p_email]));
      case "/rest/v1/rpc/hearth_join_family":
        return ok(await scalar("select public.hearth_join_family($1,$2) result",[body.p_display_name,body.p_family_name]));
      case "/rest/v1/rpc/hearth_organizer_list":
      case "/rest/v1/rpc/hearth_organizer_mine":
        if (state.unavailable) return fail("outage",503);
        return ok(await query(path.endsWith("_mine") ? "select * from public.hearth_organizer_mine($1,$2)" :
          "select * from public.hearth_organizer_list($1,$2)",[body.p_family_id,body.p_after]));
      case "/rest/v1/rpc/hearth_organizer_save":
        return ok(await scalar("select public.hearth_organizer_save($1,$2,$3,$4) result",
          [body.p_family_id,body.p_id,body.p_revision,body.p_json]));
      case "/rest/v1/rpc/hearth_remove_account":
        await query("select public.hearth_remove_account($1,$2,$3,$4)",
          [body.p_target,body.p_expected_user,body.p_successor,body.p_close_family]);
        for (const [email,identity] of users) {
          if (identity.user.id === body.p_expected_user) users.delete(email);
        }
        return route.fulfill({status:204});
      case "/rest/v1/rpc/hearth_guest_by_code":
        return ok(await scalar("select public.hearth_guest_by_code($1,$2,$3,$4) result",
          [body.p_action,body.p_code,body.p_revision,body.p_expense ? JSON.stringify(body.p_expense) : null]));
      case "/rest/v1/rpc/bp_move_budget":
        assert.equal(method,"POST");
        return ok(await scalar("select public.bp_move_budget($1,$2,$3) result",
          [JSON.stringify(body.p_from),JSON.stringify(body.p_to),body.p_paise]));
      case "/rest/v1/rpc/hearth_change_record":
        assert.equal(method,"POST");
        return ok(await scalar("select public.hearth_change_record($1,$2) result",
          [JSON.stringify(body.p_original),body.p_replacement ? JSON.stringify(body.p_replacement) : null]));
      default: throw Error("Unexpected fixture route");
    }
  }
  // PGlite uses one connection. Keep each subject change and its query together.
  let idle=Promise.resolve();
  const attach = browser => browser.route(project+"/**",route=>{
    idle=idle.then(()=>handle(route)).catch(error=>{
      state.unhandled.push([new URL(route.request().url()).pathname,error.code || error.name]);
      return route.fulfill({status:400,json:{code:"fixture",message:"Fixture error"}});
    });
    return idle;
  });

  await attach(context);
  return {project,key,state,password,attach,close:async()=>{await idle;await db.close();}};
}
