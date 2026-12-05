import {rankedNotes} from '../lib/signals.mjs';
import React,{useState} from 'react';
import {Button} from '@/components/ui/button';
import Feedback from './Feedback.jsx';
import {queueRequest} from './queue-request.mjs';
import {normalizeLead,mergeLeads} from '../model.mjs';

export default function Research({lead,client,data,commit,meeting=false}){
  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function run(action,mode){
    setBusy(true);
    setResult(null);
    setError('');
    try {setResult(await queueRequest(client,action,{leadId:lead.id,meeting,mode}));}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function add(person){
    const {company,website,industry,city,country,market}=lead;
    const contact=normalizeLead({company,website,industry,city,country,market,...person,nextAction:'Verify role, source and work email'},crypto.randomUUID());
    const merged=mergeLeads(data.leads,[contact]);
    if(!merged.added){setError('This contact already exists.');return;}
    setBusy(true);
    await commit({...data,leads:merged.leads},'Added '+person.contact+' for review');
    setBusy(false);
  }
  return <div className="pipe-form">
    <div className="tag-wrap">
      <Button disabled={!client||busy} variant="outline" onClick={()=>run('brief')}>{meeting?'Prepare meeting brief':'Analyse saved research'} · Claude</Button>
      <Button disabled={!client||busy} variant="outline" onClick={()=>run('brief','audit')}>Creative audit · Claude</Button>
      <Button disabled={!client||busy} variant="outline" onClick={()=>run('brief','proposal')}>Draft proposal · Claude</Button>
      {!meeting && <Button disabled={!client||busy} variant="outline" onClick={()=>run('enrich')}>Find marketing leads · Hunter</Button>}
    </div>
    <small>{!client?'Sign in to the hosted workspace. ':''}Claude uses saved company research and knowledge. {!meeting && 'Hunter uses the website domain and may consume credits.'}</small>
    {rankedNotes(data.knowledge,lead).filter(n=>n.kind==='Portfolio'&&n.match).slice(0,2).map(n=><small key={n.id}>Portfolio match · {n.text.slice(0,200)}</small>)}
    {busy && <small role="status">Working…</small>}
    {error && <Feedback tone="error">{error}</Feedback>}
    {result?.brief && <p style={{whiteSpace:'pre-wrap'}}>{result.brief}</p>}
    {result?.people?.length===0 && <p>No matching marketing decision makers found.</p>}
    {result?.people?.map(person=><div key={person.email}>
      <strong>{person.contact} · {person.role}</strong>
      <p>{[person.email,person.phone,person.linkedin].filter(Boolean).join(' · ')}</p>
      <small>{person.verification} · {person.authority} · {person.source} {person.listing}</small>
      <Button disabled={busy || data.leads.some(l=>l.email?.toLowerCase()===person.email.toLowerCase())} variant="outline" onClick={()=>add(person)}>Add for review</Button>
    </div>)}
  </div>;
}
