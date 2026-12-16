import {verifyTarget} from "./target.mjs";
import {publicConfig} from "../../src/project-auth.js";
import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2]||'dist',markers=['bp3_SecretSentinel_01','bp3_AdminSentinel_02','bp3_UnapprovedSentinel_03'];
const d=JSON.parse(await readFile(join(root,'budget-panda.json'),'utf8'));
verifyTarget(d,process.env);
if(d.project)assert.deepEqual(d.project,publicConfig(d.project.url,d.project.key));
if(d.mode==='postgres')assert.equal(d.project.url,d.site);
for(const item of await readdir(root,{recursive:true,withFileTypes:true})){
 if(item.isDirectory())continue;
 assert(item.isFile()&&!/\.(map|env|key|pem|p12|jks|keystore|log|bp|tgz|zip)$/i.test(item.name)&&!/^\.env|^(config|secrets|backup)\.json$/i.test(item.name));
 const s=(await readFile(join(item.parentPath,item.name))).toString('utf8');
 for(const secret of markers)assert(!s.includes(secret));
 assert(!/-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@|sb_secret_[a-z0-9_-]{18,}/i.test(s));
}
console.log(d.mode+' · descriptor and static artifact scan passed')
