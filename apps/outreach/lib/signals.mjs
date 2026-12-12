const services=[
 ['Design partnership',/\b(?:design (?:partner|agency|studio|team)|creative (?:partner|agency|studio)|white[- ]label design|design overflow)\b/i],
 ['Motion design',/\b(motion design\w*|animator[s]?|animation studio|animated explainer|explainer|3d artist|product video)\b/i],
 ['Brand identity',/\b(brand(ing| identity| designer)?|logo|rebrand\w*|packaging|graphic designer)\b/i],
 ['Product design',/\b(ui|ux|ux audit|product design\w*|interface|figma|app (?:re)?design\w*)\b/i],
 ['Web design',/\b(web design\w*|website redesign|website revamp|website|landing page|webflow|framer|web developer)\b/i],
 ['Presentation design',/\b(pitch deck|investor deck|sales deck|presentation design)\b/i],
 ['Design',/\b(designers?|design help|design work)\b/i]
];
export function assess(text,date,now=Date.now()){
 const service=services.find(([,pattern])=>pattern.test(text))?.[0];
 const request=text.split(/[.!?;\n]/).some(sentence=>{
  const hit=/\b(request for proposals?|invites? proposals?|seeking proposals?|looking for|seeking|need(?:ing)?|recommend(?:ations)?|hiring|in search of|can anyone suggest|anyone know|iso)\b/i.exec(sentence);
  return hit && services.some(([,re])=>re.test(sentence.slice(hit.index,hit.index+80)));
 });
 const excluded=/\b(show hn|need to (?:build|make|learn)|we (?:provide|offer|specialize)|our services|available for hire|looking for (?:more )?clients|for hire|open to work|looking for (?:a )?(?:job|work|clients)|not hiring|position filled|no longer looking|unpaid|volunteer|full[ -]time|apply now|job board|jobs|internships?|hiring now|looking for ways|hiring thread|i am a freelancer)\b/i.test(text);
 const age=now-Date.parse(date);
 const reasons=[];
 if(service)reasons.push([30,service]);
 if(request)reasons.push([35,'Direct request']);
 if(age>=0&&age<7*86400000)reasons.push([20,'Under a week old']);
 if(/\b(budget|paid|contract|freelance)\b|[$€£]\d/i.test(text))reasons.push([15,'Commercial terms']);
 return {service,eligible:!!service&&request&&!excluded,score:excluded?0:reasons.reduce((n,[points])=>n+points,0),why:excluded?'Possible job listing, closed request or self-promotion':reasons.map(([n,label])=>label+' +'+n).join(' · ')};
}
export function postUrl(value){
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname==='/')return '';
  u.hash='';
  for(const k of [...u.searchParams.keys()])if(/^(utm_|ref$|share_id$|trk$|s$|t$)/i.test(k))u.searchParams.delete(k);
  return u.href;
 }catch{return '';}
}
export function rankedNotes(notes=[],lead){
 const terms=new Set([lead.industry,lead.whatWeOffer,lead.opportunity,lead.whatTheyWant].join(' ').toLowerCase().match(/[a-z0-9]{4,}/g)||[]);
 const rank=n=>new Set((n.text.toLowerCase().match(/[a-z0-9]{4,}/g)||[]).filter(w=>terms.has(w))).size;
 return notes.filter(n=>n.active&&typeof n.text==='string').map(n=>({...n,match:rank(n)})).sort((a,b)=>b.match-a.match);
}
export function forecast(leads){
 const weights={Pitched:.1,Replied:.25,'Call booked':.4,Proposal:.6,Won:1};
 const accounts=new Map();
 for(const lead of leads){
  const amount=Number(lead.valueUsd),weight=weights[lead.status];
  if(!weight||!Number.isFinite(amount)||amount<=0||lead.id?.startsWith('sample-'))continue;
  const key=lead.company.trim().toLowerCase();
  const old=accounts.get(key);
  if(!old||weight>old.weight||(weight===old.weight&&amount>old.amount))accounts.set(key,{amount,weight});
 }
 return [...accounts.values()].reduce((r,{amount,weight})=>{
  if(weight===1)r.won+=amount;
  else{r.pipeline+=amount;r.weighted+=amount*weight;}
  return r;
 },{pipeline:0,weighted:0,won:0});
}
