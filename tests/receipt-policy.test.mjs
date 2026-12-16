import test from 'node:test';
import assert from 'node:assert/strict';
import {preflightPhoto} from '../src/receipt-policy.js';
import {preferences} from '../src/platform.js';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/w8AAgMBApfTVOsAAAAASUVORK5CYII=', 'base64');
test('receipt preflight rejects invalid dimensions, disguised files and oversized downloads before decode', async()=>{
 const photo=(type='image/png',data=png)=>new Blob([data],{type});
 assert.deepEqual(await preflightPhoto(photo(),png.length),{w:1,h:1});
 const big=Buffer.from(png);big.writeUInt32BE(88888,16);
 for(const b of [photo('image/png',big),photo('image/jpeg'),photo('image/png','not a photo for the ledger'),photo('image/svg+xml')]){
   await assert.rejects(preflightPhoto(b,2048));
 }
 await assert.rejects(preflightPhoto(photo(),4));
 await assert.rejects(preflightPhoto(photo(),2048,{jpegOnly:true}));
});
test('unusable preference values cannot break a report or override a valid workspace',()=>{
 const p=preferences("sample",{region:"?",fiscal_start:13,timezone:"Nowhere/Nowhere",workspace_kind:"unknown"});
 assert.equal(p.kind,"family");assert.equal(p.region,"IN");assert.equal(p.fiscal,4);
 assert.doesNotThrow(()=>new Intl.DateTimeFormat(p.language,{timeZone:p.zone}));
 const v=preferences("sample",{timezone:"UTC",workspace_kind:"personal",region:"SG",fiscal_start:1});
 assert.equal(v.zone,"UTC");assert.equal(v.kind,"personal");assert.equal(v.region,"SG");assert.equal(v.fiscal,1)
});
