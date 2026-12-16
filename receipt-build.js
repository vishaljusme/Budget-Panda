import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const key="virtual:budget-receipt-reader";
function source(){
  const core=readFileSync(require.resolve("tesseract.js-core/tesseract-core-lstm.wasm.js"),"utf8");
  const data=readFileSync(require.resolve("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz")).toString("base64");
  const worker=readFileSync(new URL("./receipt-reader.js",import.meta.url),"utf8");
  return core+"\nconst english="+JSON.stringify(data)+";\n"+worker;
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
      const ref=this.emitFile({type:"asset",name:"bp-scan.js",source:source()});
      return "export default import.meta.ROLLUP_FILE_URL_"+ref;
    }
  }
}
