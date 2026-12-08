import Feedback from './Feedback.jsx';
import React,{useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {Label} from '@/components/ui/label';
import {Input} from '@/components/ui/input';
import {Checkbox} from '@/components/ui/checkbox';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Table,TableHeader,TableBody,TableRow,TableHead,TableCell} from '@/components/ui/table';
import {MAILBOXES} from '../model.mjs';
import './sending.css';
export default function SendDesk({client,leads,onEdit}){
 const [state,setState]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[leadId,setLeadId]=useState(''),[mailbox,setMailbox]=useState(MAILBOXES[0]),[review,setReview]=useState(null),[confirmed,setConfirmed]=useState(false),[message,setMessage]=useState(''),[messageTone,setMessageTone]=useState('success'),[suppress,setSuppress]=useState(null);
 const drafts=leads.filter(l=>l.subject||l.body),selected=drafts.find(l=>l.id===leadId);
 async function request(action,body){
  const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error('Sign in again.');
  const r=await fetch('/api/outreach/'+action,{method:action==='status'?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(action==='status'?{}:{'Content-Type':'application/json'})},...(action==='status'?{}:{body:JSON.stringify(body)})});
  let result;try{result=await r.json();}catch{throw Error('The sending service is unavailable. Check deployment setup.');}
  if(!r.ok)throw Error(result.error||'The action failed.');return result;
 }
 async function refresh(){setBusy(true);setError('');try{setState(await request('status'));}catch(e){setError(e.message);}finally{setBusy(false);}}
 useEffect(()=>{if(client)refresh();},[client]);
 async function prepare(){setBusy(true);setError('');setMessage('');try{setReview((await request('review',{leadId,mailbox})).review);setConfirmed(false);}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function saveCopy(){
  setBusy(true);setError('');setMessage('');
  try{const result=await request('draft',{id:review.id});setMessageTone('success');setMessage(result.message);}
  catch(e){setError(e.message+' Check Gmail Drafts before trying again.');}
  finally{setBusy(false);setReview(null);setConfirmed(false);}
 }
 async function send(){setBusy(true);setError('');try{const r=await request('send',{id:review.id});setMessage(r.message);setMessageTone(r.status==='sent'?'success':'warning');setReview(null);setConfirmed(false);setState(await request('status'));}catch(e){setError(e.message+' If the connection was interrupted, check history and Gmail Sent before trying again.');setReview(null);setConfirmed(false);}finally{setBusy(false);}}
 async function addSuppression(){setBusy(true);setError('');try{await request('suppress',suppress);setSuppress(null);setState(await request('status'));setMessage('Address added to do-not-contact.');setMessageTone('success');}catch(e){setError(e.message);}finally{setBusy(false);}}
 if(!client)return <Card className="panel settings-panel"><h2>Reviewed sending</h2><p>Sign in to the hosted workspace to review and send saved drafts. Local preview never sends mail.</p></Card>;
 return <div className="send-desk">
  {error&&<Feedback tone="error" action={<Button variant="outline" disabled={busy} onClick={refresh}>Refresh status</Button>}>{error}</Feedback>}
  {message&&<Feedback tone={messageTone}>{message}</Feedback>}
  <Card className="panel settings-panel"><h2>Review a saved draft</h2><p>Choose a draft, then review its exact recipient, sender and message. Each send is manual. No campaign or follow-up runs automatically.</p>
   {state&&!state.enabled&&<Feedback tone="warning">Sending is disabled. The owner must enable REVIEWED_SENDING_ENABLED in Production after completing setup.</Feedback>}
   {state&&!state.addressConfigured&&<Feedback tone="warning">Add the real sender postal address as OUTREACH_POSTAL_ADDRESS in Production. It appears in the message footer.</Feedback>}
   <div className="send-fields"><div><Label htmlFor="send-lead">Saved draft</Label><NativeSelect id="send-lead" value={leadId} disabled={busy} onChange={e=>{setLeadId(e.target.value);setReview(null);}}><NativeSelectOption value="">Choose a lead</NativeSelectOption>{drafts.map(l=><NativeSelectOption value={l.id} key={l.id}>{l.company} · {l.emailStage}</NativeSelectOption>)}</NativeSelect></div><div><Label htmlFor="send-mailbox">Send from</Label><NativeSelect id="send-mailbox" value={mailbox} disabled={busy} onChange={e=>{setMailbox(e.target.value);setReview(null);}}>{MAILBOXES.map(m=><NativeSelectOption value={m} key={m}>{m}</NativeSelectOption>)}</NativeSelect></div></div>
   {selected&&<p>{selected.email||'No recipient'} · {selected.subject||'No subject'}</p>}
   {!drafts.length&&<p>No saved drafts. Open a lead to write and save a subject and message.</p>}
   <div className="actions">{selected&&<Button variant="outline" disabled={busy} onClick={()=>onEdit(selected)}>Edit lead and draft</Button>}<Button disabled={busy||!selected||!state?.enabled||!state?.addressConfigured} onClick={prepare}>{busy?'Working…':'Review saved draft'}</Button></div>
   <p className="hint">The saved email stage must be Approved to send or Follow-up due. Manual baseline: up to 20 attempts per mailbox in 24 hours, at least 60 seconds apart. A lower allowance in Drafts & schedule also applies. These app limits do not guarantee inbox placement.</p>
  </Card>
  <Card className="panel"><div className="panel-head"><h2>Send history</h2><Button variant="outline" disabled={busy} onClick={refresh}>Refresh</Button></div><div className="send-table"><Table><TableHeader><TableRow><TableHead>Recipient / subject</TableHead><TableHead>Mailbox</TableHead><TableHead>Result</TableHead><TableHead>Attempted</TableHead></TableRow></TableHeader><TableBody>{state?.history?.map(r=><TableRow key={r.id}><TableCell>{r.recipient}<small className="send-meta">{r.subject}</small></TableCell><TableCell>{r.mailbox}</TableCell><TableCell><span className={'send-result send-result-'+(r.status==='sent'?'success':['sending','unknown'].includes(r.status)?'warning':r.status==='reviewed'?'info':'error')}>{r.status==='sent'?'Accepted by Gmail':r.status==='sending'?'In progress / check Gmail if interrupted':r.status==='unknown'?'Uncertain — check Gmail Sent':r.status==='reviewed'?'Reviewed, not sent':'Failed'}</span>{r.provider_id&&<small className="send-meta">Gmail ID: {r.provider_id}</small>}</TableCell><TableCell>{r.attempted_at?new Date(r.attempted_at).toLocaleString():'Not sent'}</TableCell></TableRow>)}</TableBody></Table></div>{!state?.history?.length&&<p className="group-description">No sends or reviews yet.</p>}<p className="group-description">Latest 100 records. Accepted by Gmail does not confirm delivery. Uncertain or interrupted attempts are never automatically retried. Check Gmail Sent manually before any further contact.</p></Card>
  <Card className="panel settings-panel"><h2>Do not contact</h2><p>Suppress unsubscribed, bounced or excluded recipients across both outreach mailboxes. Imports, tags and lead-stage edits cannot remove these restrictions. Check Gmail for reply opt-outs and bounces; inbox reading is not connected.</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setSuppress({email:String(f.get('email')).trim(),reason:String(f.get('reason'))});}}><div className="send-fields"><div><Label htmlFor="suppress-email">Email address</Label><Input id="suppress-email" type="email" name="email" required/></div><div><Label htmlFor="suppress-reason">Reason</Label><NativeSelect id="suppress-reason" name="reason">{['Unsubscribed','Bounced','Do not contact'].map(r=><NativeSelectOption key={r} value={r}>{r}</NativeSelectOption>)}</NativeSelect></div></div><Button variant="outline" disabled={busy} type="submit">Add to do-not-contact</Button></form><div>{state?.suppressions?.map(s=><p key={s.email}>{s.email} · {s.reason}</p>)}</div><p className="hint">Showing the latest 100 restrictions. All saved restrictions are enforced.</p></Card>
  <Dialog open={!!review} onOpenChange={open=>{if(!open&&!busy)setReview(null);}}><DialogContent className="workspace-modal send-review"><DialogHeader><DialogTitle>Review one email</DialogTitle><DialogDescription>Save an independent copy in Gmail Drafts or send the reviewed email. Sending here will not remove a saved copy. Review expires in ten minutes.</DialogDescription></DialogHeader>{review&&<><dl><dt>From</dt><dd>{review.mailbox}</dd><dt>To</dt><dd>{review.recipient}</dd><dt>Subject</dt><dd>{review.subject}</dd></dl><pre className="send-message">{review.body}</pre><label className="check-label"><Checkbox checked={confirmed} disabled={busy} onCheckedChange={v=>setConfirmed(v===true)}/>I reviewed the recipient, sender and message, including the opt-out footer.</label><div className="actions"><Button variant="outline" disabled={busy} onClick={()=>setReview(null)}>Back</Button><Button variant="outline" disabled={busy||!confirmed} onClick={saveCopy}>Save Gmail draft</Button><Button disabled={busy||!confirmed} onClick={send}>{busy?'Submitting…':'Send 1 email'}</Button></div></>}</DialogContent></Dialog>
  <Dialog open={!!suppress} onOpenChange={open=>{if(!open&&!busy)setSuppress(null);}}><DialogContent><DialogHeader><DialogTitle>Add to do-not-contact?</DialogTitle><DialogDescription>{suppress?.email} will be blocked across both outreach mailboxes in this workspace. This restriction has no removal control. A send already in progress may still finish.</DialogDescription></DialogHeader><div className="actions"><Button variant="outline" disabled={busy} onClick={()=>setSuppress(null)}>Cancel</Button><Button disabled={busy} onClick={addSuppression}>Confirm suppression</Button></div></DialogContent></Dialog>
 </div>;
}
