import React,{useState,useEffect,useRef} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import Feedback from './Feedback.jsx';
import {queueRequest} from './queue-request.mjs';
import {Check} from './Intelligence.jsx';
import {Sheet,SheetContent,SheetHeader,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {ChevronRight,Plus,MessageSquare} from 'lucide-react';
import './warmup.css';

const time = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const day = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
const states={sent:'Gmail accepted',sending:'Sending',unknown:'Verify in Gmail',reviewed:'Reserved or held',failed:'Failed'};

export default function Warmup({client,comments,onSave}){
  const [selection,select]=useState(null);
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [history,setHistory]=useState(false);
  const [sender,setSender]=useState('');
  const lock=useRef(false);

  async function refresh(change){
    if(!client || lock.current)return;
    lock.current=true;
    setBusy(true);
    setError('');
    try{
      if(change)await queueRequest(client,'settings',change);
      setData(await queueRequest(client,'warmup',{}));
    }catch(e){setError(e.message);}
    finally{lock.current=false;setBusy(false);}
  }
  useEffect(()=>{
    refresh();
    const timer=setInterval(()=>{if(!document.hidden)refresh();},60000);
    return ()=>clearInterval(timer);
  },[client]);

  if(!client)return <Feedback tone="info">Sign in to see internal checks.</Feedback>;
  const rows=(history?data?.history:data?.upcoming)?.filter(r=>!sender||sender===r.mailbox)||[];
  return <section className="warmup">
    <header><div><h2>Mailbox warm-up</h2>
      <p>9 am – 5 pm IST · Daily through 28 December 2026</p></div>
      <div className="warm-actions"><Button variant="outline" disabled={busy} onClick={()=>refresh()}>Refresh</Button>
      <Button disabled={!data} onClick={()=>select({mode:'add'})}><Plus/>Add recipient</Button></div>
    </header>
    {error&&<Feedback tone="error">{error}</Feedback>}
    {!data&&busy&&<p role="status">Loading schedule…</p>}
    {data&&<>
      {selection&&<Review {...selection} data={data} client={client} comments={comments} onSave={onSave} close={()=>select(null)} refresh={refresh}/>}
      <div className="warmup-senders">
        {data.mailboxes.map(({mailbox,enabled,daily_limit,last_error})=>{
          const today=data.history.filter(r=>r.mailbox===mailbox&&r.status==='sent'&&day.format(new Date(r.at))===day.format(new Date(data.today+'T12:00:00+05:30')));
          const next=data.upcoming.find(r=>r.mailbox===mailbox);
          return <Card key={mailbox} className="panel">
            <header><h3>{mailbox}</h3>
              <Button variant="outline" disabled={busy} onClick={()=>refresh({mailbox,enabled:!enabled,dailyLimit:daily_limit})}>{enabled?'Pause':'Resume'}</Button>
            </header>
            <p><strong>{today.length}</strong> accepted today · Limit {daily_limit} per 24 hours</p>
            <p>{!enabled?'Paused':next?'Next · '+time.format(new Date(next.at))+' → '+next.recipient:'No eligible checks in the next four days'}</p>
            {last_error&&<Feedback tone="warning">{last_error}</Feedback>}
          </Card>;
        })}
      </div>
      <Card className="panel">
        <header><div className="warmup-switch">{['Upcoming','History'].map((label,i)=>
          <Button key={label} variant={history===!!i?'secondary':'ghost'} aria-pressed={history===!!i} onClick={()=>setHistory(!!i)}>{label}</Button>)}</div>
          <select aria-label="Filter sender" value={sender} onChange={e=>setSender(e.target.value)}>
            <option value="">Both senders</option>{data.mailboxes.map(m=><option key={m.mailbox}>{m.mailbox}</option>)}
          </select>
        </header>
        <p>{history?'Gmail acceptance and latest contact status':'Today and the next three days · Planned slots depend on mailbox limits and reply checks.'}</p>
        <div className="warmup-scroll"><table>
          <thead><tr>{['Time (IST)','From','To','Status'].map(title=><th key={title}>{title}</th>)}</tr></thead>
          <tbody>{rows.map((row,i)=><tr key={row.key||i} onClick={()=>select({row,mode:history?'history':'edit'})}>
            <td><button type="button" aria-label={'Review email to '+row.recipient+' at '+time.format(new Date(row.at))}>{time.format(new Date(row.at))}</button></td>
            <td>{row.mailbox}<small>{row.subject}</small></td><td>{row.recipient}</td>
            <td>{history?states[row.status]||row.status:row.edited?'Edited':'Planned'}{history&&row.hold&&<small>{row.hold}</small>}
            {history&&row.checked&&<small>Checked {time.format(new Date(row.checked))}</small>}
            <span className="warm-icons">{comments[row.key]?.length>0&&<MessageSquare size={15}/>}<ChevronRight size={16}/></span></td>
          </tr>)}</tbody>
        </table></div>
        {!rows.length&&<p>{history?'No recorded checks for this selection.':'No upcoming checks for this selection.'}</p>}
      </Card>
      <Card className="panel"><h3>Test recipients</h3>
        <p>One check per recipient each day. The target rises by one per mailbox daily up to 15, subject to eligible contacts.</p>
        {data.contacts.map(c=><div className="warmup-person" key={c.email}><span>{c.email}</span><span>{c.reason||'Eligible'}</span></div>)}
        <p>{data.followups?'Reviewed internal follow-ups available on days 3, 7 and 15.':'Follow-ups paused.'}</p>
        <Check client={client} action="domain-health"/>
      </Card>
    </>}
  </section>;
}

function Review({mode,row,data,client,comments,onSave,close,refresh}){
  const add=mode==='add', past=mode==='history';
  const initial=row||data.preview;
  const [subject,setSubject]=useState(initial?.subject||'');
  const [body,setBody]=useState(initial?.body||'');
  const [email,setEmail]=useState('');
  const [confirmed,confirm]=useState(false);
  const [note,setNote]=useState('');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const changed=add||(!past&&(subject!==row.subject||body!==row.body));
  async function save(e){
    e.preventDefault();
    if(saving)return;
    setSaving(true);
    try{
      const result=changed?await queueRequest(client,'warmup-review',{
        mode,email,confirmed:add?confirmed:true,subject,body,key:row?.key,
        mailbox:row?.mailbox,at:row?.at,beforeSubject:row?.subject,beforeBody:row?.body
      }):{};
      await onSave({lead:result.lead,comment:note.trim(),key:row?.key});
      close();
      await refresh();
    }catch(err){setError(err.message);setSaving(false);}
  }
  return <Sheet open onOpenChange={open=>{if(!open&&!saving)close();}}>
    <SheetContent className="warm-review" onInteractOutside={e=>e.preventDefault()}>
      <SheetHeader>
        <SheetTitle>{add?'Add test recipient':past?'Email history':'Review upcoming email'}</SheetTitle>
        <SheetDescription>{add?'This address joins the daily rotation. Saving won’t send immediately.':past?'Recorded messages are read-only.':'Changes apply only to this check. Save at least two minutes before sending.'}</SheetDescription>
      </SheetHeader>
      <form onSubmit={save}>
        <div className="warm-fields">
          {add?<><label>Recipient email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label className="warm-confirm"><input type="checkbox" required checked={confirmed} onChange={e=>confirm(e.target.checked)}/>This internal recipient agreed to receive daily delivery checks.</label></>:
          <dl>{[['From',row.mailbox],['To',row.recipient],['Time',time.format(new Date(row.at))+' IST'],['Status',past?states[row.status]||row.status:row.edited?'Edited':'Planned'],['Hold',row.hold]].map(([k,v])=>v?<React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>:null)}</dl>}
          {!past&&data.preview&&<details open={add}><summary>Claude draft</summary>
            <strong>{data.preview.subject}</strong><p>{data.preview.body}</p>
            <Button type="button" variant="outline" onClick={()=>{setSubject(data.preview.subject);setBody(data.preview.body);}}>Use this draft</Button>
          </details>}
          {past?<article><strong>{subject}</strong><p>{body||'No message copy recorded.'}</p></article>:<>
            <label>Subject<input required maxLength={180} value={subject} onChange={e=>setSubject(e.target.value)}/></label>
            <label>Message<textarea required rows={8} maxLength={4000} value={body} onChange={e=>setBody(e.target.value)}/></label>
            <details><summary>Automatic footer</summary><p>{['Internal delivery check · '+(add?'[send date]':day.format(new Date(row.at))),'—','Satavue',data.address,'Stop outreach emails: [private link]'].join('\n')}</p></details>
          </>}
          {!add&&<section><strong>Private comments</strong><small>Visible in this workspace only. Never included in email.</small>
            {(comments[row.key]||[]).map(c=><article key={c.at}><small>{time.format(new Date(c.at))} IST</small><p>{c.text}</p></article>)}
            <textarea rows={3} aria-label="Private comment" placeholder="Add a comment…" maxLength={2000} value={note} onChange={e=>setNote(e.target.value)}/>
          </section>}
          {error&&<Feedback tone="error">{error}</Feedback>}
        </div>
        <div className="warm-actions"><Button type="button" variant="outline" disabled={saving} onClick={close}>Cancel</Button>
        <Button type="submit" disabled={saving||(!changed&&!note.trim())}>{saving?'Saving…':add?'Add recipient':changed?'Save changes':'Save comment'}</Button></div>
      </form>
    </SheetContent>
  </Sheet>;
}
