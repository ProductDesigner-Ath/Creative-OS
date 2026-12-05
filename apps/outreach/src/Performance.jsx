import {Check,Forecast} from './Intelligence.jsx';
import React,{useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {queueRequest} from './queue-request.mjs';

export default function Performance({client,leads,bookings,open}){
  const [source,setSource]=useState(null);
  const [group,setGroup]=useState('industry');
  const [replyLimit,setReplyLimit]=useState(5);
  const [page,setPage]=useState(0);
  useEffect(()=>{
    if(!client)return;
    let active=true,timer;
    async function load(){
      try{
        const result=await queueRequest(client,'history');
        if(active)setSource(result);
      }catch {if(active)setSource(null);}
      finally{if(active)timer=setTimeout(load,60000);}
    }
    load();
    return ()=>{active=false;clearTimeout(timer);};
  },[client]);
  const sent=new Set(source?.history.filter(item=>item.status==='sent').map(item=>item.lead_id));
  const replied=new Set(source?.replies);
  const booked=new Set(bookings.map(item=>item.email));
  const totals=new Map();
  const recent=[];
  for(const lead of leads){
    const key=lead[group]?.trim()||'Unspecified';
    const row=totals.get(key)||{contacts:0,replies:0,meetings:0};
    const response=replied.has(lead.id)||lead.status==='Replied'||lead.emailStage==='Replied';
    const meeting=lead.status==='Call booked'||booked.has(lead.email?.toLowerCase());
    if(replied.has(lead.id) && !meeting && !['Won','Lost','Skipped','Proposal','Replied'].includes(lead.status))recent.push(lead);
    if(!sent.has(lead.id) && !['Sent','Follow-up due','Replied'].includes(lead.emailStage))continue;
    row.contacts++;
    if(response)row.replies++;
    if(meeting)row.meetings++;
    totals.set(key,row);
  }
  const records=[...totals].sort((a,b)=>b[1].contacts-a[1].contacts);
  const current=Math.min(page,Math.max(0,Math.ceil(records.length/10)-1));
  const best=records.filter(([,r])=>r.contacts>=10&&r.meetings).sort(([,a],[,b])=>b.meetings/b.contacts-a.meetings/a.contacts)[0];
  return <>
    <Forecast leads={leads}/>
    {recent.length>0 && <Card className="panel">
      <div className="section-head"><h2>Gmail replies · {recent.length}</h2></div>
      <small>Suggestions use the latest matching Gmail snippet. Review the thread before acting. Reply holds remain in place.</small>
      {recent.slice(0,replyLimit).map(l=>{
        const original=source.history.filter(h=>h.lead_id===l.id&&h.status==='sent').at(-1);
        return <div className="pipe-row" key={l.id}><Button variant="ghost" onClick={()=>open(l)}>{l.contact} · {l.company}</Button>
          {original&&<Check client={client} action="reply-review" id={original.id}/>}</div>;
      })}
      {recent.length>replyLimit&&<Button variant="ghost" onClick={()=>setReplyLimit(replyLimit+5)}>Show more</Button>}
    </Card>}
    <Card className="panel">
      <div className="section-head"><h2>Outreach results</h2>
        <NativeSelect aria-label="Group results by" value={group} onChange={e=>{setGroup(e.target.value);setPage(0);}}>
          {Object.entries({source:'Source',industry:'Industry',country:'Country',role:'Role',whatWeOffer:'Service',market:'Market'}).map(([id,label])=><NativeSelectOption key={id} value={id}>{label}</NativeSelectOption>)}
        </NativeSelect>
      </div>
      <p className="pipe-empty">{source?'Recorded sends and lead stages':'Saved lead stages only'} · Meeting rate counts contacted leads with a booked stage or upcoming meeting.</p>
      {best&&<p className="pipe-empty">Highest observed booking rate among groups with at least 10 contacts · {best[0]} ({best[1].meetings} of {best[1].contacts}). Review before changing targeting.</p>}
      {!records.length && <p className="pipe-empty">Results appear after your first recorded send.</p>}
      {records.slice(current*10,current*10+10).map(([name,row])=><div key={name} className="pipe-row">
        <span>{name}<small>{row.contacts} contacted · {row.replies} replied · {row.meetings} booked</small></span>
        <strong>{Math.round(100*row.meetings/row.contacts)}% booked</strong>
      </div>)}
      {records.length>10 && <div className="pipe-controls">
        <Button disabled={!current} onClick={()=>setPage(current-1)}>Previous</Button>
        <Button disabled={(current+1)*10>=records.length} onClick={()=>setPage(current+1)}>Next</Button>
      </div>}
    </Card>
  </>;
}
