import {CloudResearch,useResearch} from './CloudResearch.jsx'
import Market from "./Market.jsx";
import PublicRequests from "./PublicRequests.jsx";
import React,{useState} from 'react';
import {Button} from '@/components/ui/button';
import {normalizeLead,mergeLeads} from '../model.mjs';
import {companyKey} from '../lib/pipeline.mjs';

import Research from './DiscoveryLog.jsx'
export default function Discover({client,data,commit}){
  const [section,select]=useState('Buyers')
  const feed=useResearch(client)
  const known=new Set(data.leads.map(companyKey));
  async function add(item){
    const contacts=item.people.length?item.people:[''];
    const leads=contacts.map(contact=>normalizeLead({...item,contact,role:item.deadline||item.source==='Public RFP'?'RFP contact':contact?'CEO (verify)':'',verification:'Unverified',nextAction:item.nextAction||'Verify company and decision makers'},crypto.randomUUID()));
    const merged=mergeLeads(data.leads,leads);
    if(merged.added)await commit({...data,leads:merged.leads},'Added '+item.company+' for research');
  }
  return <><nav className="discovery-nav" aria-label="Discovery views">
    {['Buyers','Research log','Hiring signals','Public requests'].map(name=><Button key={name} variant={section===name?'secondary':'ghost'} aria-pressed={section===name} onClick={()=>select(name)}>{name}</Button>)}
  </nav>
  {section==='Research log' && <Research feed={feed}/>}
  {['Buyers','Research log'].includes(section)&&<CloudResearch feed={feed} add={r=>add({company:r.company,people:[],listing:r.url,source:'Tender directory',opportunity:r.title,due:r.due,nextAction:'Verify original RFP before bidding'})}/>}
  <div hidden={!['Buyers','Hiring signals'].includes(section)}><Market feed={feed} known={known} add={add} buyers={section==='Buyers'}/></div>
  <div hidden={section!=='Public requests'}><PublicRequests client={client} data={data} commit={commit}/></div>
  </>;
}
