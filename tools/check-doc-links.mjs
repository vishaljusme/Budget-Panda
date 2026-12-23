// Verify repository-relative Markdown links; external URLs and anchor fragments
// need separate review. Walk only regular source files; exclude build and deps.
import {readdir, readFile, stat} from 'node:fs/promises';
import {dirname, join, relative, resolve, sep} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const skip=new Set(['.git','node_modules','dist','release','private','private-import']);
const failures=[];
let count=0;
async function walk(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(skip.has(entry.name)||entry.isSymbolicLink())continue;
    const file=join(dir,entry.name);
    if(entry.isDirectory()){await walk(file);continue;}
    if(!entry.isFile()||!file.endsWith('.md'))continue;
    const source=await readFile(file,'utf8');
    for(const match of source.matchAll(/\]\(([^)\s]+)\)/g)){
      const url=match[1];
      if(/^[a-z][a-z0-9+.-]*:|^[#\/]/i.test(url))continue;
      count++;
      try{
        const target=resolve(dirname(file),decodeURIComponent(url.split('#')[0]));
        if(target!==root&&!target.startsWith(root+sep))throw Error('outside repository');
        await stat(target);
      }catch{failures.push(relative(root,file)+': '+url);}
    }
  }
}
await walk(root);
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}
else console.log('PASS: '+count+' relative Markdown links resolve.');
