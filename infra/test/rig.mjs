import {mkdtemp,rm,readFile,mkdir,writeFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {parseConfig} from '../lib/config.mjs';
import {migrate,admin} from '../lib/database.mjs';
export const secret=()=>randomBytes(36).toString('base64url');
export async function fixture(){
 const d=await mkdtemp(join(tmpdir(),'bp-pg-')),port=36000+Math.floor(Math.random()*1200);
 const c=parseConfig(JSON.parse(await readFile(new URL('../config.example.json',import.meta.url))));
 c.database.port=port;c.ports={gateway:port+2000,rest:port+4000,auth:port+6000};c.storage.root=join(d,'files');c.backup.directory=join(d,'backups');
 const pw=secret();await writeFile(d+"/pw",pw+"\n",{mode:0o600});
 const s={ADMIN_URL:'postgres://postgres:'+pw+'@127.0.0.1:'+port+'/panda',JWT_SECRET:secret(),DB_AUTH_PASSWORD:secret(),DB_API_PASSWORD:secret(),FILE_KEY:randomBytes(32).toString('base64'),BACKUP_KEY:randomBytes(32).toString('base64'),SMTP_HOST:'127.0.0.1',SMTP_FROM:'test@budget.test',SMTP_PORT:String(port+8000),SMTP_USER:'test',SMTP_PASS:secret()};
 function exec(bin,args){let r=spawnSync(bin,args,{encoding:'utf8',env:{...process.env,PGPASSWORD:pw,LC_ALL:'C'}});if(r.status)throw Error(r.stderr.slice(-850)||bin+' failed');}
 const dir=d+'/cluster';const stop=async()=>{exec('pg_ctl',['-D',dir,'-m','immediate','stop']);await rm(d,{recursive:true,force:true})};
 exec('initdb',['-D',dir,'-U','postgres','--auth-host=scram-sha-256','--auth-local=scram-sha-256','--pwfile='+d+'/pw','--encoding=UTF8','--no-locale']);
 exec('pg_ctl',['-l',d+'/pg.log','-D',dir,'-o',"-c unix_socket_directories= -h 127.0.0.1 -p "+port+" -c jit=off",'start']);
 try{
  exec('createdb',['-h','127.0.0.1','-p',String(port),'-U','postgres','panda']);
  await migrate(c,s,!!process.env.TEST_DIAG);return {c,s,d,stop};
 }catch(e){await stop(); throw e}
}
