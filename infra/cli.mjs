import {createInterface} from 'node:readline/promises';
import {writeFile,readFile,mkdir,stat,access,constants} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {dirname,resolve,join} from 'node:path';
import {invite} from './lib/invitation.mjs';
import {parseConfig,configuration,secrets} from './lib/config.mjs';
import {admin,migrate} from './lib/database.mjs';
import {exportData,importData,transferDB,backup,restore,copyFiles,prune} from './lib/portability.mjs';
import {attachments,bucket,notify} from './lib/services.mjs';
process.umask(0o077);
const [task='help',arg,opt]=process.argv.slice(2);
const random=()=>randomBytes(42).toString('base64url');
const create=(path,v)=>writeFile(path,typeof v==='string'?v:JSON.stringify(v,null,2)+'\n',{mode:0o600,flag:'wx'});
async function wizard(){
 if(!process.stdin.isTTY)throw Error('Use an administrator terminal');
 const rl=createInterface({input:process.stdin,output:process.stdout});
 const ask=async(q,def)=>((await rl.question(q+(def?' ['+def+']':'')+' > ')).trim()||def||'');
 try{
  const host=await ask('1  Host · linux / cloudflare / vercel / aws','linux'),method=await ask('2  Installation · static / native / compose / ecs',['vercel','cloudflare'].includes(host)?'static':'native');
  const mode=await ask('3  Backend · browser / managed / self-hosted / postgres',method==='static'?'managed':'postgres');
  if(!['linux','cloudflare','vercel','aws'].includes(host)||!['static','native','compose','ecs'].includes(method)||(['cloudflare','vercel'].includes(host)&&method!=='static')||(mode==='postgres')!==(method!=='static')||method==='ecs'&&host!=='aws')throw Error('Incompatible host, method and backend');
  const pg=mode==='postgres',online=mode!=='browser',site=await ask('   HTTPS website origin');
  const c={site,mode};
  if(pg){
   const host=await ask('   Database host',method==='compose'?'db':'127.0.0.1');
   const network=method==='compose'&&host==='db'?'compose':host==='127.0.0.1'?'local':'tls';
   c.database={host,network,name:await ask('   Database name','panda'),port:Number(await ask('   Database port','5432'))};
   if(network==='tls'){const ca=await ask('   Server trust bundle path, blank for system trust');if(ca)c.database.ca=ca}
   c.bind=method==='native'?'127.0.0.1':'0.0.0.0';c.publicKey='sb_publishable_'+random();
  }else if(online){c.project=await ask('   Supabase HTTPS origin');c.publicKey=await ask('   Publishable key only')}
  const provider=pg?'gotrue':online?'supabase':'local';
  c.auth={provider:await ask('4  Identity service for this mode',provider),email:pg?'smtp':'provider'};
  if(online){const oidc=await ask('   Optional Keycloak or managed custom:provider slug, blank for none');if(oidc)c.auth.external=[oidc]}
  const driver=await ask('5  Storage · off / local / supabase / s3 / minio / r2',pg&&method!=='ecs'?'local':'off');
  c.storage={driver};
  if(driver==='local')c.storage.root=await ask('   Private files','/var/lib/budget-panda/files');
  if(!['local','off'].includes(driver))c.storage.bucket=await ask('   Private bucket',driver==='supabase'?'bp-receipts':null);
  if(['minio','r2'].includes(driver))c.storage.endpoint=await ask('   HTTPS object endpoint');
  if(['minio','r2','s3'].includes(driver))c.storage.region=await ask('   Bucket region',driver==='r2'?'auto':'us-east-1');
  c.integrations={rates:await ask('6  Rates · manual / frankfurter','manual')};
  if(pg){c.integrations.cache=await ask('   Rate-limit store · memory / redis / valkey','memory');c.integrations.notifications=await ask('   Alerts · none / smtp / ses / sns','none')}
  c.display={name:await ask('7  Brand','Budget-Panda'),theme:await ask('   Theme','eclipse'),language:await ask('8  Language · en / ta / hi / fr / es','en'),region:await ask('   Two-letter region','IN'),timezone:await ask('   Time zone','Asia/Kolkata'),currency:await ask('   Reporting currency','INR'),fiscal:Number(await ask('   Fiscal start month','4'))};
  if(online){c.auth.registration=await ask('9  Registration · invite / open','invite');c.auth.mfa=await ask('   MFA · optional / required (standalone)','optional');c.auth.minPassword=Number(await ask('   Password minimum','12'));c.display.guests=(await ask('   Allow guest workspace? y/n','y'))==='y'}
  if(pg)c.backup={directory:await ask('10 Backup directory','/var/backups/budget-panda'),days:Number(await ask('   Retention in days','30')),utcHour:Number(await ask('   UTC hour','2'))};
  else console.log('10 Export browser data or enable provider backups before use.');
  const config=parseConfig(c);
  const dir=resolve(arg||'infra/private');await mkdir(dir,{recursive:true,mode:0o700});
  if((await stat(dir)).mode&0o077)throw Error('Private directory must be mode 0700');
  const email=online?await ask('11 First workspace owner email for private invitation instructions (optional)'):'';
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Invalid email');
  await create(join(dir,'config.json'),config);
  if(pg){
   await create(join(dir,'secrets.json'),{DB_AUTH_PASSWORD:random(),DB_API_PASSWORD:random(),JWT_SECRET:random(),FILE_KEY:randomBytes(32).toString('base64'),SMTP_HOST:'',SMTP_PORT:'587',SMTP_FROM:'',SMTP_USER:'',SMTP_PASS:''});
   await create(join(dir,'backup.json'),{BACKUP_KEY:randomBytes(32).toString('base64')});
   if(c.database.network==='compose')await create(join(dir,'db-password'),random());
  }
  if(email)await create(join(dir,'first-owner'),email);
  console.log('12 Configuration validated. Files created in '+dir+'. '+(pg?'Fill SMTP settings. Run doctor, migrate and start before invite.':'Provision the project externally when required.')+' Run verify after deployment. No public installer was enabled.');
 }finally{rl.close()}
}
async function main(){
 if(task==='wizard')return wizard();
 if(task==='help')return console.log('wizard [dir] | check | doctor | migrate | invite email-file | verify | backup | restore archive [reviewed-sha256] | export archive | import archive [reviewed-sha256] | files target.json [apply] | retention apply | notify');
 const c=await configuration();
 if(task==='check'){console.log('Valid configuration · '+c.mode);return}
 if(task==='verify'){
  for(const path of ['/budget-panda.json',...(c.mode==='postgres'?['/readyz','/api/v1/capabilities']:[])]){
   const r=await fetch(c.site+path,{redirect:'error',signal:AbortSignal.timeout(8000)});
   const data=await r.json();
   if(!r.ok||path.includes('json')&&(data.apiVersion!==1||data.mode!==c.mode||data.project?.url!==c.project||data.project?.key!==c.publicKey)||path==='/readyz'&&!data.ready||path.includes('capabilities')&&data.site!==c.site)throw Error('Deployment verification failed');
  }
  if(c.project)for(const path of ['/auth/v1/settings','/rest/v1/rpc/hearth_client_status']){
   const r=await fetch(c.project+path,{headers:{apikey:c.publicKey},redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!r.ok||path.includes('rpc')&&Number(await r.json())!==7)throw Error('Authentication or schema probe failed')
  }
  console.log('Deployment discovery and public contract verified. Complete the authenticated release checks.');return
 }
 if(process.env.BP_ADMIN_FILE&&['migrate','doctor','backup','restore','export','import'].includes(task)){
  const f=process.env.BP_ADMIN_FILE;
  if((await stat(f)).mode&0o077)throw Error('Insecure admin file');
  const v=(await readFile(f,'utf8')).trim();
  process.env.BP_ADMIN_URL=c.database?.network==='compose'?'postgresql://postgres:'+encodeURIComponent(v)+'@db:'+c.database.port+'/'+c.database.name:v
 }
 const s=await secrets(c,{admin:true,archive:['backup','restore','export','import'].includes(task)});
 if(task==='doctor'){
  if(process.versions.node.split('.')[0]!=='24')throw Error();
  if(c.mode==='postgres'){
   for(const k of ['BP_AUTH_BIN','BP_REST_BIN'])await access(process.env[k],constants.X_OK);
   await access(join(process.env.BP_AUTH_DIR,'migrations'));
   const db=await admin(c,s);try{const r=(await db.query("select current_setting('server_version_num')::int as version,rolcreaterole,rolsuper from pg_roles where rolname=current_user")).rows[0];if(r.version<150000||!(r.rolcreaterole||r.rolsuper))throw Error()}finally{await db.end()}
  }
  return console.log('Prerequisites passed for '+c.mode+'. Check SMTP delivery, network and backups separately.')
 }
 if(task==='migrate'){await migrate(c,s);return console.log('Database migrations committed.')}
 if(task==='invite'){await invite(c,s,(await readFile(arg,'utf8')).trim());return console.log('Invitation sent.')}
 if(task==='notify')return console.log({sent:await notify(c,s,'health')});
 if(task==='backup')return console.log(await backup(c,s));
 if(task==='restore')return console.log(await restore(c,s,arg,opt));
 if(task==='retention'&&arg==='apply'){
  await prune(c);
  if(c.storage.driver!=='off')console.log({removed:await attachments(c,s,await bucket(c.storage,s),null).sweep()});
  return
 }
 if(task==='files'){
  const other=await configuration(arg);
  if(process.env.BP_DEST_SECRETS_FILE)process.env.BP_SECRETS_FILE=process.env.BP_DEST_SECRETS_FILE;
  return console.log(await copyFiles(c,s,other,await secrets(other),opt==='apply'))
 }
 if(['export','import'].includes(task)){
  const db=await transferDB(c,s);
  try{
   const map=process.env.BP_ID_MAP?JSON.parse(await readFile(process.env.BP_ID_MAP,'utf8')):{};
   console.log(task==='export'?await exportData(db,s,arg):await importData(db,s,arg,!!opt,map,opt))
  }finally{await db.end()}return
 }
 throw Error('Unknown command');
}
main().catch(e=>{
 const issues=e.issues?.map(i=>i.path.join('.')).join(', ');
 const safe=e.message&&/^(Missing or invalid server setting [A-Z_]+|Use a dedicated cluster.*|Unexpected role permissions.*|Auth migrations failed.*|Provide the matching database.*|Provision verified destination.*|Restore only to.*|Review and supply.*|Use a new, empty.*)$/.test(e.message);
 console.error('Operation stopped · '+(issues|| (safe?e.message:e.code&&/^[A-Z0-9_]{1,20}$/.test(e.code)?e.code:'Review profile, service permissions and prerequisites in docs/platform. No secrets printed.')));process.exitCode=1
});
