// Preflight only. Decode a single static image and re-encode pixels before use.
// File extensions and the type reported by the picker are insufficient on their own.
const invalid=()=>{throw Error("Choose a valid JPEG, PNG or WebP photo up to 16 megapixels.")};
export async function preflightPhoto(blob,bytes,{jpegOnly=false}={}){
 if(!blob||blob.size>bytes||blob.size<12)invalid();
 const view=new DataView(await blob.slice(0,262144).arrayBuffer());
 const len=view.byteLength;
 let w=0,h=0,type;
 if(view.getUint16(0)===0xffd8){
  type="image/jpeg";
  for(let i=2;i+9<len;){
   if(view.getUint8(i++)!==255)invalid();
   while(i+9<len&&view.getUint8(i)===255)i++;
   const marker=view.getUint8(i++);
   const count=view.getUint16(i);
   if(count<2||i+count>len||marker===0xda||marker===0xd9)invalid();
   if([0xc0,0xc1,0xc2].includes(marker)){
    if(count<8)invalid();
    h=view.getUint16(i+3);w=view.getUint16(i+5);break;
   }
   i+=count;
  }
 }else if(!jpegOnly&&len>=33&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(8)===13&&view.getUint32(12)===0x49484452){
  type="image/png";w=view.getUint32(16);h=view.getUint32(20);
 }else if(!jpegOnly&&len>=30&&view.getUint32(0)===0x52494646&&view.getUint32(8)===0x57454250){
  type="image/webp";
  switch(view.getUint32(12)){
   case 0x56503820: w=view.getUint16(26,true)&16383;h=view.getUint16(28,true)&16383;break;
   case 0x5650384c: {const bits=view.getUint32(21,true);w=1+(bits&16383);h=1+((bits>>>14)&16383);break}
   case 0x56503858:
    if(view.getUint8(20)&2)invalid();
    w=1+view.getUint16(24,true)+65536*view.getUint8(26);
    h=1+view.getUint16(27,true)+65536*view.getUint8(29);break;
  }
 }
 if(!type||type!==blob.type||!w||!h||w*h>16000000||Math.max(w,h)>16384)invalid();
 return {w,h};
}
export async function receiptBitmap(blob,bytes){
 const {w,h}=await preflightPhoto(blob,bytes);
 const bitmap=await createImageBitmap(blob);
 if(bitmap.width*bitmap.height!==w*h){bitmap.close();invalid()}
 return bitmap;
}
