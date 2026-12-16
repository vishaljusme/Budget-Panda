// A read/write transaction compares the stored revision before changing the document.
export function openDeviceGroups() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('budget-panda.groups',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('groups',{keyPath:'id'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(Error('This browser could not open device storage.'));
  });
}
export async function readDeviceGroups() {
  const db=await openDeviceGroups();
  try {
    return await new Promise((resolve,reject)=>{
      const request=db.transaction('groups').objectStore('groups').getAll();
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(Error('Your groups could not be read from this browser.'));
    });
  } finally {db.close();}
}
export async function writeDeviceGroup(id,revision,body) {
  if(new TextEncoder().encode(JSON.stringify(body)).length>262144) throw Error('This group has reached its 256 KiB storage limit.');
  const db=await openDeviceGroups();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('groups','readwrite');
      const store=tx.objectStore('groups');
      const get=store.get(id);
      const next={id,revision:revision+1,body};
      let conflict=false;
      get.onsuccess=()=>{
        if((get.result?.revision||0)!==revision){conflict=true;tx.abort();return;}
        store.put(next);
      };
      tx.oncomplete=()=>resolve(next);
      tx.onabort=()=>reject(Error(conflict?'This group changed in another tab. Close the editor and reopen the entry.':'Could not save your group. Check the available browser storage.'));
    });
  } finally {db.close();}
}
