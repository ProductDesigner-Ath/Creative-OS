import SequencePlan from './SequencePlan.jsx';
import React,{useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import Feedback from './Feedback.jsx';
import {sequenceRows} from '../lib/sequences.mjs';
import {queueRequest} from './queue-request.mjs';

export default function Sequences({bookings,client,data,commit,open}){
  const [settings,setSettings]=useState(null);
  const [history,setHistory]=useState(null);
  const [replies,setReplies]=useState([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(0);
  const [preview,setPreview]=useState(null);
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!client) return;
    let active=true;
    setHistory(null);
    setError('');
    setPreview(null);
    queueRequest(client,'history').then(result=>{
      if(active){setSettings(result);setHistory(result.history);setReplies(result.replies);}
    }).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[client,revision]);
  async function generate(row){
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const result=await queueRequest(client,'draft',{leadId:row.lead.id,provider:'anthropic',step:row.step});
      setPreview({id:row.lead.id,draft:result.draft});
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  function pause(lead){
    setPreview(null);
    commit({...data,leads:data.leads.map(item=>item.id===lead.id?{...item,sequencePaused:!item.sequencePaused}:item)},
      (lead.sequencePaused?'Resumed':'Paused')+' follow-up review for '+lead.company);
  }
  const booked=new Set(bookings.map(item=>item.email));
  const contacts=data.leads.map(l=>booked.has(l.email?.trim().toLowerCase())?{...l,status:'Call booked'}:replies.includes(l.id)?{...l,status:'Replied'}:l);
  const rows=sequenceRows(contacts,history||[]).filter(({lead})=>
    [lead.company,lead.contact,lead.email].join(' ').toLowerCase().includes(search.toLowerCase()));
  return <Card className="panel">
    <div className="section-head"><h2>Follow-up review</h2>
      {client && <Button variant="outline" disabled={busy} onClick={()=>setRevision(n=>n+1)}>Refresh</Button>}
    </div>
    <div className="pipe-form">
      <p>Day 3 · Gentle reminder &nbsp; / &nbsp; Day 7 · Relevant work &nbsp; / &nbsp; Day 15 · Closing note</p>
      <small>Dates start from the first recorded Gmail send. Each due draft checks Gmail for replies and delivery issues. Claude receives saved research and active knowledge. Review all three messages before enabling automatic delivery.</small>
      {!client && <Feedback tone="information">Sign in to the hosted workspace to load send history and check Gmail.</Feedback>}
      {error && <Feedback tone="error">{error}</Feedback>}
      {history && <Input type="search" aria-label="Search sequences" placeholder="Search company or contact" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>}
    </div>
    {client && !history && !error && <p className="pipe-empty">Loading send history…</p>}
    {history && !rows.length && <p className="pipe-empty">No matching sent emails.</p>}
    {rows.slice(page*10,page*10+10).map(row=><div className="pipe-form" key={row.lead.id}>
      <div className="section-head"><h3>{row.lead.contact || row.lead.email} · {row.lead.company}</h3><strong>{row.state}</strong></div>
      <p>{row.reason || (row.step?'Day '+row.step+' · '+new Date(row.due).toLocaleString():'All three follow-ups recorded')}</p>
      <div className="tag-wrap">
        <Button variant="outline" onClick={()=>open(data.leads.find(l=>l.id===row.lead.id))}>View contact</Button>
        {row.state!=='Complete' && (!row.reason || row.lead.sequencePaused) && <Button variant="outline" disabled={busy} onClick={()=>pause(row.lead)}>{row.lead.sequencePaused?'Resume review':'Pause review'}</Button>}
        {row.state==='Due' && <Button disabled={busy} onClick={()=>generate(row)}>Check Gmail and draft with Claude</Button>}
      </div>
      <SequencePlan row={row} client={client} settings={settings} refresh={()=>setRevision(n=>n+1)}/>
      {row.state==='Due' && preview?.id===row.lead.id && <>
        <strong>{row.first.subject}</strong>
        <p style={{whiteSpace:'pre-wrap'}}>{preview.draft.body}</p>
        {preview.draft.warnings.map((warning,i)=><small key={i}>{warning}</small>)}
        <Button variant="outline" onClick={async()=>{
          try {await navigator.clipboard.writeText(preview.draft.body);setError('');}
          catch {setError('Select and copy the draft text manually.');}
        }}>Copy message</Button>
      </>}
    </div>)}
    {rows.length>10 && <div className="pipe-controls">
      <Button disabled={!page} onClick={()=>setPage(page-1)}>Previous</Button>
      <span>Page {page+1} of {Math.ceil(rows.length/10)}</span>
      <Button disabled={(page+1)*10>=rows.length} onClick={()=>setPage(page+1)}>Next</Button>
    </div>}
  </Card>;
}
