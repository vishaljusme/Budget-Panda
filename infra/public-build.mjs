// This is the only bridge from administrator configuration into the client build.
import {configuration,projectConfig} from './lib/config.mjs';
try{
 const c=await configuration();
 process.stdout.write(JSON.stringify({public:projectConfig(c),url:c.project,key:c.publicKey}));
}catch{console.error("Invalid BP_CONFIG. Run node infra/cli.mjs check to validate your settings.");process.exitCode=1}
