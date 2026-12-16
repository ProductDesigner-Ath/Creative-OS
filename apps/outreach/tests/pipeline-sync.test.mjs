import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {replyType} from '../lib/intelligence.mjs';
import {bookingLink,BOOKING_LINK} from '../lib/pipeline.mjs';
import {syncLeads} from '../lib/lead-sync.mjs';
import {sortReply,recordReply,replyLabel} from '../lib/replies.mjs';
import {bookingAlert} from '../lib/http-server.mjs';

const lead=(id,status,extra={})=>({id,company:'Co '+id,email:id+'@co.example',status,emailStage:'Sent',...extra});

test('booking link uses the renamed 15-minute event and upgrades the old saved link',()=>{
  assert.equal(BOOKING_LINK,'https://cal.com/satavue/15min');
  assert.equal(bookingLink({}),BOOKING_LINK);
  assert.equal(bookingLink({outreachLinks:{booking:'https://cal.com/sataview/15min'}}),BOOKING_LINK);
  assert.equal(bookingLink({outreachLinks:{booking:'https://cal.com/other/30min'}}),'https://cal.com/other/30min');
});

test('word-match fallback sorts the common reply types',()=>{
  assert.equal(replyType('Please remove me from your list'),'opt_out');
  assert.equal(replyType("I'm not the right person, try Ana"),'wrong_person');
  assert.equal(replyType('Could you send a proposal for the rebuild?'),'proposal');
  assert.equal(replyType('Not now, try us next quarter'),'not_now');
  assert.equal(replyType('Not interested, thanks'),'declined');
  assert.equal(replyType('Interested, book a call'),'interested');
  assert.equal(replyType('Automatic reply: I am out of office'),'out_of_office');
  assert.equal(replyType('Hmm'),'unclear');
  assert.equal(replyLabel('proposal'),'Wants a proposal');
});

test('Claude sorts replies when connected and falls back to the word match otherwise',async()=>{
  const env={ANTHROPIC_API_KEY:'k',ANTHROPIC_MODEL:'m'};
  const db={from:()=>({select:()=>({eq:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:{code:'42P01',message:'relation does not exist'}})})})})})};
  assert.deepEqual(await sortReply(db,'o',env,'Sounds good',async()=>({reply:'interested',draft:null})),{category:'interested',by:'claude'});
  assert.deepEqual(await sortReply(db,'o',env,'Please remove me',async()=>({reply:'something odd',draft:null})),{category:'opt_out',by:'rules'});
  assert.deepEqual(await sortReply(db,'o',env,'Please remove me',async()=>{throw Error('provider_failed');}),{category:'opt_out',by:'rules'});
  assert.deepEqual(await sortReply(db,'o',env,'  '),{category:'unclear',by:'rules'});
});

test('replies move leads forward once, and a stage changed by hand is kept',()=>{
  const leads=[lead('a','Pitched'),lead('b','Pitched'),lead('c','Call booked'),lead('d','Pitched'),lead('e','Pitched')];
  const replies=[
    {lead_id:'a',category:'interested',replied_at:'2026-12-10T10:00:00Z'},
    {lead_id:'b',category:'proposal',replied_at:'2026-12-10T10:00:00Z'},
    {lead_id:'c',category:'declined',replied_at:'2026-12-10T10:00:00Z'},
    {lead_id:'d',category:'not_now',replied_at:'2026-12-10T10:00:00Z'},
    {lead_id:'e',category:'opt_out',replied_at:'2026-12-10T10:00:00Z'}];
  const {leads:out,changes}=syncLeads(leads,{replies});
  assert.equal(changes.length,5);
  assert.equal(out[0].status,'Replied');assert.equal(out[0].repliedAt,'2026-12-10T10:00:00Z');
  assert.equal(out[1].status,'Proposal');
  assert.equal(out[2].status,'Call booked','a declined reply never undoes a booked call');
  assert.equal(out[3].notNowUntil,'2027-03-10');
  assert.equal(out[4].emailStage,'Unsubscribed');
  out[0].status='Lost';
  assert.equal(syncLeads(out,{replies}).changes.length,0,'already applied replies are not applied again');
  assert.equal(leads[0].status,'Pitched','input is not mutated');
});

test('bookings book the call, follow reschedules, undo on cancel and create website-booking leads',()=>{
  const leads=[lead('a','Replied'),lead('b','Lost')];
  const bookings=[
    {invitee:'calcom:1',email:'A@co.example',name:'A',starts_at:'2026-12-20T10:00:00Z',cancelled:true,received_at:'2026-12-15T09:00:00Z'},
    {invitee:'calcom:2',email:'a@co.example',name:'A',starts_at:'2026-12-21T10:00:00Z',cancelled:false,received_at:'2026-12-15T10:00:00Z'},
    {invitee:'calcom:3',email:'b@co.example',name:'B',starts_at:'2026-12-22T10:00:00Z',cancelled:false,received_at:'2026-12-15T10:00:00Z'},
    {invitee:'calcom:4',email:'new@studio.example',name:'Nia',starts_at:'2026-12-23T10:00:00Z',cancelled:false,received_at:'2026-12-15T10:00:00Z'},
    {invitee:'calcom:5',email:'sam@gmail.com',name:'Sam Lee',starts_at:'2026-12-24T10:00:00Z',cancelled:false,received_at:'2026-12-15T10:00:00Z'}];
  let n=0;const {leads:out}=syncLeads(leads,{bookings},()=>'new-'+(++n));
  assert.equal(out[0].status,'Call booked');assert.equal(out[0].meetingAt,'2026-12-21T10:00:00Z');
  assert.equal(out[1].status,'Call booked','a booking reopens a lost lead');
  const site=out.find(l=>l.email==='new@studio.example');
  assert.equal(site.source,'Website booking');assert.equal(site.company,'studio.example');assert.equal(site.status,'Call booked');
  const free=out.find(l=>l.email==='sam@gmail.com');
  assert.equal(free.company,'Sam Lee');assert.equal(free.website,'');
  assert.equal(syncLeads(out,{bookings}).changes.length,0,'nothing changes twice');
  out[0].status='Won';
  assert.equal(syncLeads(out,{bookings}).leads[0].status,'Won','a stage changed after the call is kept');
  const cancelled=bookings.map(b=>b.invitee==='calcom:3'?{...b,cancelled:true}:b);
  const back=syncLeads(out,{bookings:cancelled}).leads[1];
  assert.equal(back.status,'Replied');assert.equal(back.meetingAt,'');
});

async function database(){
  const db=new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;insert into auth.users values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`);
  for(const file of ['202611140001_workspace.sql','202611140002_gmail.sql','202611150001_outreach_sending.sql','202611160001_outreach_queue.sql','202612030001_booking_holds.sql','202612160001_reply_types_alerts.sql'])
    await db.exec(await readFile(new URL('../../../supabase/migrations/'+file,import.meta.url),'utf8'));
  return db;
}

test('migration keeps reply types and alerts private to their owner and checks the type',async()=>{
  const db=await database();
  try{
    const a='00000000-0000-0000-0000-000000000001',b='00000000-0000-0000-0000-000000000002';
    await db.query("insert into creative_os_reply_holds(owner_id,lead_id,category,classified_by,snippet) values($1,'l1','interested','claude','Sounds good')",[a]);
    await assert.rejects(db.query("insert into creative_os_reply_holds(owner_id,lead_id,category) values($1,'l2','maybe')",[a]),/check/);
    await db.query("insert into creative_os_alerts(owner_id,kind,title) values($1,'booking','A booked a call'),($2,'reply','B replied')",[a,b]);
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${a}';`);
    assert.equal((await db.query('select * from creative_os_reply_holds')).rows.length,1);
    assert.deepEqual((await db.query('select title from creative_os_alerts')).rows,[{title:'A booked a call'}]);
    await assert.rejects(db.query("insert into creative_os_alerts(owner_id,kind,title) values($1,'booking','x')",[a]),/permission/);
    await assert.rejects(db.query("update creative_os_reply_holds set category='declined'"),/permission/);
  }finally{await db.close();}
});

test('a reply is recorded once, opt-outs are suppressed and one alert is raised',async()=>{
  const db=await database();
  try{
    const owner='00000000-0000-0000-0000-000000000001';
    const rows=sql=>db.query(sql).then(r=>r.rows);
    // A small stand-in for the Supabase client over the real tables.
    const client={
      from:table=>{
        const where=[];const q={
          select:()=>q,eq:(k,v)=>{where.push([k,v]);return q;},
          maybeSingle:async()=>({data:(await db.query(`select * from ${table} where ${where.map(([k],i)=>k+'=$'+(i+1)).join(' and ')}`,where.map(w=>w[1]))).rows[0]||null,error:null}),
          upsert:async row=>{const k=Object.keys(row);await db.query(`insert into ${table}(${k}) values(${k.map((_,i)=>'$'+(i+1))}) on conflict(owner_id,lead_id) do update set ${k.map(x=>x+'=excluded.'+x)}`,Object.values(row));return {error:null};},
          insert:async row=>{const k=Object.keys(row);await db.query(`insert into ${table}(${k}) values(${k.map((_,i)=>'$'+(i+1))})`,Object.values(row));return {error:null};}
        };return q;},
      rpc:async(name,args)=>{await db.query(`select public.${name}($1,$2,$3)`,[args.p_owner,args.p_email,args.p_reason]);return {error:null};}
    };
    const input={owner,lead:'l1',recipient:'Kim@Lead.example',reply:{snippet:'Please remove me',at:'2026-12-16T09:00:00Z'},sorted:{category:'opt_out',by:'rules'}};
    assert.equal(await recordReply(client,input),'opt_out');
    assert.equal(await recordReply(client,{...input,sorted:{category:'interested',by:'claude'}}),'opt_out','a second check keeps the first type');
    assert.deepEqual(await rows('select category,classified_by,snippet from creative_os_reply_holds'),[{category:'opt_out',classified_by:'rules',snippet:'Please remove me'}]);
    assert.deepEqual(await rows('select email,reason from creative_os_suppressions'),[{email:'kim@lead.example',reason:'Unsubscribed'}]);
    assert.equal((await rows('select * from creative_os_alerts')).length,1);
  }finally{await db.close();}
});

test('booking alerts are added once per booking change and never fail the webhook',async()=>{
  const inserted=[];let seen=[];
  const db={from:()=>{const q={select:()=>q,eq:()=>q,limit:async()=>({data:seen,error:null}),insert:async row=>{inserted.push(row);return {error:null};}};return q;}};
  const row={p_email:'A@co.example',p_name:'Ana',p_start:'2026-12-21T10:00:00Z',p_cancel:false};
  await bookingAlert(db,'o',row,'CALCOM');
  assert.equal(inserted[0].kind,'booking');assert.equal(inserted[0].email,'a@co.example');
  assert.equal(inserted[0].title,'Ana booked a call · 2026-12-21 10:00 UTC');
  seen=[{id:1}];await bookingAlert(db,'o',row,'CALCOM');assert.equal(inserted.length,1);
  await bookingAlert({from:()=>{throw Error('down');}},'o',row,'CALCOM');
});
