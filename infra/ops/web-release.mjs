import {createHash} from "node:crypto";
import {lstatSync, readFileSync, readdirSync} from "node:fs";
import {resolve, join} from "node:path";
import {inspectReleaseExposure} from "./bla-exposure.mjs";
import {verifyTarget} from "./target.mjs";
import {publicConfig} from "../../src/project-auth.js";

// A passive marker for a source-map request. It contains no code, sources,
// directives, secrets or tracking ID. No application asset references it.
export const emptyMap = '{"version":3,"sources":[],"names":[],"mappings":""}\n';
export const mapRoutes = entry => ["/assets/index.js.map", "/"+entry+".map"]
  .map(p=>p+" /source-index.json 200\n").join("");
const rootFiles = ["_headers","budget-panda.webp","panda-mark.webp","mark.svg","orbit.svg","sample.csv"];
const assetName = /^assets\/(?:bp-[a-zA-Z0-9_-]{16}\.(?:js|css)|bp-model-[a-f0-9]{24}\.js|bp-scan-[a-zA-Z0-9_-]{8}\.js|[a-zA-Z0-9_.-]+-[a-zA-Z0-9_-]{8,}\.woff2)$/;
const logoName = /^[a-zA-Z0-9_-]+\.(?:png|webp)$/i;
const localTags = /<(?:script|link)\b[^>]*\b(?:src|href)="\.\/(assets\/[A-Za-z0-9_.-]+\.(?:js|css))"[^>]*>/g;
function sri(content) {
  return "sha384-"+createHash("sha384").update(content).digest("base64");
}
function ensure(ok, message) {
  if (!ok) throw new Error("Release rejected. "+message);
}

const markers = ["bp3_SecretSentinel_01","bp3_AdminSentinel_02","bp3_UnapprovedSentinel_03"];
const credentials = /-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@|sb_secret_[a-z0-9_-]{18,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/i;
function checkContents(s) {
  ensure(!markers.some(secret=>s.includes(secret)) && !credentials.test(s),"Private credential or test marker detected.");
  // Legacy public anon keys are allowed. Never echo suspicious values in build logs.
  for(const match of s.matchAll(/\beyJ[\w-]{1,2048}\.([\w-]{1,8192})\.[\w-]+/g)){
    let role;
    try{role=JSON.parse(Buffer.from(match[1],"base64url").toString("utf8")).role;}catch{continue;}
    ensure(!role || role==="anon","Non-public token found.");
  }
  ensure(!/sourceMappingURL\s*=|sourceURL\s*=|(?:^|\n)\s*(?:X-)?SourceMap\s*:|["']sourcesContent["']\s*:/i.test(s),
    "Debug metadata or source map detected.");
}

// Run this both at build time and on the final folder before upload.
// Inspect only a stable local directory. Reject partial results, including
// symlinks and inputs over the scanner's limits, without following references.
export function verifyWebRelease(dir, env=process.env) {
  const root=resolve(dir);
  ensure(lstatSync(root).isDirectory(),"Expected a release directory.");
  const report=inspectReleaseExposure(root);
  ensure(report.status==="complete" && !report.limitations.length,"BLA could not inspect the entire release.");
  ensure(!report.findings.length,"BLA found a source map reference or embedded source.");
  const files=new Map();
  let total=0, scripts=0;
  function inspect(prefix){
    for(const item of readdirSync(join(root,prefix),{withFileTypes:true})){
      const name=prefix+item.name;
      if(item.isDirectory() && name==="assets"){inspect("assets/");continue;}
      ensure(item.isFile() && (prefix ? assetName.test(name) :
        rootFiles.includes(name) || logoName.test(name) ||
        ["budget-panda.json","index.html","source-index.json","_redirects","setup.sql"].includes(name)),
        "Unexpected file in the static output.");
      const path=join(root,name), st=lstatSync(path);
      total+=st.size;
      ensure(st.isFile() && st.nlink===1 && st.size<=2*1024*1024 && total<=32*1024*1024,"Invalid public file or size.");
      const bytes=readFileSync(path);
      checkContents(bytes.toString("utf8"));
      if(/\.(?:js|css)$/.test(name))scripts++;
      files.set(name,bytes);
    }
  }
  inspect("");
  ensure(scripts>0 && report.filesInspected===scripts,"Unexpected script or stylesheet inventory.");
  const read=name=>files.get(name)?.toString("utf8");
  ensure(rootFiles.every(name=>files.get(name)?.length),"Incomplete public resource set.");
  const d=JSON.parse(read("budget-panda.json"));
  verifyTarget(d,env);
  if(d.project){
    const p=publicConfig(d.project.url,d.project.key);
    ensure(p.key===d.project.key && p.url===d.project.url && Object.keys(d.project).length===2,"Invalid public profile.");
  }
  ensure(files.has("setup.sql")===(d.mode==="browser"),"Setup SQL is reserved for browser setup.");
  if(files.has("setup.sql")){
    ensure(d.mode==="browser" && files.get("setup.sql").equals(readFileSync(new URL("../../public/setup.sql",import.meta.url))),
      "Only local setup may include the bundled SQL file.");
  }
  const html=read("index.html")||"";
  const tags=[...html.matchAll(localTags)];
  const entry=tags.find(([tag])=>tag.startsWith("<script"))?.[1];
  ensure(entry && /^assets\/bp-[a-zA-Z0-9_-]{16}\.js$/.test(entry),"Missing production script.");
  ensure(tags.length===(html.match(/<script\b|<link\b[^>]*\brel="(?:stylesheet|modulepreload)"/g)||[]).length,"Unexpected HTML dependency.");
  for(const [tag,name] of tags){
    ensure(files.has(name) && tag.includes(' integrity="'+sri(files.get(name))+'"') &&
      (tag.match(/\bintegrity=/g)||[]).length===1,"Entry integrity check failed.");
  }
  ensure(read("source-index.json")===emptyMap && read("_redirects")===mapRoutes(entry),"Invalid source-map marker or routes.");
  return {mode:d.mode,files:files.size,integrityTags:tags.length,report};
}
export function checkAndReport(root, env){
  const {mode,files,integrityTags,report}=verifyWebRelease(root,env);
  console.log(mode+" · "+files+" public files checked, "+integrityTags+" integrity tags verified. BLA checked "+
    report.filesInspected+" JS/CSS files ("+report.bytesRead+" bytes), no findings or skipped files.");
}

// Only approved public resources are copied. Avoid copying an operator's entire
// public directory and subsequently deleting sensitive files.
export function releaseGuard(discovery,logo,env){
  let publicDir;
  return {
    name:"budget-panda-release", apply:"build", enforce:"post",
    configResolved(config){
      ensure(config.build.sourcemap===false && config.build.minify && !config.build.copyPublicDir,
        "Enable minification and disable source maps and broad public copying.");
      publicDir=config.publicDir;
    },
    generateBundle:{order:"post",handler(options,bundle){
      const entry=Object.values(bundle).find(chunk=>chunk.type==="chunk" && chunk.isEntry);
      ensure(entry,"Missing HTML entry.");
      this.emitFile({type:"asset",fileName:"source-index.json",source:emptyMap});
      this.emitFile({type:"asset",fileName:"_redirects",source:mapRoutes(entry.fileName)});
      const names = new Set(rootFiles);
      if(discovery.mode==="browser") names.add("setup.sql");
      if(logo && logoName.test(logo.slice(1))) names.add(logo.slice(1));
      // Hash only after Vite has resolved dynamic imports and preload lists.
      const page=bundle["index.html"];
      ensure(page?.type==="asset","Missing index document.");
      page.source=page.source.toString().replace(localTags,(tag,name)=>{
        const file=bundle[name];
        ensure(file,"Unresolved HTML asset.");
        return tag.slice(0,-1)+' integrity="'+sri(file.type==="chunk"?file.code:file.source)+'">';
      });
      ensure(publicDir && lstatSync(publicDir,{throwIfNoEntry:false})?.isDirectory(),"Invalid public directory.");
      for(const fileName of names){
        const path=join(publicDir,fileName);
        ensure(lstatSync(path,{throwIfNoEntry:false})?.isFile(),"Missing or linked public asset.");
        this.emitFile({type:"asset",fileName,source:readFileSync(path)});
      }
    }},
    // Independently verify the final files after writing them.
    writeBundle:{order:"post",sequential:true,handler(output){
      checkAndReport(output.dir,env);
    }}
  };
}
