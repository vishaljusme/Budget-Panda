import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const key="virtual:budget-receipt-reader";
// Only the receipt worker imports these same-origin, content-addressed data scripts.
// No eval, remote model, uploaded pixels or change to the worker's connect-src policy.
function source(emit) {
  const core=readFileSync(require.resolve("tesseract.js-core/tesseract-core-lstm.js"),"utf8");
  const worker=readFileSync(new URL("./receipt-reader.js",import.meta.url),"utf8");
  const files=[];
  for(const id of ["tesseract.js-core/tesseract-core-lstm.wasm","@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"]){
    const raw=readFileSync(require.resolve(id)).toString("base64");
    const parts=[];
    for(let offset=0;offset<raw.length;offset+=1980000){
      const data=raw.slice(offset,offset+1980000);
      const name="bp-model-"+createHash("sha256").update(data).digest("hex").slice(0,24)+".js";
      const piece="self.bpReceiptParts.push("+JSON.stringify(data)+");";
      if(emit)emit({type:"asset",fileName:"assets/"+name,source:piece});
      parts.push(emit?'importScripts("./'+name+'");':piece);
    }
    files.push(parts.join("\n")+'\n');
  }
  return core+'\nself.bpReceiptParts=[];\n'+files[0]+
    'const wasmData=self.bpReceiptParts.join("");self.bpReceiptParts=[];\n'+files[1]+
    'const english=self.bpReceiptParts.join("");delete self.bpReceiptParts;\n'+worker;
}
// A hashed worker asset, requested only after explicit local image selection.
export function receiptReader(){
  let dev=false;
  return {
    name:"local-receipt-reader",
    resolveId(id){if(id===key)return "\0"+key},
    configureServer(server){
      dev=true;
      server.middlewares.use("/bp-receipt-dev.js",(req,res)=>{
        res.setHeader("Content-Type","text/javascript");
        res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'");
        res.end(source());
      });
    },
    load(id){
      if(id!=="\0"+key)return;
      if(dev)return 'export default "/bp-receipt-dev.js"';
      const ref=this.emitFile({type:"asset",name:"bp-scan.js",source:source(asset=>this.emitFile(asset))});
      return "export default import.meta.ROLLUP_FILE_URL_"+ref;
    }
  }
}
