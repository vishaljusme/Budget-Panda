// Run at the repository root. Never put the sample in dist.
import {build} from "esbuild";
import {createHash} from "node:crypto";
import {writeFile} from "node:fs/promises";
const {outputFiles}=await build({
  entryPoints:["examples/planner-demo.jsx"],bundle:true,write:false,minify:true,
  outdir:"demo-output",loader:{".woff2":"dataurl",".webp":"dataurl"},
  define:{"import.meta.env":"{}","process.env.NODE_ENV":'"production"'},
  plugins:[{name:"demo-only",setup(api){
    api.onResolve({filter:/^virtual:budget-receipt-reader$/},()=>({path:"no-reader",namespace:"demo"}));
    api.onLoad({filter:/.*/,namespace:"demo"},()=>({contents:'export default ""'}));
  }}]
});
const script=outputFiles.find(f=>f.path.endsWith(".js")).text.trim().replaceAll("</script","<\\/script");
const styles=outputFiles.find(f=>f.path.endsWith(".css")).text.trim();
const signature=createHash("sha256").update(script).digest("base64");
const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; script-src \'sha256-'+signature+'\'; form-action \'none\'; base-uri \'none\'">'+
  '<title>Budget-Panda · Money planner sample</title><style>'+styles+'</style></head><body><div id="root"></div><script>'+script+'</script></body></html>';
await writeFile(process.argv[2]||"../Budget-Panda-Money-Planner-Preview.html",page);
