import React,{useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {queueRequest} from './queue-request.mjs';
import {forecast} from '../lib/signals.mjs';
import Feedback from './Feedback.jsx';

export function Check({client,action,id}){
 const [value,setValue]=useState(null),[busy,setBusy]=useState(false);
 async function run(){
  setBusy(true);
  try{setValue(await queueRequest(client,action,{id}));}
  catch(e){setValue({error:e.message});}finally{setBusy(false);}
 }
 return <div className="pipe-form">
  <Button disabled={!client||busy} variant="outline" onClick={run}>{busy?'Checking…':id?'Classify latest reply':'Check sender DNS'}</Button>
  {value?.error&&<Feedback tone="error">{value.error}</Feedback>}
  {value?.domains?.map(d=><small key={d.domain}>{d.domain} · SPF {d.spf} · Google DKIM {d.dkim} · DMARC {d.dmarc}</small>)}
  {value?.category&&<small>{value.category} · <a target="_blank" rel="noreferrer" href={'https://mail.google.com/mail/?authuser='+encodeURIComponent(value.mailbox)+'#all/'+encodeURIComponent(value.thread)}>Review in Gmail ↗</a></small>}
 </div>;
}

export function Forecast({leads}){
 const {pipeline,weighted,won}=forecast(leads);
 const usd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
 if(!pipeline&&!won)return null;
 return <Card className="panel"><div className="section-head"><h2>Deal forecast</h2></div>
  <div className="pipe-form"><strong>{usd(weighted)} weighted · {usd(pipeline)} open · {usd(won)} won</strong>
  <small>Estimate per company using its furthest stage and highest deal value there. Assumed chances are 10% pitched, 25% replied, 40% booked and 60% proposal.</small></div>
 </Card>;
}
