import {join,extname} from 'node:path';
import {readFile,lstat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
const mime={'.css':'text/css','.js':'application/javascript','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.html':'text/html','.json':'application/json','.csv':'text/csv','.sql':'text/plain'};
export async function webFiles(c,root){
 if(!root)return async()=>false;
 const info=JSON.parse(await readFile(join(root,'budget-panda.json'),'utf8'));
 if(info.site!==c.site||info.mode!==c.mode||info.project?.key!==c.publicKey||info.project?.url!==c.project||info.apiVersion!==1)throw Error("Build/profile mismatch");
 return async (path,req,res)=>{
  if(!['GET','HEAD'].includes(req.method))return false;
  if(path==='/')path='/index.html';
  const asset=/^\/assets\/[a-zA-Z0-9._-]+\.(css|js|woff2|webp|png|svg)$/.test(path);
  if(!asset&&!['/index.html','/sample.csv','/budget-panda.json','/panda-mark.webp','/budget-panda.webp','/orbit.svg','/mark.svg',c.display.logo].includes(path))return false;
  const file=join(root,path),data=await lstat(file).catch(()=>null);
  if(!data?.isFile())return false;
  res.setHeader('Content-Length',data.size);
  res.setHeader('Content-Type',mime[extname(path)]);
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',path.startsWith('/assets/bp-scan-')?"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'none'; frame-ancestors 'none'":path==='/index.html'?"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'"+(c.integrations.rates==='frankfurter'?' https://api.frankfurter.dev':'')+"; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; worker-src 'self' blob:":"default-src 'none'; frame-ancestors 'none'");
  if(asset)res.setHeader('Cache-Control','public,max-age=31536000,immutable');
  if(req.method==='HEAD')res.end();else await pipeline(createReadStream(file),res);
  return true
 }
}
