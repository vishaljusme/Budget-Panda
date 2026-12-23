import {readFile,stat} from 'node:fs/promises';
import {z} from 'zod';
import {resolve} from 'node:path';
import {publicConfig} from '../../src/project-auth.js';
const https=z.string().url().refine(v=>{const u=new URL(v);return u.protocol==='https:'&&u.origin===v});
const port=z.number().int().min(1024).max(65535);
const moduleNames=['accounts','groups','goals','reports','calendar','attachments','conversion'];
const lang=['en','ta','hi','es','fr'];
const options=z.object({
 mode:z.enum(['managed','self-hosted','postgres','browser']),site:https,project:https.optional(),
 publicKey:z.string().max(4096).optional(),bind:z.enum(['127.0.0.1','0.0.0.0']).default('127.0.0.1'),
 ports:z.object({gateway:port.default(8787),auth:port.default(9999),rest:port.default(3000)}).strict().default({gateway:8787,auth:9999,rest:3000}),
 auth:z.object({provider:z.enum(['supabase','gotrue','local']),external:z.array(z.string().regex(/^(keycloak|custom:[a-z0-9_-]{2,50})$/)).default([]),
 registration:z.enum(['open','invite']).default('open'),mfa:z.enum(['optional','required']).default('optional'),minPassword:z.number().int().min(12).max(64).default(12),
 accessSeconds:z.number().int().min(300).max(1800).default(900),sessionHours:z.number().int().min(1).max(720).default(168),
 email:z.enum(['provider','smtp','ses']).default('provider'),phone:z.enum(['off','provider','twilio']).default('off')}).strict(),
 database:z.object({host:z.string().regex(/^[a-zA-Z0-9.-]+$/),port:port.default(5432),name:z.string().regex(/^[a-z][a-z0-9_]{0,46}$/).default('panda'),
 ca:z.string().optional(),network:z.enum(['local','compose','tls']).default('tls')}).strict().optional(),
 storage:z.object({driver:z.enum(['off','supabase','local','s3','r2','minio']),root:z.string().optional(),bucket:z.string().regex(/^[a-z0-9][a-z0-9.-]{1,60}[a-z0-9]$/).optional(),region:z.string().optional(),endpoint:https.optional(),maxMB:z.number().int().min(1).max(12).default(5),days:z.number().int().min(1).max(3650).default(365)}).strict().default({driver:'off',maxMB:5,days:365}),
 integrations:z.object({cache:z.enum(['memory','redis','valkey']).default('memory'),rates:z.enum(['manual','frankfurter']).default('manual'),log:z.enum(['stdout','cloudwatch']).default('stdout'),notifications:z.enum(['none','smtp','ses','sns']).default('none'),ai:z.literal('off').default('off')}).strict().prefault({}),
 backup:z.object({directory:z.string(),days:z.number().int().min(1).max(3650),utcHour:z.number().int().min(0).max(23),bucket:z.string().regex(/^[a-z0-9][a-z0-9.-]{1,60}[a-z0-9]$/).optional()}).strict().optional(),
 display:z.object({name:z.string().min(1).max(56).default('Budget-Panda'),logo:z.string().regex(/^\/[a-z0-9_-]+\.(webp|png)$/i).default('/panda-mark.webp'),theme:z.string().regex(/^[a-z-]{2,25}$/).optional(),language:z.enum(lang).default('en'),languages:z.array(z.enum(lang)).min(1).default(lang),currency:z.string().default('INR'),currencies:z.array(z.enum(['INR','USD','EUR','GBP','AUD','CAD','SGD','MYR','AED','CHF','NZD','ZAR','PHP','LKR','BDT','THB','CNY','BRL','MXN','JPY'])).min(1).default(['INR','USD','EUR','GBP','AUD','CAD','SGD','MYR','AED','CHF','NZD','ZAR','PHP','LKR','BDT','THB','CNY','BRL','MXN','JPY']),region:z.string().regex(/^[A-Z]{2}$/).default('IN'),timezone:z.string().min(1).max(70).default('Asia/Kolkata'),fiscal:z.number().int().min(1).max(12).default(4),
 modules:z.array(z.enum(moduleNames)).default(moduleNames),guests:z.boolean().default(true),families:z.boolean().default(true),regions:z.boolean().default(false)}).strict().prefault({})
}).strict();
export function parseConfig(input){
 const c=options.parse(input),pg=c.mode==='postgres',hosted=['managed','self-hosted'].includes(c.mode);
 const fail=msg=>{throw Error(msg)};
 if(!c.display.languages.includes(c.display.language)||!c.display.currencies.includes(c.display.currency)||!c.display.currencies.includes('INR'))fail('Choose enabled defaults and retain INR for previous records.');
 new Intl.DateTimeFormat('en',{timeZone:c.display.timezone});
 if(new Set(Object.values(c.ports)).size<3) fail('Each internal service needs a distinct port.');
 if(c.display.theme&&!['system','glacier','obsidian','pearl','emerald','graphite','aurora','eclipse','cobalt','violet','forest','midnight','ocean','copper'].includes(c.display.theme))fail('Unknown theme.');
 if(c.mode==='browser'&&(c.auth.phone!=='off'||c.auth.mfa!=='optional'||c.auth.registration==='invite'))fail('Browser mode does not manage identities.');
 if(c.auth.provider!==(pg?'gotrue':hosted?'supabase':'local'))fail('Authentication mode does not match database mode.');
 if(pg!==!!c.database)fail('Only standalone PostgreSQL uses database configuration.');
 if(!c.display.modules.includes("groups"))c.display.guests=false;
 if(!c.display.modules.includes("attachments")&&c.storage.driver!=="off")fail("Enable the attachment module before choosing storage.");
 if(pg){
  const {host,network}=c.database;
  if(network==='local'&&!['127.0.0.1','localhost'].includes(host)||network==='compose'&&host!=='db')fail('Remote PostgreSQL requires TLS verification.');
  if(c.project&&c.project!==c.site)fail('Route the private API through the site origin.');
  if(!/^sb_publishable_[A-Za-z0-9_-]{20,150}$/.test(c.publicKey||''))fail('Generate a public app identifier.');
  if(c.auth.email==='provider'||c.auth.phone==='provider')fail('Configure SMTP or SES for GoTrue.');
  if(!c.backup||!c.backup.directory.startsWith('/'))fail('Configure an absolute backup directory.');
  if(c.auth.external.some(p=>p!=='keycloak'))fail('Federate standalone OIDC through the Keycloak broker.');
  c.project=c.site;c.display.regions=true;
 }else if(hosted){
  publicConfig(c.project,c.publicKey);
  if(!c.project||!c.publicKey)fail('A public cloud project and key are required.');
  if(c.auth.mfa==='required')fail('Configure and test a restrictive AAL2 policy on the provider before requiring MFA.');
 }else if(c.project||c.publicKey||c.auth.external.length)fail('Browser mode has no cloud identity.');
 const d=c.storage;
 if((!pg&&!['off','supabase'].includes(d.driver))||(!hosted&&d.driver==='supabase'))fail('Storage driver is incompatible with the backend.');
 if(d.driver==='supabase'&&(d.bucket!=='bp-receipts'||d.maxMB>5))fail('Use the private bp-receipts bucket with at most 5 MB.');
 if(d.driver==='local'&&(!d.root?.startsWith('/')||resolve(d.root)==='/'))fail('Use a dedicated absolute data directory.');
 if(['s3','minio','r2','supabase'].includes(d.driver)&&!d.bucket)fail('Set a private bucket.');
 if(['r2','minio'].includes(d.driver)&&!d.endpoint)fail('Set a TLS endpoint.');
 if(!pg&&c.auth.phone==='twilio'||!pg&&c.auth.email!=='provider'||!pg&&c.integrations.notifications!=='none')fail('Configure hosted communication providers externally.');
 if(c.auth.external.length&&c.auth.registration==='invite'&&pg)fail('Use invite-only local authentication or test an IdP registration policy first.');
 if(!pg&&c.integrations.cache!=='memory')fail('A shared cache requires a gateway.');
 return c;
}
export function projectConfig(c){
 return {mode:c.mode,site:c.site,version:1,display:c.display,auth:{external:c.auth.external,registration:c.auth.registration,mfa:c.auth.mfa,minPassword:c.auth.minPassword,phone:c.auth.phone!=='off'},rates:c.integrations.rates,
 storage:{driver:c.storage.driver,maxMB:c.storage.maxMB,...(c.storage.driver==='supabase'?{bucket:c.storage.bucket}:{})}};
}
export async function configuration(file=process.env.BP_CONFIG||'config.json'){
 return parseConfig(JSON.parse(process.env.BP_CONFIG_JSON && file===(process.env.BP_CONFIG||'config.json') ? process.env.BP_CONFIG_JSON:await readFile(file,'utf8')));
}
const keys=['DB_AUTH_PASSWORD','DB_API_PASSWORD','JWT_SECRET','FILE_KEY','SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS','SMTP_FROM','KEYCLOAK_ID','KEYCLOAK_SECRET','KEYCLOAK_URL','TWILIO_SID','TWILIO_TOKEN','TWILIO_SERVICE','REDIS_URL','S3_ACCESS_ID','S3_ACCESS_SECRET','ALERT_ADDRESS','SNS_TOPIC','BACKUP_KEY'];
export async function secrets(c,{admin=false,archive=false}={}){
 let source={};
 if(process.env.BP_SECRETS_FILE){
  const path=process.env.BP_SECRETS_FILE;
  if((await stat(path)).mode&0o077)throw Error('Protect the secrets file with mode 0600.');
  source=JSON.parse(await readFile(path,'utf8'));
 }else if(process.env.BP_SECRET_ARN){
  const {SecretsManagerClient,GetSecretValueCommand}=await import('@aws-sdk/client-secrets-manager');
  source=JSON.parse((await new SecretsManagerClient({}).send(new GetSecretValueCommand({SecretId:process.env.BP_SECRET_ARN}))).SecretString);
 }else if(process.env.BP_PARAMETER){
  const {SSMClient,GetParameterCommand}=await import('@aws-sdk/client-ssm');
  source=JSON.parse((await new SSMClient({}).send(new GetParameterCommand({Name:process.env.BP_PARAMETER,WithDecryption:true}))).Parameter.Value);
 }
 const s=Object.fromEntries(keys.map(k=>[k,process.env['BP_'+k]||source[k]]));
 if(admin)s.ADMIN_URL=process.env.BP_ADMIN_URL;
 if(!archive)delete s.BACKUP_KEY;
 if(c.mode!=='postgres'||archive)return s;
 const need=(k,min=1)=>{if(typeof s[k]!=='string'||s[k].length<min||/[\r\n]/.test(s[k]))throw Error('Missing or invalid server setting '+k)};
 need('JWT_SECRET',48);need('DB_AUTH_PASSWORD',24);need('DB_API_PASSWORD',24);
 if(new Set([s.JWT_SECRET,s.DB_AUTH_PASSWORD,s.DB_API_PASSWORD,c.publicKey]).size!==4)throw Error('Use distinct private secrets.');
 for(const k of ['SMTP_FROM','SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS'])need(k);
 if(!/^([a-z0-9][a-z0-9.-]*)$/i.test(s.SMTP_HOST)||!/^\d{1,5}$/.test(s.SMTP_PORT)||Number(s.SMTP_PORT)<1||Number(s.SMTP_PORT)>65535||!s.SMTP_FROM.includes('@'))throw Error('Invalid email service');
 if(['ses','smtp'].includes(c.integrations.notifications))need('ALERT_ADDRESS');
 if(c.integrations.notifications==='sns')need('SNS_TOPIC');
 if(['minio','r2'].includes(c.storage.driver)){need('S3_ACCESS_ID');need('S3_ACCESS_SECRET')}
 if(c.auth.external.includes('keycloak')){for(const k of ['KEYCLOAK_ID','KEYCLOAK_SECRET','KEYCLOAK_URL'])need(k);if(!s.KEYCLOAK_URL.startsWith('https://'))throw Error('OIDC requires HTTPS.')}
 if(c.auth.phone==='twilio')for(const k of ['TWILIO_SID','TWILIO_TOKEN','TWILIO_SERVICE'])need(k);
 if(c.storage.driver!=='off'){need('FILE_KEY',43);if(Buffer.from(s.FILE_KEY,'base64').length!==32)throw Error('Use a 32-byte file key.')}
 if(c.integrations.cache!=='memory'){need('REDIS_URL');if(!s.REDIS_URL.startsWith('rediss://'))throw Error('Cache requires verified TLS.')}
 return s;
}
