import {execFileSync} from 'node:child_process';
const url=(process.argv[2]||execFileSync('git',['remote','get-url','origin'],{encoding:'utf8'})).trim().replace(/^git@github.com:/,'https://github.com/').replace(/\/?$/,'').replace(/\.git$/,'');
if(!/^https:\/\/github\.com\/[\w-]+\/[A-Za-z0-9][\w.-]*$/.test(url))throw Error('Pass the public GitHub HTTPS repository URL.');
const u=encodeURIComponent(url);
console.log('[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url='+u+')\n\n[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url='+u+'&env=VITE_SUPABASE_URL,VITE_SUPABASE_PUBLISHABLE_KEY)');
