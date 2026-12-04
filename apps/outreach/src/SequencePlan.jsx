import React,{useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import Feedback from './Feedback.jsx';
import {localTime} from '../lib/pipeline.mjs';
import {days,timingIssue} from '../lib/sequences.mjs';
import {queueRequest} from './queue-request.mjs';

function suggestedDate(initial,day){
  const date=new Date(Math.max(Date.now()+300000,Date.parse(initial)+day*86400000+60000));
  if(date.getHours()>=17){date.setDate(date.getDate()+1);date.setHours(10,0);}
  if(date.getHours()<9)date.setHours(10,0);
  while([0,6].includes(date.getDay()))date.setDate(date.getDate()+1);
  return localTime(date);
}

export default function SequencePlan({row,client,settings,refresh}){
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [items,setItems]=useState(()=>days.map(day=>({day,at:suggestedDate(row.first.attempted_at,day),body:''})));
  const issues=items.map(item=>timingIssue(row.first.attempted_at,item.day,item.at));
  const plan=settings.plans.filter(item=>item.original_id===row.first.id);
  if(plan.length)return <div>{plan.sort((a,b)=>a.sequence_day-b.sequence_day).map(item=>{
    const job=item.creative_os_send_queue;
    return <p key={item.sequence_day}>Day {item.sequence_day} · {job?.state} · {job && new Date(job.scheduled_at).toLocaleString()}</p>;
  })}</div>;
  if(row.reason || row.step!==3)return null;
  if(!editing)return <Button variant="outline" onClick={()=>setEditing(true)}>Prepare three follow-ups</Button>;
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  function update(day,patch){
    setItems(old=>old.map(item=>item.day===day?{...item,...patch}:item));
  }
  async function generate(){
    setBusy(true);
    setError('');
    try{
      for(const item of items.filter(i=>!i.body.trim())){
        const result=await queueRequest(client,'draft',{provider:'anthropic',leadId:row.lead.id,step:item.day,plan:true});
        update(item.day,{body:result.draft.body,warnings:result.draft.warnings});
      }
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function schedule(e){
    e.preventDefault();
    setBusy(true);
    setError('');
    try{
      await queueRequest(client,'enrol',{confirmed:true,id:row.first.id,zone,
        items:items.map(({day,at,body})=>({day,body,at:new Date(at).toISOString()}))});
      refresh();
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <form className="pipe-form" onSubmit={schedule}>
    <strong>{row.first.mailbox} → {row.first.recipient}</strong>
    <span>Subject · {row.first.subject}</span>
    <small>Monday to Friday, 09:00–17:00 · {zone}. Suggested weekend dates move to Monday.</small>
    <Button type="button" variant="outline" disabled={busy} onClick={generate}>Draft empty messages with Claude</Button>
    {items.map((item,index)=><fieldset disabled={busy} key={item.day}>
      <legend>Day {item.day}</legend>
      <Input required aria-label={'Day '+item.day+' time'} type="datetime-local" value={item.at} onChange={e=>update(item.day,{at:e.target.value})}/>
      {issues[index] && <Feedback tone="warning">{issues[index]}</Feedback>}
      <Textarea required aria-label={'Day '+item.day+' message'} rows={5} value={item.body} onChange={e=>update(item.day,{body:e.target.value})}/>
      {item.warnings?.map((w,i)=><small key={i}>{w}</small>)}
    </fieldset>)}
    <small>Each email includes Satavue · {settings.footer || 'Postal address required'} · a unique unsubscribe link.</small>
    {!settings.enabled && <Feedback tone="warning">Automatic follow-ups are disabled on the server.</Feedback>}
    {error && <Feedback tone="error">{error}</Feedback>}
    <Button disabled={issues.some(Boolean)||!settings.enabled||busy||!settings.footer}>Approve and schedule all three emails</Button>
    <Button type="button" variant="ghost" disabled={busy} onClick={()=>setEditing(false)}>Close</Button>
  </form>;
}
