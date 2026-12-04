import Research from './Research.jsx';
import React,{useState} from 'react';
import {ChevronRight,CalendarDays,Plus} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Textarea} from '@/components/ui/textarea';
import {Card} from '@/components/ui/card';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {attentionReason,companies,upcoming} from '../lib/pipeline.mjs';
import './pipeline.css';

const time = lead => new Date(lead.meetingAt).toLocaleString(undefined,{
  month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'
});

function Pages({items,render,empty}){
  const [page,setPage]=useState(0);
  const [size,setSize]=useState(10);
  const current=Math.min(page,Math.max(0,Math.ceil(items.length/size)-1));
  const start=current*size;
  if(!items.length) return <p className="pipe-empty">{empty}</p>;
  return <>
    {items.slice(start,start+size).map(render)}
    {items.length>10 && <div className="pipe-controls">
      <span>{start+1}–{Math.min(start+size,items.length)} of {items.length}</span>
      <NativeSelect aria-label="Rows per page" value={size} onChange={e=>{setPage(0);setSize(Number(e.target.value));}}>
        {[10,25,50].map(n=><NativeSelectOption key={n} value={n}>{n}</NativeSelectOption>)}
      </NativeSelect>
      <Button variant="outline" disabled={!current} onClick={()=>setPage(current-1)}>Previous</Button>
      <Button variant="outline" disabled={start+size>=items.length} onClick={()=>setPage(current+1)}>Next</Button>
    </div>}
  </>;
}

function Contact({lead,open,detail}){
  return <button className="pipe-row" onClick={()=>open(lead)}>
    <span><strong>{lead.contact || lead.email || lead.company}</strong>
      <small>{[lead.company,lead.role,lead.authority].filter(Boolean).join(' · ')}</small></span>
    <span>{detail}</span><ChevronRight size={16}/>
  </button>;
}

export function Attention({leads,show}){
  const counts=new Map();
  for(const lead of leads){
    const reason=attentionReason(lead);
    if(reason) counts.set(reason,(counts.get(reason)||0)+1);
  }
  return <Card className="panel">
    <div className="section-head"><h2>Needs attention</h2><Button variant="ghost" onClick={()=>show('')}>View all</Button></div>
    {[...counts].slice(0,5).map(([reason,count])=><button key={reason} className="pipe-row" onClick={()=>show(reason)}>
      <span>{reason}</span><strong>{count}</strong><ChevronRight size={16}/>
    </button>)}
    {!counts.size && <p className="pipe-empty">All caught up.</p>}
  </Card>;
}

export function Pipeline({client,data,commit,view,leads,open,add,filter,go}){
  const [search,setSearch]=useState('');
  const [reason,setReason]=useState(filter);
  const matches=l=>[l.company,l.contact,l.email,l.role,l.location,l.industry,l.market,l.department,l.authority,l.country,l.city]
    .some(value=>value?.toLowerCase().includes(search.trim().toLowerCase()));
  if(view==='today'){
    const meetings=upcoming(leads);
    if(!meetings.length) return null;
    return <Card className="panel">
      <div className="section-head"><h2>Upcoming meetings · {meetings.length}</h2><Button variant="ghost" onClick={()=>go('meetings')}>View all</Button></div>
      {meetings.slice(0,3).map(l=><Contact key={l.id} lead={l} open={open} detail={time(l)}/>)}
    </Card>;
  }
  const groups=companies(leads).filter(group=>group.some(matches));
  const reasons=[...new Set(leads.map(attentionReason).filter(Boolean))];
  const meetings=view==='meetings';
  const rows=meetings?upcoming(leads).filter(matches):leads.filter(l=>matches(l) && attentionReason(l) && (!reason || attentionReason(l)===reason));
  return <Card className="panel">
    <div className="pipe-controls">
      <Input type="search" aria-label="Search records" placeholder="Search company, person, role or location" value={search} onChange={e=>setSearch(e.target.value)}/>
      {view==='attention' && <NativeSelect aria-label="Action" value={reason} onChange={e=>setReason(e.target.value)}>
        <NativeSelectOption value="">All actions</NativeSelectOption>
        {[...new Set([...reasons,reason])].filter(Boolean).map(r=><NativeSelectOption key={r}>{r}</NativeSelectOption>)}
      </NativeSelect>}
      {meetings && <Button variant="outline" onClick={()=>go('leads')}><CalendarDays size={16}/>Choose lead to book</Button>}
    </div>
    {view==='companies'?<Pages key={search} items={groups} empty="No matching companies." render={group=>{
      const first=group[0];
      return <details key={first.id} open={search.trim()?true:undefined}>
        <summary>{first.company} · {group.length} {group.length===1?'record':'records'}</summary>
        <Research lead={group.find(l=>l.website)||first} client={client} data={data} commit={commit}/>
        {group.map(l=><Contact key={l.id} lead={l} open={open} detail={l.status}/>)}
        <Button variant="ghost" onClick={()=>add(first)}><Plus size={15}/>Add contact at {first.company}</Button>
      </details>;
    }}/>:<Pages key={search+reason} items={rows} empty={meetings?'No upcoming meetings. Set a meeting time in a lead record.':'No matching actions.'}
      render={l=><div key={l.id}><Contact lead={l} open={open} detail={meetings?time(l):attentionReason(l)}/>{meetings && <Research lead={l} client={client} data={data} commit={commit} meeting/>}</div>}/>}
  </Card>;
}

export function Knowledge({data,commit}){
  const notes=data.knowledge || [];
  const [busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault();
    const form=e.currentTarget;
    const values=Object.fromEntries(new FormData(form));
    if(!values.text.trim()) return;
    const entry={...values,id:crypto.randomUUID(),at:new Date().toISOString(),active:true};
    setBusy(true);
    if(await commit({...data,knowledge:[entry,...notes]},'Saved knowledge entry')) form.reset();
    setBusy(false);
  }
  const edits=data.writingEdits || [];
  return <>
    <Card className="panel"><form className="pipe-form" onSubmit={e=>{
      e.preventDefault();
      const outreachLinks=Object.fromEntries(new FormData(e.currentTarget));
      commit({...data,outreachLinks},'Saved outreach links');
    }}>
      <h2>Outreach links</h2>
      <label>Website or portfolio URL<Input name="portfolio" type="url" pattern="https://.+" placeholder="https://" defaultValue={data.outreachLinks?.portfolio??'https://satavue.com/'}/></label>
      <label>Meeting booking URL<Input name="booking" type="url" pattern="https://.+" placeholder="https://cal.com/…" defaultValue={data.outreachLinks?.booking??'https://cal.com/sataview/15min'}/></label>
      <Button>Save links</Button>
    </form></Card>
    {edits.length>0 && <Card className="panel">
      <div className="section-head"><h2>Review writing edits · {edits.length}</h2></div>
      {edits.map(edit=><details key={edit.id}>
        <summary>{data.leads.find(l=>l.id===edit.leadId)?.company || 'Lead'} · {new Date(edit.at).toLocaleDateString()}</summary>
        <form className="pipe-form" onSubmit={async e=>{
          e.preventDefault();
          const text=new FormData(e.currentTarget).get('preference').trim();
          if(!text) return;
          const entry={id:crypto.randomUUID(),at:new Date().toISOString(),active:true,kind:'Writing style',text,why:'Approved from a draft comparison on '+edit.at.slice(0,10)};
          await commit({...data,knowledge:[entry,...notes],writingEdits:edits.filter(item=>item.id!==edit.id)},'Saved writing preference');
        }}>
          <strong>Original draft</strong><p>{edit.before}</p>
          <strong>Your edit</strong><p>{edit.after}</p>
          <label>What should future drafts do differently?<Textarea name="preference" required maxLength={600}/></label>
          <Button>Save writing preference</Button>
          <Button variant="ghost" type="button" onClick={()=>commit({...data,writingEdits:edits.filter(item=>item.id!==edit.id)},'Dismissed comparison')}>Dismiss</Button>
        </form>
      </details>)}
    </Card>}
    <div className="two-col">
    <Card className="panel"><form className="pipe-form" onSubmit={submit}>
      <h2>Record a decision or preference</h2>
      <NativeSelect name="kind" aria-label="Knowledge type">
        {['Writing style','Service','Portfolio','Decision'].map(k=><NativeSelectOption key={k}>{k}</NativeSelectOption>)}
      </NativeSelect>
      <label>What should we remember?<Textarea name="text" required maxLength={600} rows={4}/></label>
      <label>Why? Include evidence or a source.<Textarea name="why" rows={3} maxLength={400}/></label>
      <small>The latest 15 active entries are shared with your selected AI provider in lead chats.</small>
      <Button disabled={busy}>Save entry</Button>
    </form></Card>
    <Card className="panel"><Pages items={notes} empty="Saved decisions and preferences will appear here." render={entry=>
      <div className="pipe-form" key={entry.id}>
        <small>{entry.kind} · {new Date(entry.at).toLocaleDateString()} · {entry.active?'Active':'Archived'}</small>
        <strong>{entry.text}</strong>{entry.why && <p>{entry.why}</p>}
        <Button variant="outline" onClick={()=>commit({...data,knowledge:notes.map(n=>n.id===entry.id?{...n,active:!n.active}:n)},'Updated knowledge')}>{entry.active?'Archive':'Reactivate'}</Button>
      </div>}/></Card>
  </div></>;
}
