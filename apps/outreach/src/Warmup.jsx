import React,{useState,useEffect,useRef} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import Feedback from './Feedback.jsx';
import {queueRequest} from './queue-request.mjs';
import {Check} from './Intelligence.jsx';
import './warmup.css';

const time = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const day = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
const states={sent:'Gmail accepted',sending:'Sending',unknown:'Verify in Gmail',reviewed:'Reserved or held',failed:'Failed'};

export default function Warmup({client}){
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
      <Button variant="outline" disabled={busy} onClick={()=>refresh()}>Refresh</Button>
    </header>
    {error&&<Feedback tone="error">{error}</Feedback>}
    {!data&&busy&&<p role="status">Loading schedule…</p>}
    {data&&<>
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
          <tbody>{rows.map((row,i)=><tr key={row.at+row.recipient+i}>
            <td>{time.format(new Date(row.at))}</td>
            <td>{row.mailbox}<small>{row.subject}</small></td><td>{row.recipient}</td>
            <td>{history?states[row.status]||row.status:'Planned'}{history&&row.hold&&<small>{row.hold}</small>}
            {history&&row.checked&&<small>Checked {time.format(new Date(row.checked))}</small>}</td>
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
