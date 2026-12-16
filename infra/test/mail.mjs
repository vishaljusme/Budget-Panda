// Local sink for the disposable integration fixture only. Nothing is logged or delivered.
import {createServer} from "node:net";
import {once} from "node:events";
export async function sink(port){
 const messages=[];
 const server=createServer(s=>{
  s.setEncoding('utf8');s.write("220 localhost ESMTP\r\n");let buffer='',message=null;
  s.on('error',()=>{});
  s.on('data',str=>{
   buffer+=str;for(let end;(end=buffer.indexOf('\r\n'))>=0;){
    const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
    if(message!==null){if(line!=='.'){message+=line+'\r\n';continue}messages.push(message);message=null;s.write('250 queued\r\n');continue}
    if(/^EHLO/i.test(line))s.write("250-localhost\r\n250 AUTH PLAIN\r\n");
    else if(/^AUTH/i.test(line))s.write("235 accepted\r\n");
    else if(/^DATA/i.test(line)){message='';s.write('354 mail\r\n')}
    else if(/^QUIT/i.test(line))s.end("221 done\r\n");
    else s.write("250 ok\r\n");
   }
  })
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');
 return {messages,stop:()=>server.close()}
}
