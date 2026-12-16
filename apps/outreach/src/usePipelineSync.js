import {useEffect,useRef} from 'react';
import {syncLeads} from '../lib/lead-sync.mjs';

// Every minute, moves leads on from Cal.com bookings and sorted replies, and saves once if anything changed.
export function usePipelineSync(client,data,commit){
  const latest=useRef(data);
  latest.current=data;
  useEffect(()=>{
    if(!client)return;
    let active=true,timer;
    async function run(){
      try{
        const since=new Date(Date.now()-90*86400000).toISOString();
        const [bookings,replies]=await Promise.all([
          client.from('creative_os_bookings').select('invitee,email,name,starts_at,cancelled,received_at').gte('received_at',since),
          client.from('creative_os_reply_holds').select('lead_id,category,replied_at,recorded_at').not('category','is',null)
        ]);
        const doc=latest.current;
        if(!active||bookings.error||replies.error||doc.sample)return;
        const {leads,changes}=syncLeads(doc.leads,{bookings:bookings.data,replies:replies.data});
        if(changes.length)await commit({...doc,leads},changes.length===1?changes[0]:changes.length+' leads updated from bookings and replies');
      }catch{/* Try again on the next run. */}
      finally{if(active)timer=setTimeout(run,60000);}
    }
    run();
    return ()=>{active=false;clearTimeout(timer);};
  },[client]);
}
