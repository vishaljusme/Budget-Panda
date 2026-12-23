// The worker loads the packaged engine and language pack on this origin. It accepts pixel
// buffers only and is terminated by its owner after a single recognition.
self.onmessage=async ({data:{buffer,width,height}})=>{
  try{
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1800||height>1800||buffer.byteLength!==width*height*4)throw Error();
    const bytes=Uint8Array.from(atob(english),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const trained=new Uint8Array(await new Response(stream).arrayBuffer());
    const apiLib=await TesseractCore({wasmBinary:Uint8Array.from(atob(wasmData),c=>c.charCodeAt(0)),print(){},printErr(){},TesseractProgress(){}});
    apiLib.FS.writeFile("/eng.traineddata",trained);
    const api=new apiLib.TessBaseAPI();
    if(api.Init("/","eng",1)!==0)throw Error();
    const address=apiLib._malloc(buffer.byteLength);
    apiLib.HEAPU8.set(new Uint8Array(buffer),address);
    api.SetImage(address,width,height,4,width*4);
    api.SetPageSegMode(6);
    api.SetSourceResolution(200);
    const text=api.GetUTF8Text();
    self.postMessage({text:String(text||"").slice(0,4000)});
  }catch{self.postMessage({text:""})}
};
