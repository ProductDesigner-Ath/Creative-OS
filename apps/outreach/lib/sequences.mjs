import {companyKey} from './pipeline.mjs';

export const days=[3,7,15];
export function companyHold(lead,leads){
  const key=companyKey(lead);
  for(const person of leads){
    if(companyKey(person)!==key) continue;
    if(['Call booked','Proposal','Won'].includes(person.status)) return 'Meeting or opportunity recorded';
    if(person.status==='Replied'||person.emailStage==='Replied') return 'Company replied';
    if(['Unsubscribed','Bounced'].includes(person.emailStage) || ['Lost','Skipped'].includes(person.status)){
      if(person.id===lead.id || person.emailStage==='Unsubscribed') return 'Contact excluded';
    }
  }
  return '';
}

export function sequenceRows(leads,history,now=Date.now()){
  const byId=new Map(leads.map(l=>[l.id,l]));
  const records=new Map();
  for(const item of history){
    const lead=byId.get(item.lead_id);
    if(!lead || item.status!=='sent' || !Number.isFinite(Date.parse(item.attempted_at))) continue;
    const entries=records.get(lead.id)||[];
    entries.push(item);
    records.set(lead.id,entries);
  }
  const rows=[];
  for(const entries of records.values()){
    entries.sort((a,b)=>Date.parse(a.attempted_at)-Date.parse(b.attempted_at));
    const first=entries[0],lead=byId.get(first.lead_id);
    const stopped=companyHold(lead,leads);
    const step=days[entries.length-1];
    const due=step?Date.parse(first.attempted_at)+step*86400000:null;
    let reason=stopped;
    if(entries.some(item=>item.recipient!==lead.email?.trim().toLowerCase() || item.mailbox!==first.mailbox)) reason='Recipient or mailbox changed';
    if(lead.sequencePaused) reason='Paused by you';
    if(history.some(item=>item.lead_id===lead.id && ['unknown','sending'].includes(item.status))) reason='Check Gmail Sent';
    rows.push({lead,first,step,due,reason,state:reason?'Paused':!step?'Complete':due<=now?'Due':'Upcoming'});
  }
  return rows.sort((a,b)=>(a.due??Infinity)-(b.due??Infinity));
}

export function timingIssue(initial,day,at,now=Date.now()){
  const slot=new Date(at);
  const earliest=Date.parse(initial)+day*86400000;
  const end=earliest+4*86400000;
  if(now+120000>=end)return 'This follow-up window has expired. Review the contact manually.';
  if(!Number.isFinite(slot.getTime()))return 'Choose a valid date and time.';
  if(slot<now+120000)return 'Choose a time at least two minutes from now.';
  if(slot<earliest || slot>=end)return 'Choose a time from '+new Date(earliest).toLocaleString()+' to before '+new Date(end).toLocaleString()+'.';
  if([0,6].includes(slot.getDay())||slot.getHours()<9||slot.getHours()>=17)return 'Choose a weekday from 09:00 to before 17:00.';
  return '';
}
