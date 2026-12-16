import {fixture} from './rig.mjs';
import {migrate,admin} from '../lib/database.mjs';
const {c,s,stop}=await fixture();
try{await migrate(c,s,!!process.env.TEST_DIAG);const db=await admin(c,s);console.log('Bootstrap replay', (await db.query('select public.hearth_client_status() as schema')).rows);await db.end()}finally{await stop()}
