// Optional providers are lazy. No provider secret is imported by the Vite graph.
import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,unlink,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {jwtVerify} from 'jose';
export class Problem extends Error{constructor(status,reason){super(reason);this.status=status}}
export const deny=(status=403,reason='Request denied')=>{throw new Problem(status,reason)};
export const uuid=x=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const sha=b=>createHash('sha256').update(b).digest('hex');
export function observability(write=line=>console.log(line)){
 let requests=0,failures=0;
 return {record(route,code,ms){requests++;if(code>=500)failures++;write(JSON.stringify({time:new Date().toISOString(),route,code,ms}))},
 metrics:()=>({requests,failures,uptime:Math.floor(process.uptime())})};
}
export function authenticate(c,s){
 const key=Buffer.from(s.JWT_SECRET);
 return async token=>{
  let claims;try{claims=(await jwtVerify(token,key,{algorithms:['HS256'],audience:'authenticated',requiredClaims:['exp','iat','sub','session_id']})).payload}catch{deny(401)}
  if(!uuid(claims.sub)||!uuid(claims.session_id)||claims.role!=='authenticated')deny(401);
  if(c.auth.mfa==='required'&&claims.aal!=='aal2')deny(403,'Second factor required');
  return claims
 };
}
export function authorizeRecord(rest){
 return async (token,id)=>{
  if(!uuid(id))deny(400);
  const res=await fetch(rest+'/bp_receipts?select=record_id,object_id&record_id=eq.'+id,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(6000)});
  const obj=res.ok&&(await res.json()).find(r=>r.record_id===id)?.object_id;
  if(!uuid(obj))deny(404,'Record unavailable');return obj;
 };
}
export async function cache(c,s){
 if(c.integrations.cache==='memory'){
  const m=new Map();
  return {async hit(id,seconds){const now=Date.now(),key=sha(id);let item=m.get(key);
   if(!item||now>=item.end){if(m.size>15000){for(const [k,v]of m)if(v.end<=now)m.delete(k);if(m.size>15000)deny(503)}
    item={n:0,end:now+1000*seconds};m.set(key,item)}return ++item.n},
   close(){}};
 }
 const {createClient}=await import('redis');
 const client=createClient({url:s.REDIS_URL,socket:{connectTimeout:4000,reconnectStrategy:false},disableOfflineQueue:true});
 client.on('error',()=>{});await client.connect();
 return {async hit(id,sec){const k='bp:limit:'+sha(id)+':'+Math.floor(Date.now()/1000/sec);return (await client.multi().incr(k).expire(k,sec*2).exec())[0]},close:()=>client.destroy()};
}
export async function bucket(driver,s){
 const root=driver.root;
 const check=k=>{if(!/^(records\/[a-f0-9-]{36}|backups\/[0-9TZ_-]{10,32}\.bp)$/.test(k))throw Error('Invalid object key');return k};
 if(driver.driver==='local'){
  const path=k=>join(root,check(k));
  await mkdir(join(root,'records'),{recursive:true,mode:0o700});
  return {put:async(k,v)=>{await mkdir(join(root,check(k).split('/')[0]),{recursive:true,mode:0o700});await writeFile(path(k),v,{flag:'wx',mode:0o600})},
   get:k=>readFile(path(k)),remove:k=>unlink(path(k)),
   async *list(prefix='records/'){for(const name of await readdir(join(root,prefix)))yield check(prefix+name)}};
 }
 if(!['s3','minio','r2'].includes(driver.driver))throw Error('Object service disabled');
 const {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand,ListObjectsV2Command}=await import('@aws-sdk/client-s3');
 const client=new S3Client({region:driver.region||process.env.AWS_REGION||'us-east-1',endpoint:driver.endpoint,forcePathStyle:driver.driver!=='s3',
  ...(s.S3_ACCESS_ID&&driver.driver!=='s3'?{credentials:{accessKeyId:s.S3_ACCESS_ID,secretAccessKey:s.S3_ACCESS_SECRET}}:{})});
 const obj=k=>({Bucket:driver.bucket,Key:check(k)});
 return {put:(k,Body)=>client.send(new PutObjectCommand({...obj(k),Body,IfNoneMatch:'*',ContentType:'application/octet-stream'})),
 async get(k){const v=await client.send(new GetObjectCommand(obj(k)));return Buffer.from(await v.Body.transformToByteArray())},
 remove:k=>client.send(new DeleteObjectCommand(obj(k))),
 async *list(Prefix='records/'){let t;do{const r=await client.send(new ListObjectsV2Command({Bucket:driver.bucket,Prefix,ContinuationToken:t}));for(const o of r.Contents||[])yield check(o.Key);t=r.NextContinuationToken}while(t)}};
}
export function seal(value,master,scope){
 const iv=randomBytes(12),enc=createCipheriv('aes-256-gcm',Buffer.from(master,'base64'),iv);
 enc.setAAD(Buffer.from(scope));const body=Buffer.concat([enc.update(value),enc.final()]);return Buffer.concat([Buffer.from('BPA1'),iv,enc.getAuthTag(),body])
}
export function unseal(buf,master,scope){
 if(buf.subarray(0,4).toString()!=='BPA1')throw Error('Unknown format');
 const dec=createDecipheriv('aes-256-gcm',Buffer.from(master,'base64'),buf.subarray(4,16));
 dec.setAAD(Buffer.from(scope));dec.setAuthTag(buf.subarray(16,32));return Buffer.concat([dec.update(buf.subarray(32)),dec.final()])
}
export function attachments(c,s,objects,authorize){
 const read=async key=>{const b=unseal(await objects.get(key),s.FILE_KEY,key);return {expires:Number(b.readBigUInt64BE()),data:b.subarray(8)}};
 return {
  async store(token,id,body){
   id=await authorize(token,id);
   if(!body.length||body.length>c.storage.maxMB*1048576)deny(413);
   const {fileTypeFromBuffer}=await import('file-type');const type=await fileTypeFromBuffer(body).catch(()=>null);
   if(!['image/jpeg','image/png','image/webp'].includes(type?.mime))deny(415,'Use JPEG, PNG or WebP');
   const sharp=(await import('sharp')).default;
   const image=await sharp(body,{limitInputPixels:16000000}).rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).jpeg({quality:87}).toBuffer().catch(()=>deny(415));
   const expiry=Buffer.alloc(8);expiry.writeBigUInt64BE(BigInt(Date.now()+c.storage.days*86400000));
   const key='records/'+id;await objects.put(key,seal(Buffer.concat([expiry,image]),s.FILE_KEY,key)).catch(e=>{if(e.code==='EEXIST'||e.name==='PreconditionFailed')deny(409,'A receipt already exists');throw e});
  },
  async load(token,id){id=await authorize(token,id);const v=await read('records/'+id).catch(()=>deny(404));if(v.expires<=Date.now())deny(410);return v.data},
  async remove(token,id){id=await authorize(token,id);await objects.remove('records/'+id)},
  async sweep(){let n=0;for await(const key of objects.list()){if((await read(key)).expires<Date.now()){await objects.remove(key);n++}}return n}
 }
}
export async function notify(c,s,kind){
 const via=c.integrations.notifications;
 if(!['health','backup','restore'].includes(kind))throw Error('Unknown notification');
 const text='Budget-Panda · Review the '+kind+' check on your server.';
 if(via==='none')return false;
 if(via==='sns'){const {SNSClient,PublishCommand}=await import('@aws-sdk/client-sns');await new SNSClient({}).send(new PublishCommand({TopicArn:s.SNS_TOPIC,Message:text}))}
 if(via==='smtp'){const nodemailer=(await import('nodemailer')).default;
 await nodemailer.createTransport({host:s.SMTP_HOST,port:Number(s.SMTP_PORT),secure:s.SMTP_PORT==='465',requireTLS:true,auth:{user:s.SMTP_USER,pass:s.SMTP_PASS}}).sendMail({from:s.SMTP_FROM,to:s.ALERT_ADDRESS,subject:'Budget-Panda operation',text})}
 if(via==='ses'){const {SESv2Client,SendEmailCommand}=await import('@aws-sdk/client-sesv2');
 await new SESv2Client({}).send(new SendEmailCommand({FromEmailAddress:s.SMTP_FROM,Destination:{ToAddresses:[s.ALERT_ADDRESS]},Content:{Simple:{Subject:{Data:'Budget-Panda operation'},Body:{Text:{Data:text}}}}}))}
 return true
}
