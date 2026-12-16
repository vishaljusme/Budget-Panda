import {source,enforce,incident,readiness,guardAction} from './lib/edge-policy.mjs';
import {webFiles} from './lib/web.mjs';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {configuration,secrets,projectConfig} from './lib/config.mjs';
import {service} from './lib/database.mjs';
import {authenticate,authorizeRecord,observability,Problem,deny,cache,attachments,bucket,notify} from './lib/services.mjs';
const json=(res,status,v)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(v))};
async function body(req,max){
 if(Number(req.headers['content-length'])>max)deny(413);
 let n=0,out=[];for await(const chunk of req){if((n+=chunk.length)>max)deny(413);out.push(chunk)}return Buffer.concat(out);
}
export async function gateway(c,s,logger=observability()){
 if(c.mode!=='postgres')throw Error('Use the static web build for this deployment.');
 const serve=await webFiles(c,process.env.BP_DIST);
 const auth='http://127.0.0.1:'+c.ports.auth,rest='http://127.0.0.1:'+c.ports.rest,limiter=await cache(c,s),verify=authenticate(c,s);
 const files=c.storage.driver==='off'?null:attachments(c,s,await bucket(c.storage,s),authorizeRecord(rest));
 const alert=incident(()=>notify(c,s,'health'));
 const health=readiness(async()=>{
  const [a,b]=await Promise.all([auth+'/health',rest+'/rpc/hearth_client_status'].map(u=>fetch(u,{signal:AbortSignal.timeout(3000),redirect:'error'})));
  await a.body?.cancel();
  if(!b.ok){await b.body?.cancel();return false}
  return Number(await b.json())>=7&&a.ok;
 });
 const server=createServer({requestTimeout:30000,headersTimeout:12000},async(req,res)=>{
  let route='blocked';const start=Date.now(),method=req.method;
  res.on('finish',()=>{
   logger.record(route,res.statusCode,Date.now()-start);
   if(res.statusCode>=500&&c.integrations.notifications!=='none'){
    void alert(res.statusCode).then(state=>{if(state)logger.record('alert',state==='sent'?200:503,Date.now()-start)});
   }
  });
  try{
   res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
   res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; sandbox");
   res.setHeader('X-Frame-Options','DENY');
   res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
   const origin=req.headers.origin;
   if(origin&&origin!==c.site)deny();
   if(origin){res.setHeader('Access-Control-Allow-Origin',c.site);res.setHeader('Vary','Origin')}
   if(req.url.length>16384||!req.url.startsWith('/')||req.url.startsWith('//')||/[\\#]/.test(req.url))deny(400);
   const u=new URL(req.url,c.site),path=u.pathname;
   if(path!==req.url.split('?')[0]||/%|\/\//.test(path))deny(400);
   if(path.startsWith('/api/')||path.startsWith('/auth/')||path.startsWith('/rest/')||path==='/healthz'||path==='/readyz'){
    const allow=enforce(req,res,path);
    if(method==='OPTIONS'){res.setHeader('Access-Control-Allow-Headers','authorization,apikey,content-type,x-client-info,x-supabase-api-version,prefer,range,range-unit,accept-profile,content-profile');res.setHeader('Access-Control-Allow-Methods',allow.join(', '));res.writeHead(204);return res.end()}
   }
   if(path==='/healthz'){route='health';return json(res,200,{live:true,version:1})}
   if(path==='/readyz'){route='readiness';const ok=await health().catch(()=>false);return json(res,ok?200:503,{ready:ok})}
   if(path==='/api/v1/capabilities'){route='discovery';return json(res,200,projectConfig(c))}
   const category=path.startsWith('/auth/v1/')?'auth':path.startsWith('/rest/v1/')?'rest':path.startsWith('/api/v1/receipts/')?'receipt':'unknown';
   route=category;
   if(category==='unknown'){route='web';if(await serve(path,req,res))return;deny(404)}
   const suffix=path.slice(8);
   const publicAuth=category==='auth'&&method==='GET'&&['/verify','/authorize','/callback'].includes(suffix);
   if(!publicAuth&&req.headers.apikey!==c.publicKey)deny(401);
   const bucketId=category==='auth'?'auth':'data';
   const ip=source(req);
   if(await limiter.hit(bucketId+ip,60)>(category==='auth'?40:600))deny(429,'Please wait before retrying');
   const bearer=req.headers.authorization||'',token=bearer.startsWith('Bearer ')?bearer.slice(7):'';
   const user=token&&token!==c.publicKey;
   if(category!=='auth'&&user)await verify(token);
   if(category==='receipt'){
    if(!user||!files)deny();
    const id=path.slice('/api/v1/receipts/'.length);
    if(method==='GET'){const data=await files.load(token,id);res.writeHead(200,{'Content-Disposition':'attachment; filename="receipt.jpg"','Content-Type':'image/jpeg'});return res.end(data)}
    if(method==='POST')await files.store(token,id,await body(req,c.storage.maxMB*1048576));
    else if(method==='DELETE')await files.remove(token,id);else deny(405);
    return json(res,200,{ok:true})
   }
   if(category==='auth'&&c.auth.registration==='invite'&&suffix==='/signup')deny(403,'Invitations only');
   const headers={};
   for(const n of ['content-type','accept','prefer','range','range-unit','x-client-info','x-supabase-api-version'])if(req.headers[n])headers[n]=req.headers[n];
   if(user)headers.authorization=bearer;
   if(category==='auth'){headers['x-forwarded-proto']='https';headers['x-forwarded-host']=new URL(c.site).host;headers['x-forwarded-for']=ip;headers['user-agent']=(req.headers['user-agent']||'').slice(0,300)}
   const payload=['GET','HEAD'].includes(method)?undefined:await body(req,category==='auth'?65536:5000000);
   if(category==='auth'&&method==='POST')await guardAction(limiter,ip,suffix,u.searchParams.get('grant_type'),payload,s.JWT_SECRET);
   const r=await fetch((category==='auth'?auth:rest)+suffix+u.search,{method,headers,body:payload,redirect:'manual',signal:AbortSignal.timeout(25000)});
   if(r.status>=500){await r.body?.cancel();deny(503,'The service is temporarily unavailable')}
   if(r.status>=300&&r.status<400&&r.headers.has('location')){
    const next=new URL(r.headers.get('location'),c.site);
    if(next.username||next.password||next.protocol!=='https:'||(next.origin!==c.site&&!(suffix==='/authorize'&&s.KEYCLOAK_URL&&next.origin===new URL(s.KEYCLOAK_URL).origin)))deny();
    res.setHeader('Location',next.href)
   }
   for(const n of ['content-type','content-range','preference-applied','range-unit','retry-after','set-cookie'])if(r.headers.has(n))res.setHeader(n,n==='set-cookie'?r.headers.getSetCookie():r.headers.get(n));
   const data=Buffer.from(await r.arrayBuffer());
   if(r.status>=400){
    let e={};try{e=JSON.parse(data.toString())}catch{}
    const out={};
    for(const k of ['code','error_code','error','message','msg','error_description'])if(typeof e[k]==='string'||typeof e[k]==='number')out[k]=String(e[k]).slice(0,220);
    if(category==='rest'&&!['P0001','PT401','PT403'].includes(e.code))out.message='Could not complete the request';
    return json(res,r.status,out)
   }
   res.writeHead(r.status);res.end(data)
  }catch(e){if(res.headersSent){res.destroy();return}const known=e instanceof Problem;if(known&&e.status===429)res.setHeader('Retry-After','60');json(res,known?e.status:503,{message:known?e.message:'Service temporarily unavailable'})}
 });
 server.on('close',()=>limiter.close());
 server.listen(c.ports.gateway,c.bind);await once(server,'listening');return server;
}
export async function run(c,s,debug=false){
 const children=['auth','rest'].map(k=>service(c,s,k,false,debug));let done=false;
 const end=()=>{done=true;for(const child of children)child.kill('SIGTERM')};
 let server;
 const close=()=>{end();server?.close();server?.closeAllConnections()};
 for(const child of children){child.on('error',close);child.once('close',()=>{if(!done){process.exitCode=1;close()}})}
 server=await gateway(c,s).catch(e=>{end();throw e});
 if(done){close();throw Error('Service unavailable')}
 const interval=setInterval(()=>console.log(JSON.stringify({type:'heartbeat',uptime:Math.floor(process.uptime())})),60000);interval.unref();server.on('close',()=>clearInterval(interval));
 return close
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 try{const c=await configuration();const close=await run(c,await secrets(c));process.on('SIGINT',close);process.on('SIGTERM',close)}
 catch{console.error('Startup refused. Run the configuration and prerequisite checks.');process.exitCode=1}
}
