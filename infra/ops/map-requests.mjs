// Accept one request path per line from an existing private export. The caller
// controls retention. Print counts only, without URLs, user IDs or query strings.
import {createInterface} from "node:readline";
import {pathToFileURL} from "node:url";

export async function countMapRequests(input) {
  const totals={indexMap:0, bundleMap:0, otherMap:0, ignored:0};
  for await(const raw of createInterface({input,crlfDelay:Infinity})){
    const path=raw.split(/[?#]/,1)[0].trim();
    if(path==="/assets/index.js.map")totals.indexMap++;
    else if(/^\/assets\/bp-[\w-]{16}\.js\.map$/.test(path))totals.bundleMap++;
    else if(/^\/[^\s]*\.map$/i.test(path))totals.otherMap++;
    else totals.ignored++;
  }
  return totals;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.stdin.isTTY)throw new Error("Supply one request path per line on standard input.");
  console.log(JSON.stringify(await countMapRequests(process.stdin)));
}
