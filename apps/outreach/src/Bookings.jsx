import Research from './Research.jsx';
import React,{useEffect,useState} from 'react';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';

export function useBookings(client){
  const [bookings,setBookings]=useState([]);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!client)return;
    let active=true,timer;
    async function refresh(){
      try {
        const {data,error}=await client.from('creative_os_bookings').select('invitee,email,name,starts_at')
          .eq('cancelled',false).gte('starts_at',new Date().toISOString()).order('starts_at');
        if(active){setFailed(!!error);if(!error)setBookings(data);}
      } catch {if(active)setFailed(true);}
      finally {if(active)timer=setTimeout(refresh,60000);}
    }
    refresh();
    return ()=>{active=false;clearTimeout(timer);};
  },[client]);
  return {bookings,failed};
}

export function Bookings({client,data,commit,bookings,failed,compact,leads,open,go}){
  const [page,setPage]=useState(0);
  const current=Math.min(page,Math.max(0,Math.ceil(bookings.length/10)-1));
  if(!bookings.length)return failed && !compact?<p className="pipe-empty">Booking sync unavailable. Check the Calendly migration and connection.</p>:null;
  return <Card className="panel">
    <div className="section-head"><h2>Booked via Calendly · {bookings.length}</h2>
      {compact && <Button variant="ghost" onClick={()=>go('meetings')}>View all bookings</Button>}
    </div>
    {failed && <p className="pipe-empty">Refresh failed. Showing the last successful check.</p>}
    {bookings.slice(current*10,current*10+(compact?3:10)).map(item=>{
      const contacts=leads.filter(l=>l.email?.trim().toLowerCase()===item.email);
      return <div key={item.invitee} className="pipe-form">
        <strong>{item.name || item.email} · {new Date(item.starts_at).toLocaleString()}</strong>
        {!compact && contacts.length===1 && <Research lead={contacts[0]} client={client} data={data} commit={commit} meeting/>}
        {contacts.length?contacts.map(lead=><Button key={lead.id} variant="outline" onClick={()=>open(lead)}>View {lead.company} · {lead.contact||lead.email}</Button>):<span>{item.email} · No matching contact</span>}
      </div>;
    })}
    {!compact && bookings.length>10 && <div className="pipe-controls">
      <Button disabled={!current} onClick={()=>setPage(current-1)}>Previous</Button>
      <Button disabled={(current+1)*10>=bookings.length} onClick={()=>setPage(current+1)}>Next</Button>
    </div>}
  </Card>;
}
