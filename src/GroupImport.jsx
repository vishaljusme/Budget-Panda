import React,{useEffect,useState} from 'react';
import {readDeviceGroups} from './device-groups';
import {readHouseholdGroups} from './browser-ledger';
import {importGroupCopy} from './group-copy';
export default function GroupImport({docs,members,submit,busy}){
  const [groups,setGroups]=useState(null),[selected,setSelected]=useState(''),[mapping,setMapping]=useState({}),[error,setError]=useState('');
  useEffect(()=>{let active=true;Promise.all([readDeviceGroups(),readHouseholdGroups()]).then(sources=>{
    const byId = new Map(sources.flat().map(doc => [doc.id,doc]));
    if (active) setGroups([...byId.values()]);
  }).catch(e=>{if(active)setError(e.message)});return ()=>{active=false}},[]);
  const available=groups?.filter(g=>!docs.some(d=>d.id===g.id))||[];
  const group=available.find(g=>g.id===selected);
  async function save(e){
    e.preventDefault();if(!group)return;
    const assigned=Object.values(mapping).filter(Boolean);
    if(new Set(assigned).size!==assigned.length){setError('Assign each family member once.');return;}
    try{await submit(group.id,importGroupCopy(group.body,mapping));}catch(e){setError(e.message);}
  }
  return <form className="formcontent tripform" onSubmit={save}><fieldset disabled={busy}>
    <p>Copy a device group into this family. Match people to family members to include their shares in monthly spending. The device copy stays separate. Review the group before importing. Guest access and activity history stay on this device.</p>
    {!groups&&!error&&<p role="status">Reading groups…</p>}
    {groups&&!available.length&&<p>No groups are available to import from this browser.</p>}
    {available.length>0&&<label>Device group<select required value={selected} onChange={e=>{setSelected(e.target.value);setMapping({});setError('')}}><option value="">Choose a group</option>{available.map(g=><option key={g.id} value={g.id}>{g.body.name}</option>)}</select></label>}
    {group?.body.participants.filter(p=>!p.inactive).map(p=><label key={p.id}>{p.name}<select value={mapping[p.id]||''} onChange={e=>setMapping({...mapping,[p.id]:e.target.value})}><option value="">Outside the family</option>{members.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>)}
    {error&&<p role="alert" className="feedback bad">{error}</p>}
    {group&&<button className="btn purple">{busy?'Importing…':'Import group'}</button>}
  </fieldset></form>;
}
