import React,{useState} from 'react';

export default function AccountRemoval({member,me,members,busy,hostedFamily,browserOnly=false,onSave,onCancel}){
  const self=!member, head=self&&me?.role==='master';
  const available=head?members.filter(p=>p.id!==me.id && p.user_id && p.enabled!==false):[];
  const closeFamily=!!head&&available.length===0;
  const pending=!!member&&!hostedFamily&&!member.user_id;
  const [confirmation,setConfirmation]=useState(''),[successor,setSuccessor]=useState(''),[error,setError]=useState('');
  const phrase=closeFamily?'DELETE FAMILY':pending?'REMOVE':'DELETE';
  const action=closeFamily?'Delete family and my account':self?'Delete my account':pending?'Remove profile':'Delete member account';
  async function submit(e){
    e.preventDefault();
    if(confirmation!==phrase||busy||available.length&&!successor)return;
    try{setError('');await onSave(successor||null,closeFamily);}catch(e){setError(e.message);}
  }
  return <form className="formcontent removal-form" onSubmit={submit}><fieldset disabled={busy}>
    <p>{browserOnly?'Remove '+member.name+' from the active profiles on this browser? Their recorded amounts stay in the ledger.':closeFamily?'You are the last active account. Continuing permanently deletes your sign-in, this family’s budgets, expenses, groups and remaining profiles.':
      pending?'Remove '+member.name+' and cancel any pending family invitation.':
      self?'Permanently delete your Budget-Panda sign-in and end your access to this family.':
      'Permanently delete the Budget-Panda account for '+member.name+' and end their access to this family.'}</p>
    {!browserOnly&&!closeFamily&&me&&<p>Shared financial history stays in the family. The removed profile is hidden and its linked group sign-ins are revoked.</p>}
    {available.length>0&&<label>New family head<select required value={successor} onChange={e=>setSuccessor(e.target.value)}><option value="">Choose a member</option>{available.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
    <label>Type <strong>{phrase}</strong> to confirm<input autoComplete="off" spellCheck={false} required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
    {error&&<p role="alert" className="feedback bad">{error}</p>}
    <div className="formbuttons"><button type="button" className="btn" onClick={onCancel}>Cancel</button><button className="btn removal-confirm" disabled={busy||confirmation!==phrase||available.length>0&&!successor}>{busy?'Removing…':action}</button></div>
  </fieldset></form>;
}
