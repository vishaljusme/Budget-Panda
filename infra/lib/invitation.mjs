import {SignJWT} from 'jose';
import nodemailer from 'nodemailer';
// Only the local administrator CLI may invoke this. The gateway blocks /admin.
export async function invite(c,s,email,transport){
 if(c.mode!=='postgres'||!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)||email.length>254)throw Error('Invalid address');
 const token=await new SignJWT({role:'service_role',aud:'authenticated'}).setIssuedAt().setExpirationTime('60s').setProtectedHeader({alg:'HS256'}).sign(Buffer.from(s.JWT_SECRET));
 const r=await fetch('http://127.0.0.1:'+c.ports.auth+'/admin/generate_link',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({type:'invite',email})});
 if(!r.ok)throw Error('Invitation refused');
 const {email_otp}=await r.json();if(!/^[0-9]{6,10}$/.test(email_otp))throw Error('Code unavailable');
 const mail=transport||nodemailer.createTransport({host:s.SMTP_HOST,port:Number(s.SMTP_PORT),secure:s.SMTP_PORT==='465',requireTLS:true,auth:{user:s.SMTP_USER,pass:s.SMTP_PASS}});
 await mail.sendMail({from:s.SMTP_FROM,to:email,subject:'Your Budget-Panda invitation',text:'Open '+c.site+'/?workspace=cloud and enter your email address. Under Other sign-in options choose Use invitation code. Your private one-time code is '+email_otp+'. It expires in 15 minutes. Never share it. If you did not expect this message, ignore it.'});
}
