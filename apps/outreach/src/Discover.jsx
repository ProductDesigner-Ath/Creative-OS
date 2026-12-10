import Market from "./Market.jsx";
import PublicRequests from "./PublicRequests.jsx";
import React,{useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {NativeSelect,NativeSelectOption} from '@/components/ui/native-select';
import {normalizeLead,mergeLeads} from '../model.mjs';
import {companyKey} from '../lib/pipeline.mjs';
import {markets,discover} from '../lib/discovery.mjs';
import {queueRequest} from './queue-request.mjs';
import Feedback from './Feedback.jsx';

import Research from './DiscoveryLog.jsx'
export default function Discover({client,data,commit,initialMarket='EU'}){
  const [section,select]=useState('Buyers')
  const [market,setMarket]=useState(initialMarket);
  const [search,setSearch]=useState('');
  const [jobs,setJobs]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [page,setPage]=useState(0);
  const current=jobs.find(job=>job.market===market);
  const known=new Set(data.leads.map(companyKey));
  const rows=(current?.results||[]).filter(item=>!known.has(companyKey(item)) &&
    [item.company,item.country,item.city,item.industry].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const index=Math.min(page,Math.max(0,Math.ceil(rows.length/10)-1));
  async function load(){
    const result=await client.from('creative_os_discovery').select('*');
    if(result.error)throw Error('Discovery storage unavailable. Check the database migration.');
    return result.data;
  }
  useEffect(()=>{
    let active=true;
    if(client)load().then(value=>{if(active)setJobs(value);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[client]);
  async function run(enabled){
    setBusy(true);
    setError('');
    try {
      if(client){
        await queueRequest(client,'discover',{market,enabled});
        setJobs(await load());
      } else {
        const results=await discover(market,current?.page||0);
        const items=new Map([...results,...(current?.results||[])].map(item=>[item.listing,item]));
        setJobs(old=>[...old.filter(job=>job.market!==market),{market,page:(current?.page||0)+1,results:[...items.values()],checked_at:new Date().toISOString()}]);
      }
      setPage(0);
    } catch(e){setError(client?e.message:'Wikidata search failed. Retry in a few minutes.');}
    finally{setBusy(false);}
  }
  async function add(item){
    const contacts=item.people.length?item.people:[''];
    const leads=contacts.map(contact=>normalizeLead({...item,contact,role:item.deadline||item.source==='Public RFP'?'RFP contact':contact?'CEO (verify)':'',verification:'Unverified',nextAction:item.nextAction||'Verify company and decision makers'},crypto.randomUUID()));
    const merged=mergeLeads(data.leads,leads);
    if(merged.added)await commit({...data,leads:merged.leads},'Added '+item.company+' for research');
  }
  return <><nav className="discovery-nav" aria-label="Discovery views">
    {['Buyers','Research log','Hiring signals','Public requests','Company search'].map(name=><Button key={name} variant={section===name?'secondary':'ghost'} aria-pressed={section===name} onClick={()=>select(name)}>{name}</Button>)}
  </nav>
  {section==='Research log' && <Research/>}
  <div hidden={!['Buyers','Hiring signals'].includes(section)}><Market known={known} add={add} buyers={section==='Buyers'}/></div>
  <div hidden={section!=='Public requests'}><PublicRequests client={client} data={data} commit={commit}/></div>
  {section==='Company search' && <Card className="panel">
    <div className="pipe-controls">
      <NativeSelect aria-label="Target market" disabled={busy} value={market} onChange={e=>{setMarket(e.target.value);setPage(0);}}>
        {Object.keys(markets).map(id=><NativeSelectOption key={id}>{id}</NativeSelectOption>)}
      </NativeSelect>
      <Button disabled={busy} onClick={()=>run()}>{busy?'Working…':'Find companies'}</Button>
      {client && <Button disabled={busy} variant="outline" onClick={()=>run(!current?.enabled)}>{current?.enabled?'Pause daily search':'Enable daily search'}</Button>}
    </div>
    <div className="pipe-form">
      <p>Wikidata · Up to 10 companies per search. EU searches rotate through member countries.</p>
      <small>{client?'Daily runs require the discovery scheduler.':'Local search results last until you leave this page. Sign in for daily searches.'} {current?.checked_at && 'Last search '+new Date(current.checked_at).toLocaleString()}</small>
      {error && <Feedback tone="error">{error}</Feedback>}
      <Input type="search" aria-label="Filter companies" placeholder="Filter results by company, industry, city or country" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      {current?.checked_at && !rows.length && <p>No new matching companies. Try the next search.</p>}
    </div>
    {rows.slice(index*10,index*10+10).map(item=><div className="pipe-form" key={item.listing}>
      <strong>{item.company}</strong>
      <span>{[item.industry,item.city,item.country].filter(Boolean).join(' · ')}</span>
      <small>{item.people.length?'Reported leadership · '+item.people.join(', '):'Decision makers need research'}</small>
      <div className="tag-wrap"><a href={item.listing} target="_blank" rel="noreferrer">Review source ↗</a>
        <Button variant="outline" disabled={busy} onClick={()=>add(item)}>Add to Lead desk</Button></div>
    </div>)}
    {rows.length>10 && <div className="pipe-controls"><Button disabled={!index} onClick={()=>setPage(index-1)}>Previous</Button>
      <span>{index+1} of {Math.ceil(rows.length/10)}</span><Button disabled={(index+1)*10>=rows.length} onClick={()=>setPage(index+1)}>Next</Button></div>}
  </Card>}</>;
}

export function DiscoverySummary({client,leads,review}){
  const [jobs,setJobs]=useState([]);
  useEffect(()=>{
    if(!client)return;
    let active=true,timer;
    async function refresh(){
      try{
        const {data,error}=await client.from('creative_os_discovery').select('market,enabled,checked_at,retry_after,results').order('market');
        if(active)setJobs(error?null:data);
      }catch{if(active)setJobs(null);}
      finally{if(active)timer=setTimeout(refresh,300000);}
    }
    refresh();
    return ()=>{active=false;clearTimeout(timer);};
  },[client]);
  if(!client||jobs?.length===0)return null;
  const known=new Set(leads.map(companyKey));
  return <Card className="panel">
    <div className="section-head"><h2>Company discovery</h2></div>
    {!jobs && <p className="pipe-empty">Could not refresh searches. Check your connection and discovery setup.</p>}
    {jobs?.map(job=>{
      const count=job.results.filter(item=>!known.has(companyKey(item))).length;
      const status=!job.enabled?'Paused':Date.parse(job.retry_after)>Date.now()?'Search failed · retry pending':
        !job.checked_at?'Waiting for first search':Date.now()-Date.parse(job.checked_at)>25*3600000?'Overdue · check scheduler':'Daily search enabled';
      return <div className="pipe-controls" key={job.market}>
        <Button variant="outline" onClick={()=>review(job.market)}>Review {job.market} · {count}</Button>
        <small>{status}{job.checked_at && ' · Last search '+new Date(job.checked_at).toLocaleString()}</small>
      </div>;
    })}
  </Card>;
}
