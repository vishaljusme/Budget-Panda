// Supply region-specific quotes in USD. A missing price must not silently become zero.
const monthly={vCPUHour:730,memoryGBHour:1460,dbHour:730,dbGB:20,backupGB:20,albHour:730,lcuHour:730,natHour:730,natGB:10,objectGB:5,logGB:2,secretMonth:1,other:1};
const cost=Object.fromEntries(process.argv.slice(2).map(x=>x.split('=')));
let total=0;
for(const [k,units] of Object.entries(monthly)){
 if(!cost[k]||!(Number(cost[k])>=0)||!Number.isFinite(Number(cost[k]))){console.log('Missing USD unit price for '+k+' × '+units);process.exitCode=1;continue}
 total+=units*Number(cost[k]);
}
if(!process.exitCode)console.log('Estimated monthly USD '+total.toFixed(2)+' excluding tax and anything outside your quote.');
