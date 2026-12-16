import {resolveTxt} from 'node:dns/promises';

// Sorts a reply by rule. Quoted text (our own email, "On ... wrote:", "> " lines) is ignored. An opt-out always
// wins and is permanent; a complaint or legal threat goes to a person with no draft, even alongside an opt-out.
const OPT_OUT=/\b(unsubscribe|remove (?:me|us)|stop (?:emailing|contacting|sending|messaging|spamming)|do not (?:contact|email)|don'?t (?:contact|email)|take (?:me|us) off|opt(?:-| )?(?:me )?out|no more emails)\b|^\s*stop[.!]?\s*$/im;
const COMPLAINT=/\b(attorney|lawyer|legal action|lawsuit|sue (?:you|your)|cease and desist|report(?:ing)? (?:you|this)|spam(?:ming|mer)?|harass\w*|gdpr complaint|ico complaint|ftc)\b/i;
export function ownWords(text){
 const kept=[];
 for(const line of String(text||'').split(/\r?\n/)){
  if(/^\s*On .+wrote:\s*$|^-{2,}\s*Original Message|^\s*From: .+|^\s*Sent from my |Stop outreach emails:/i.test(line))break;
  if(!/^\s*>/.test(line))kept.push(line);
 }
 return kept.join('\n').split(/On [^\n]{0,120}wrote:/i)[0];
}
export function classifyReply(snippet){
 const text=ownWords(snippet);
 const out=OPT_OUT.test(text),complaint=COMPLAINT.test(text);
 if(out&&complaint)return 'Opt-out + complaint · suppress contact, handle yourself';
 if(out)return 'Opt-out · suppress contact';
 if(complaint)return 'Complaint · handle yourself, no draft';
 if(/\b(out of (the )?office|automatic reply|auto-?reply|on leave|on vacation|on holiday)\b/i.test(text))return 'Out of office';
 if(/\b(not interested|no thanks|no thank you|pass on this|not a fit)\b/i.test(text))return 'Declined';
 if(/\b(not now|next (month|quarter|year)|later|circle back|reach out again)\b/i.test(text))return 'Later';
 if(/\b(interested|let.s (talk|meet|schedule)|send (me |us )?(your )?(rates|pricing|portfolio)|book a call)\b/i.test(text))return 'Interested';
 return 'Needs review';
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
