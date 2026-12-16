import React,{useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card} from '@/components/ui/card';

import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import './ai-connections.css';
import Feedback from './Feedback.jsx';
const definitions=[{id:'openai',name:'OpenAI · GPT',description:'Conversations, project planning and lead drafts.',url:'https://platform.openai.com/api-keys',placeholder:'Exact OpenAI model ID'}, {id:'anthropic',name:'Anthropic · Claude',description:'Conversations, reference analysis and writing.',url:'https://platform.claude.com/settings/keys',placeholder:'Exact Claude model ID'}, {id:'higgsfield',name:'Higgsfield',description:'Image and video API credentials. Media generation controls are not part of chat.',url:'https://open.higgsfield.ai/api-keys'}];
export default function AIConnections({client}){
 const [providers,setProviders]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[selected,setSelected]=useState(null),[key,setKey]=useState(''),[model,setModel]=useState('');const lock=useRef(false);
 async function api(action,data={}){const {data:s}=await client.auth.getSession();if(!s.session)throw Error('Sign in again.');const r=await fetch('/api/connections/'+action,{method:action==='status'?'GET':'POST',headers:{Authorization:'Bearer '+s.session.access_token,...(action!=='status'?{'Content-Type':'application/json'}:{})},...(action!=='status'?{body:JSON.stringify(data)}:{})});const value=await r.json();if(!r.ok)throw Error(value.error||'Connection action failed.');return value;}
 async function run(work){if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{await work();}catch(e){setError(e.message);}finally{lock.current=false;setBusy(false);}}
 useEffect(()=>{if(!client)return;let active=true;api('status').then(r=>{if(active)setProviders(r.providers);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[client]);
 const status=id=>providers.find(p=>p.provider===id);
 function edit(def){setSelected(def);setModel(status(def.id)?.model||'');setKey('');setError('');}
 const close=()=>{if(busy)return;setKey('');setSelected(null);};
 return <Card className="panel studio-panel ai-connections"><div className="section-head"><div><h2>AI connections</h2><p>Chat, drafting and automation</p></div><Button variant="outline" disabled={!client||busy} onClick={()=>run(async()=>setProviders((await api('status')).providers))}>Refresh</Button></div>{!client&&<Feedback tone="info">Sign in to the cloud workspace to save private API connections.</Feedback>}{error&&!selected&&<Feedback tone="error">{error}{error.includes('migration')&&<a href="https://github.com/ProductDesigner-Ath/Creative-OS/blob/0f5f5d7feb6d3408a45903a469c18f6eeba0380b/supabase/setup/ai_assistant.sql" target="_blank" rel="noreferrer">Open database setup SQL ↗</a>}</Feedback>}{notice&&<Feedback tone="success">{notice}</Feedback>}<section className="provider-block" aria-label="API providers">
   <h3>API providers</h3>
   <p>API usage is billed separately from your chat plan.</p>
   {[...definitions].sort((a,b)=>Number(!!status(b.id)?.connected)-Number(!!status(a.id)?.connected)).map(def=>{
    const p=status(def.id);
    return <details key={def.id} className="provider-item">
     <summary>
      <span className="provider-name">{def.name}
       <small>{p?.model || (def.id==='higgsfield'?'Image and video tools':def.id==='openai'?'Chat and project planning':'Chat and email drafts')}</small>
      </span>
      <span className="provider-state" data-connected={!!p?.connected}>
       {p?.connected?(p.source==='subscription'?'Your subscription':p.source==='environment'?'Server configured':'Key verified'):client&&!providers.length?'Status unavailable':'Not connected'}
      </span>
      <span className="provider-toggle">{p?.connected?'Manage':'Set up'} <span aria-hidden="true">⌄</span></span>
     </summary>
     <div className="provider-settings">
      <p>{def.description}</p>
      {p?.checkedAt&&<p>Last verified {new Date(p.checkedAt).toLocaleString()}</p>}
      {p?.source==='environment'&&<p>Removing a saved key restores the server configuration.</p>}{p?.source==='subscription'&&<p>Runs on your own plan through the Creative OS helper on your computer. AI pauses while the helper is off.</p>}
      <div className="provider-actions">
       <Button variant="outline" disabled={!client||busy} onClick={()=>edit(def)}>{p?.source==='account'?'Replace API key':p?.source==='subscription'?'Switch to API key':'Connect API key'}</Button>{p?.connected&&<Button variant="ghost" disabled={busy} onClick={()=>run(async()=>{const result=await api('check',{provider:def.id});setNotice(result.message);})}>Check connection</Button>}{p?.subscriptionAvailable&&p?.source!=='subscription'&&<Button variant="outline" disabled={!client||busy} onClick={()=>run(async()=>{setProviders((await api('connect',{provider:def.id,subscription:true,revision:p.revision})).providers);setNotice('Now using your own '+(def.id==='openai'?'ChatGPT':'Claude')+' plan. Keep the Creative OS helper running on your computer.');})}>Use my {def.id==='openai'?'ChatGPT':'Claude'} plan</Button>}{['account','subscription'].includes(p?.source)&&<Button variant="ghost" disabled={busy} onClick={()=>{if(window.confirm('Remove the saved '+def.name+' connection? Existing conversations stay saved. Server configuration, if present, will still apply.'))run(async()=>{setProviders((await api('disconnect',{provider:def.id,revision:p.revision})).providers);setNotice('Saved connection removed.');});}}>Remove key</Button>}<a href={def.url} target="_blank" rel="noreferrer">Get API key ↗</a>
      </div>
     </div>
    </details>
   })}
  </section>
  <section className="personal-chats">
   <div><h3>Personal subscriptions</h3>
    <p>Open your personal chat in a new tab.</p>
   </div>
   <div className="provider-actions">
    <Button asChild variant="outline"><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Open ChatGPT ↗</a></Button>
    <Button asChild variant="outline"><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Open Claude ↗</a></Button>
   </div>
  </section><Dialog open={!!selected} onOpenChange={value=>{if(!value)close();}}><DialogContent onInteractOutside={e=>{if(busy)e.preventDefault();}} onEscapeKeyDown={e=>{if(busy)e.preventDefault();}}><DialogHeader><DialogTitle>Connect {selected?.name}</DialogTitle><DialogDescription>{selected?.id==='higgsfield'?'Paste the complete API key copied from open.higgsfield.ai as-is. Verification requests an upload URL; it does not generate media.':'Paste your API key and the exact model ID. Verification checks model access without generating a response.'}</DialogDescription></DialogHeader><form className="ai-key-form" onSubmit={e=>{e.preventDefault();run(async()=>{const result=await api('connect',{provider:selected.id,apiKey:key,model,revision:status(selected.id)?.revision||0});setProviders(result.providers);setKey('');setSelected(null);setNotice('API key verified and saved securely.');});}}><Label htmlFor="provider-api-key">API key</Label><Input id="provider-api-key" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} value={key} disabled={busy} required onChange={e=>setKey(e.target.value)}/>{selected?.id!=='higgsfield'&&<><Label htmlFor="provider-model">Model ID</Label><Input id="provider-model" value={model} disabled={busy} required placeholder={selected?.placeholder} maxLength={128} onChange={e=>setModel(e.target.value)}/></>}{error&&<Feedback tone="error">{error}</Feedback>}<div className="actions"><Button variant="outline" type="button" disabled={busy} onClick={close}>Cancel</Button><Button type="submit" disabled={busy||!key}>{busy?'Verifying…':'Verify and save'}</Button></div></form></DialogContent></Dialog></Card>;
}
