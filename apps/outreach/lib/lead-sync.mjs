// Moves leads on from bookings and sorted replies. Pure: returns the new lead list and what changed.
// Leads only move forward, except a cancelled booking, which returns the lead to Replied.
import {normalizeLead} from '../model.mjs';

const RANK={New:0,Approved:1,Pitched:2,Replied:3,'Call booked':4,Proposal:5,Won:6};
const DAY=86400000;
const email=v=>String(v||'').trim().toLowerCase();
const ahead=(lead,stage)=>(RANK[lead.status]??-1)>=RANK[stage];
const closed=lead=>['Lost','Skipped'].includes(lead.status);
const FREE_MAIL=['gmail.com','googlemail.com','outlook.com','hotmail.com','live.com','yahoo.com','icloud.com','me.com','proton.me','protonmail.com','aol.com'];

function replyPatch(lead,reply){
  const patch={replyType:reply.category,repliedAt:lead.repliedAt||reply.replied_at||reply.recorded_at};
  const replied=s=>!ahead(lead,s)&&!closed(lead)?{status:s}:{};
  switch(reply.category){
    case 'opt_out':return {...patch,emailStage:'Unsubscribed'};
    case 'declined':return {...patch,emailStage:'Replied',...(!ahead(lead,'Call booked')&&lead.status!=='Lost'?{status:'Lost',rejectReason:lead.rejectReason||'Declined by reply'}:{})};
    case 'proposal':return {...patch,emailStage:'Replied',...replied('Proposal')};
    case 'not_now':return {...patch,emailStage:'Replied',...replied('Replied'),notNowUntil:lead.notNowUntil||new Date(Date.parse(patch.repliedAt)+90*DAY).toISOString().slice(0,10)};
    default:return {...patch,emailStage:'Replied',...replied('Replied')};
  }
}

export function syncLeads(leads,{bookings=[],replies=[]}={},makeId=()=>crypto.randomUUID()){
  const out=leads.map(l=>({...l}));
  const changes=[];
  const apply=(lead,patch,why)=>{
    const diff=Object.fromEntries(Object.entries(patch).filter(([k,v])=>v!==undefined&&lead[k]!==v));
    if(!Object.keys(diff).length)return;
    Object.assign(lead,diff);changes.push(lead.company+': '+why);
  };
  for(const reply of replies){
    if(!reply.category)continue;
    const lead=out.find(l=>l.id===reply.lead_id);
    // replyType marks a reply as applied, so a stage you change by hand afterwards is kept.
    if(lead&&lead.replyType!==reply.category)apply(lead,replyPatch(lead,reply),'reply sorted as '+reply.category.replace('_',' '));
  }
  // Newest booking per email decides: an active one books the call, a cancelled one undoes it.
  const latest=new Map();
  for(const b of bookings){const key=email(b.email);const seen=latest.get(key);if(!seen||Date.parse(b.received_at||0)>=Date.parse(seen.received_at||0))latest.set(key,b);}
  for(const [address,b] of latest){
    const matches=out.filter(l=>email(l.email)===address);
    if(b.cancelled){
      for(const lead of matches)if(lead.status==='Call booked'&&lead.bookingId===b.invitee)apply(lead,{status:'Replied',meetingAt:''},'booking cancelled');
      continue;
    }
    if(!b.starts_at)continue;
    if(!matches.length){
      const domain=address.split('@')[1]||'',free=FREE_MAIL.includes(domain);
      const lead={...normalizeLead({company:free?(b.name||'').trim()||address:domain,contact:b.name||'',email:address,website:free?'':'https://'+domain,source:'Website booking',status:'Call booked'},makeId()),meetingAt:b.starts_at,bookingId:b.invitee};
      out.push(lead);changes.push(lead.company+': new lead from a booking');
      continue;
    }
    // bookingId marks a booking as applied, so a stage you change after the call is kept.
    for(const lead of matches)if(lead.bookingId!==b.invitee)apply(lead,{status:ahead(lead,'Call booked')?lead.status:'Call booked',meetingAt:b.starts_at,bookingId:b.invitee},'call booked');
  }
  return {leads:out,changes};
}
