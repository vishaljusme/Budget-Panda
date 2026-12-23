import {createHmac} from "node:crypto";
// Independent of database grants. Route exposure is deliberately explicit.
import {isIP} from 'node:net';
import {deny,uuid} from './services.mjs';
const reads=['GET','HEAD'];
const auth={
 '/settings':['GET'], '/verify':['GET','POST'], '/signup':['POST'], '/token':['POST'],
 '/recover':['POST'], '/otp':['POST'], '/resend':['POST'], '/logout':['POST'], '/user':['GET','PUT'],
 '/authorize':['GET'], '/callback':['GET','POST'], '/reauthenticate':['GET'], '/factors':['POST'],
 '/user/identities':['GET'], '/user/identities/authorize':['GET']
};
const tables=new Set(['/members','/families','/hearth_series','/bp_workspace','/bp_receipts']);
const procedures=new Set([
 'bp_move_budget','hearth_add_member','hearth_change_record','hearth_create_family','hearth_edit_member','hearth_guest_by_code',
 'hearth_guest_write_limit','hearth_import','hearth_join_family','hearth_organizer_list','hearth_organizer_mine',
 'hearth_organizer_save','hearth_remove_account','hearth_save_series','bp_set_region','bp_guest_region','bp_devices','bp_close'
]);
const status=new Set(['hearth_status','hearth_client_status','hearth_release_status','hearth_security_status']);
export function methods(path){
 if(['/healthz','/readyz','/api/v1/capabilities'].includes(path))return reads;
 if(path.startsWith('/api/v1/receipts/'))return uuid(path.slice('/api/v1/receipts/'.length))?['GET','POST','DELETE']:null;
 const sub=path.slice(8);
 if(path.startsWith('/auth/v1/')){
  if(Object.hasOwn(auth,sub))return auth[sub];
  const factor=/^\/factors\/([^/]+)(\/(?:challenge|verify))?$/.exec(sub);
  if(factor&&uuid(factor[1]))return factor[2]?['POST']:['GET','DELETE'];
  if(sub.startsWith('/user/identities/')&&uuid(sub.slice('/user/identities/'.length)))return ['DELETE'];
 }
 if(path.startsWith('/rest/v1/')){
  if(tables.has(sub))return reads;
  if(sub==='/records')return [...reads,'POST','PATCH','DELETE'];
  if(sub.startsWith('/rpc/')){
   const rpc=sub.slice(5);
   if(status.has(rpc))return [...reads,'POST'];
   if(procedures.has(rpc))return ['POST'];
  }
 }
 return null;
}
export function source(req,env=process.env){
 const {headers:h}=req;
 // These modes require ingress rules preventing direct access to the listener.
 const candidate=env.BP_TRUST_ALB==="1"?h['x-forwarded-for']?.split(',').at(-1).trim():
   env.BP_TRUST_FRONT==="1"?h['x-real-ip']:undefined;
 if(!candidate||!isIP(candidate))return req.socket.remoteAddress;
 return isIP(candidate)===6?new URL("http://["+candidate+"]/").hostname:candidate;
}
export function enforce(req,res,path){
 const allow=methods(path);
 if(!allow)deny(404);
 const method=req.method==='OPTIONS'?req.headers['access-control-request-method']:req.method;
 if(!allow.includes(method)){
   res.setHeader('Allow',allow.join(', ')+', OPTIONS');
   deny(405);
 }
 return allow;
}
// Only coarse availability events leave the process. No URLs, personal data or exception strings.
export function incident(send,clock=Date.now){
 let last=-Infinity,recent=[],inFlight=false;
 return async code=>{
  if(code<500||inFlight)return;
  const now=clock();
  if(now-last<300000)return;
  recent=recent.filter(t=>now-t<60000);
  recent.push(now);
  if(recent.length<3)return;
  last=now;recent=[];inFlight=true;
  try{return await send()?'sent':'disabled'}catch{return 'failed'}finally{inFlight=false}
 };
}
export function readiness(probe,clock=Date.now){
 let expires=0,current;
 return ()=>{
   if(!current||clock()>=expires){
    expires=Infinity;
    current=Promise.resolve().then(probe).catch(()=>false).then(ok=>{
     expires=clock()+(ok?1000:250);return ok;
    });
   }
   return current;
 };
}

// GoTrue additionally enforces its own project-wide quotas. Keep password and
// message attempts separate so that refresh and sign-out remain usable.
export async function guardAction(limiter,ip,suffix,grant,body,secret){
 const password=suffix==='/token'&&grant==='password';
 const messaging=['/otp','/recover','/resend','/signup'].includes(suffix);
 if(!password&&!messaging)return;
 const action=password?'login':'send';
 if(await limiter.hit(action+':ip:'+ip,60)>(password?16:8))deny(429,'Please wait before retrying');
 let values;
 try{values=JSON.parse(body.toString('utf8'))}catch{return}
 const id=values?.email??values?.phone;
 if(typeof id!=='string'||!id.trim())return;
 const key=createHmac('sha256',secret).update('bp:actions:'+action+':'+id.toLowerCase().trim()).digest('hex');
 // Only a keyed digest leaves this process, never an email, phone or credential.
 if(await limiter.hit(action+':subject:'+key,60)>(password?8:3))deny(429,'Please wait before retrying');
}
