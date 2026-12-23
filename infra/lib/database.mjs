import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import pg from 'pg';
import {fileURLToPath} from 'node:url';
export const sql=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
export function dburl(c,user,pass){
 const d=c.database,u=new URL('postgresql://'+d.host+':'+d.port+'/'+d.name);u.username=user;u.password=pass;
 u.searchParams.set('sslmode',d.network==='tls'?'verify-full':'disable');
 if(d.ca&&d.network==='tls')u.searchParams.set('sslrootcert',d.ca);
 return u.href;
}
export function env(c,s,kind){
 const base={PATH:process.env.PATH,LANG:'C.UTF-8',HOME:process.env.HOME||'/tmp',TZ:'UTC'};
 if(kind==='auth')return {...base,
 GOTRUE_API_HOST:'127.0.0.1',GOTRUE_API_PORT:String(c.ports.auth),API_EXTERNAL_URL:c.site+'/auth/v1',
 GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_DATABASE_URL:dburl(c,'bp_auth',s.DB_AUTH_PASSWORD),GOTRUE_DB_NAMESPACE:'auth',GOTRUE_DB_MAX_POOL_SIZE:'8',
 GOTRUE_SITE_URL:c.site,GOTRUE_URI_ALLOW_LIST:c.site+'/,'+c.site+'/?workspace=cloud,'+c.site+'/?area=guest&workspace=cloud',
 GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_ADMIN_ROLES:'service_role',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_EXP:String(c.auth.accessSeconds),GOTRUE_JWT_SECRET:s.JWT_SECRET,
 GOTRUE_SESSIONS_TIMEBOX:c.auth.sessionHours+'h',GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED:'true',GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL:'10',
 GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_MAILER_AUTOCONFIRM:'false',GOTRUE_MAILER_OTP_EXP:'900',GOTRUE_PASSWORD_MIN_LENGTH:String(c.auth.minPassword),
 GOTRUE_DISABLE_SIGNUP:String(c.auth.registration==='invite'),GOTRUE_MFA_TOTP_ENROLL_ENABLED:'true',GOTRUE_MFA_TOTP_VERIFY_ENABLED:'true',
 GOTRUE_MAILER_URLPATHS_INVITE:'/auth/v1/verify',GOTRUE_MAILER_URLPATHS_CONFIRMATION:'/auth/v1/verify',GOTRUE_MAILER_URLPATHS_RECOVERY:'/auth/v1/verify',GOTRUE_MAILER_URLPATHS_EMAIL_CHANGE:'/auth/v1/verify',
 GOTRUE_SMTP_HOST:s.SMTP_HOST,GOTRUE_SMTP_PORT:s.SMTP_PORT,GOTRUE_SMTP_USER:s.SMTP_USER,GOTRUE_SMTP_PASS:s.SMTP_PASS,GOTRUE_SMTP_ADMIN_EMAIL:s.SMTP_FROM,GOTRUE_SMTP_SENDER_NAME:c.display.name,
 GOTRUE_RATE_LIMIT_EMAIL_SENT:'30',GOTRUE_RATE_LIMIT_SMS_SENT:'12',GOTRUE_MAILER_SECURE_EMAIL_CHANGE_ENABLED:'true',
 GOTRUE_LOG_LEVEL:'error',GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED:'false',
 ...(c.auth.external.includes('keycloak')?{GOTRUE_EXTERNAL_KEYCLOAK_ENABLED:'true',GOTRUE_EXTERNAL_KEYCLOAK_CLIENT_ID:s.KEYCLOAK_ID,GOTRUE_EXTERNAL_KEYCLOAK_SECRET:s.KEYCLOAK_SECRET,GOTRUE_EXTERNAL_KEYCLOAK_URL:s.KEYCLOAK_URL,GOTRUE_EXTERNAL_KEYCLOAK_REDIRECT_URI:c.site+'/auth/v1/callback'}:{}),
 ...(c.auth.phone==='twilio'?{GOTRUE_EXTERNAL_PHONE_ENABLED:'true',GOTRUE_SMS_PROVIDER:'twilio',GOTRUE_SMS_TWILIO_ACCOUNT_SID:s.TWILIO_SID,GOTRUE_SMS_TWILIO_AUTH_TOKEN:s.TWILIO_TOKEN,GOTRUE_SMS_TWILIO_MESSAGE_SERVICE_SID:s.TWILIO_SERVICE,GOTRUE_SMS_AUTOCONFIRM:'false'}:{GOTRUE_EXTERNAL_PHONE_ENABLED:'false'})};
 return {...base,PGRST_SERVER_HOST:'127.0.0.1',PGRST_SERVER_PORT:String(c.ports.rest),PGRST_DB_URI:dburl(c,'bp_api',s.DB_API_PASSWORD),PGRST_DB_SCHEMAS:'public',PGRST_DB_ANON_ROLE:'anon',PGRST_DB_MAX_ROWS:'1000',PGRST_DB_POOL:'8',PGRST_JWT_SECRET:s.JWT_SECRET,PGRST_JWT_AUD:'authenticated',PGRST_DB_PRE_REQUEST:'hearth_private.check_session',PGRST_OPENAPI_MODE:'disabled',PGRST_LOG_LEVEL:'error'};
}
export function service(c,s,kind,migrate=false,debug=false){
 const isauth=kind==='auth',bin=isauth?process.env.BP_AUTH_BIN||'auth':process.env.BP_REST_BIN||'postgrest';
 const child=spawn(bin,isauth?[migrate?'migrate':'serve']:[],{env:env(c,s,kind),cwd:isauth?process.env.BP_AUTH_DIR||process.cwd():process.cwd(),stdio:debug?'inherit':'ignore'});
 return child;
}
export async function admin(c,s){
 const u=new URL(s.ADMIN_URL);
 if(!['postgres:','postgresql:'].includes(u.protocol)||u.hostname!==c.database.host||u.pathname!=='/'+c.database.name||Number(u.port||5432)!==c.database.port||u.search||u.hash)throw Error('Provide the matching database administrator URI without URL options.');
 const db=new pg.Client({user:decodeURIComponent(u.username),password:decodeURIComponent(u.password),database:c.database.name,host:c.database.host,port:c.database.port,connectionTimeoutMillis:8000,
 ssl:c.database.network==='tls'?{rejectUnauthorized:true,...(c.database.ca?{ca:await readFile(c.database.ca)}:{})}:false});
 await db.connect();return db
}
export async function migrate(c,s,debug=false){
 if(c.mode!=='postgres')throw Error('Use the managed SQL editor for this mode.');
 const db=await admin(c,s),run=(q,p)=>db.query(q,p);
 try{
  await run("select pg_advisory_lock(hashtext('budget-panda-setup'))");
  const state=(await run("select to_regclass('hearth_private.bp_install') as existing,to_regclass('auth.users') as users,current_user as caller")).rows[0];
  const roles=(await run("select rolname,rolsuper,rolcreaterole,rolcreatedb,rolbypassrls,rolreplication,rolcanlogin from pg_roles where rolname in ('authenticated','anon','bp_api','bp_owner','bp_auth')")).rows;
  if(!state.existing&&(roles.length||state.users))throw Error('Use a dedicated cluster with empty roles. Never run standalone bootstrap over managed Supabase.');
  if(state.existing&&(roles.length!==5||roles.some(r=>r.rolsuper||r.rolcreaterole||r.rolcreatedb||r.rolbypassrls||r.rolreplication||r.rolcanlogin!==['bp_api','bp_auth'].includes(r.rolname))))throw Error('Unexpected role permissions. Review before upgrading.');
  await run('begin');
  if(!state.existing){
   for(const name of ['anon','authenticated','bp_owner','bp_auth','bp_api']){
    const pw=name==='bp_auth'?s.DB_AUTH_PASSWORD:name==='bp_api'?s.DB_API_PASSWORD:null;
    if(pw&&!/^[A-Za-z0-9_-]{24,128}$/.test(pw))throw Error('Use base64url service passwords.');
    await run('create role '+name+' noinherit '+(pw?"login password "+pg.escapeLiteral(pw):'nologin'));
   }
   await run('grant bp_auth,bp_owner,bp_api,anon,authenticated to '+pg.escapeIdentifier(state.caller));
   await run(await sql('sql/001-postgres.sql'));
   await run('create table hearth_private.bp_install(version integer primary key, applied timestamptz default now())');
  }
  await run('commit');
  await new Promise((ok,no)=>{const child=service(c,s,'auth',true,debug);child.once('error',no);child.once('close',code=>code===0?ok():no(Error('Auth migrations failed. Check the service version and database.')))});
  await run('begin');
  await run(await sql('sql/002-claims.sql'));
  await run('grant create on database '+pg.escapeIdentifier(c.database.name)+' to bp_owner');
  await run('set local role bp_owner');
  for(const path of ['../public/setup.sql','sql/003-guard.sql','sql/004-regions.sql','sql/005-receipts.sql','sql/008-guest-preferences.sql']){
   const q=(await sql(path)).replace(/^(begin|commit);[ \t]*$/gmi,'');
   await run(q);
  }
  await run('update hearth_private.platform_policy set require_mfa=$1,guests=$2,families=$3',[c.auth.mfa==='required',c.display.guests,c.display.families]);
  await run('reset role');
  await run(await sql('sql/007-devices.sql'));
  await run('revoke create on database '+pg.escapeIdentifier(c.database.name)+' from bp_owner');
  await run('insert into hearth_private.bp_install(version) values(1),(2),(3),(4),(5),(7),(8),(9) on conflict do nothing');
  await run('commit');
 }catch(e){await run('rollback').catch(()=>{});throw e}
 finally{await db.end()}
}
