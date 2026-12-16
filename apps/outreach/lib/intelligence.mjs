import {resolveTxt} from 'node:dns/promises';

export function classifyReply(snippet){
 const text=String(snippet||'').split(/On .*wrote:|-----Original Message-----/i)[0];
 if(/\b(unsubscribe|remove me|stop emailing|do not contact|take me off)\b/i.test(text))return 'Opt-out · suppress contact';
 if(/\b(out of (the )?office|automatic reply|on leave|on vacation)\b/i.test(text))return 'Out of office';
 if(/\b(not interested|no thanks|no thank you|pass on this|not a fit)\b/i.test(text))return 'Declined';
 if(/\b(not now|next (month|quarter|year)|later|circle back|reach out again)\b/i.test(text))return 'Later';
 if(/\b(interested|let.s (talk|meet|schedule)|send (me |us )?(your )?(rates|pricing|portfolio)|book a call)\b/i.test(text))return 'Interested';
 return 'Needs review';
}

export const REPLY_TYPES=['interested','proposal','not_now','wrong_person','declined','opt_out','out_of_office','unclear'];
// Word-match fallback when Claude is not connected. Anything unclear is left for the owner.
export function replyType(snippet){
 const text=String(snippet||'').split(/On .*wrote:|-----Original Message-----/i)[0];
 if(/\b(not the right person|wrong person|no longer (work|with)|not responsible for|reach out to|contact (my colleague|our))\b/i.test(text))return 'wrong_person';
 if(/\b(proposal|quote|estimate|send (me |us )?(your )?(rates|pricing))\b/i.test(text) && !/\bnot interested\b/i.test(text))return 'proposal';
 return {'Opt-out · suppress contact':'opt_out','Out of office':'out_of_office',Declined:'declined',Later:'not_now',Interested:'interested'}[classifyReply(text)]||'unclear';
}

export async function domainHealth(domain,lookup=resolveTxt){
 async function records(name,pattern){
  try{
   const n=(await lookup(name)).filter(r=>pattern.test(r.join(''))).length;
   return n===1?'Present':n?'Multiple records':'Missing';
  }catch(e){return ['ENOTFOUND','ENODATA'].includes(e.code)?'Missing':'Check unavailable';}
 }
 const [dkim,spf,dmarc]=await Promise.all([records('google._domainkey.'+domain,/^v=DKIM1\s*;.*\bp=\s*[A-Za-z0-9+/]{32}/i),records(domain,/^v=spf1(?:\s|$)/i),records('_dmarc.'+domain,/^v=DMARC1\s*;/i)]);
 return {domain,spf,dkim,dmarc};
}
