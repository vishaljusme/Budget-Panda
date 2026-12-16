import {displayTripCode} from './trip-code.js';
import { publicConfig } from './project-auth.js';
const connectionKey='budget-panda.guest-project';

export function guestLink(href, project, pinned, cloud, tripCode){
  const url=new URL(href);url.search='';url.hash='';url.searchParams.set('area','guest');
  if(tripCode)url.searchParams.set('trip',displayTripCode(tripCode));
  if(cloud){
    url.searchParams.set('workspace','cloud');
    if(project && !pinned){
      const c=publicConfig(project.url,project.key);
      if(!new URL(c.url).hostname.endsWith('.supabase.co'))throw Error('Set the Vercel project variables to share guest access for a custom Supabase domain.');
      url.hash=new URLSearchParams({project:c.url,key:c.key}).toString();
    }
  }
  return url.href;
}
function savedGuestProject(storage) {
  const saved = storage.getItem(connectionKey);
  if (!saved) return null;
  try {
    const { url, key } = JSON.parse(saved);
    const config = publicConfig(url, key);
    if (new URL(config.url).hostname.endsWith(".supabase.co")) return config;
  } catch {}
  storage.removeItem(connectionKey);
  return null;
}
export async function guestProject(project,href,storage,clearHash,approve){
  const url = new URL(href), args = new URLSearchParams(url.hash.slice(1));
  if (!args.has("project") && !args.has("key")) return project.config || savedGuestProject(storage);
  clearHash(url.pathname + url.search);
  if (project.pinned) return project.config;
  const invited = publicConfig(args.get("project"),args.get("key"));
  if (!new URL(invited.url).hostname.endsWith(".supabase.co")) throw Error("Unsupported guest project.");
  if (project.config) {
    if (invited.url !== project.config.url) throw Error("This invitation belongs to a different Supabase project from the one configured on this device.");
    return project.config;
  }
  const trusted = savedGuestProject(storage);
  if (trusted?.url === invited.url && trusted.key === invited.key) return trusted;
  const replacingKey = trusted?.url === invited.url;
  if (!(await approve?.(invited.url, replacingKey))) return null;
  storage.setItem(connectionKey, JSON.stringify(invited));
  return invited;
}
