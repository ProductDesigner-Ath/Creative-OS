import Feedback from './Feedback.jsx';
import React,{useEffect,useRef,useState} from 'react';
import {createClient} from '@supabase/supabase-js';
import App from './App.jsx';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Card} from '@/components/ui/card';
import {cloudConfig,readWorkspace,writeWorkspace} from './cloud.mjs';
import './cloud.css';
const config=cloudConfig(import.meta.env,location.hostname);
const client=config.mode==='cloud'?createClient(config.url,config.key,{auth:{detectSessionInUrl:false}}):null;
function Frame({children}){return <main className="auth-screen">
  <div className="portal-art" aria-hidden="true"/>
  <span className="auth-brand">Creative OS</span>
  <div className="auth-form-column"><Card className="auth-panel">{children}</Card></div>
 </main>}
function exportPending(document){const url=URL.createObjectURL(new Blob([JSON.stringify(document,null,2)],{type:'application/json'}));const a=window.document.createElement('a');a.href=url;a.download='creative-os-unsaved-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function Workspace(){
 const [session,setSession]=useState(null),[checking,setChecking]=useState(true),[authError,setAuthError]=useState(''),[working,setWorking]=useState(false),[loaded,setLoaded]=useState(null),[loadError,setLoadError]=useState(''),[retryLoad,setRetryLoad]=useState(0),[saveState,setSaveState]=useState('idle'),[saveError,setSaveError]=useState('');
 const revision=useRef(0),pending=useRef(null),saving=useRef(false),activeUser=useRef(null);
 useEffect(()=>{document.documentElement.classList.add('dark');document.documentElement.dataset.theme='dark';if(!client)return;let active=true;const {data:{subscription}}=client.auth.onAuthStateChange((_event,s)=>{if(active){activeUser.current=s?.user.id||null;setSession(s);setChecking(false);}});client.auth.getSession().then(({data,error})=>{if(active){if(error)setAuthError(error.message);activeUser.current=data.session?.user.id||null;setSession(data.session);setChecking(false);}}).catch(()=>{if(active){setAuthError('Could not check your session. Refresh to retry.');setChecking(false);}});return()=>{active=false;subscription.unsubscribe();};},[]);
 const userId=session?.user.id;
 useEffect(()=>{setLoaded(null);setLoadError('');revision.current=0;pending.current=null;setSaveState('idle');if(!userId||!client)return;let active=true;readWorkspace(client,userId).then(row=>{if(active){revision.current=row.revision;setLoaded(row.document);}}).catch(e=>{if(active)setLoadError('Could not load your workspace. Check the connection and database migration. '+e.message);});return()=>{active=false;};},[userId,retryLoad]);
 useEffect(()=>{const warn=e=>{if(pending.current){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[]);
 async function signIn(e){e.preventDefault();setWorking(true);setAuthError('');const f=new FormData(e.currentTarget);try{const {error}=await client.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)throw error;}catch(e){setAuthError(/failed to fetch|load failed|networkerror/i.test(e.message)?'Cannot reach the sign-in service. Check your connection or ask the workspace owner to check the Supabase project.':e.message||'Could not sign in. Try again.');}finally{setWorking(false);}}
 async function signOut(){if(pending.current)return;setWorking(true);try{const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;}catch(e){setAuthError(e.message);}finally{setWorking(false);}}
 async function persist(document){if(saving.current)throw new Error('Another save is running.');const owner=userId;pending.current=document;saving.current=true;setSaveState('saving');setSaveError('');try{const next=await writeWorkspace(client,document,revision.current);if(activeUser.current!==owner)return;revision.current=next;pending.current=null;setSaveState('idle');}catch(e){if(activeUser.current===owner){setSaveState('error');setSaveError(e.message?.includes('workspace_conflict')?'Another device has saved a newer version. Export your unsaved backup, then reload and compare before restoring.':'Your changes are still in memory. Check your connection and retry. '+e.message);}throw e;}finally{saving.current=false;}}
 if(config.mode==='local')return <App/>;
 if(config.mode==='error')return <Frame><h1>Finish deployment setup</h1><Feedback tone="error">{config.message}</Feedback></Frame>;
 if(checking)return <Frame><p role="status">Checking your session…</p></Frame>;
 if(!session)return <Frame><h1>Sign in to your workspace</h1><p>Access your projects, leads and conversations.</p><form onSubmit={signIn}><Label htmlFor="login-email">Email</Label><Input id="login-email" name="email" type="email" autoComplete="username" required/><Label htmlFor="login-password">Password</Label><Input id="login-password" name="password" type="password" autoComplete="current-password" required/>{authError&&<Feedback tone="error">{authError}</Feedback>}<Button type="submit" disabled={working}>{working?'Signing in…':'Sign in'}</Button></form><p className="hint">Need access? Contact your workspace owner.</p></Frame>;
 if(!loaded)return <Frame><h1>Your workspace</h1>{loadError?<><Feedback tone="error">{loadError}</Feedback><Button onClick={()=>setRetryLoad(v=>v+1)}>Retry</Button></>:<p role="status">Loading your records…</p>}<Button variant="ghost" disabled={working} onClick={signOut}>Sign out</Button></Frame>;
 return <><div inert={saveState!=='idle'||working?true:undefined}><App key={userId} cloudData={loaded} onPersist={persist} gmailClient={client} accountEmail={session.user.email} onSignOut={signOut}/></div>{authError&&<div className="cloud-auth-error"><Feedback tone="error">{authError}</Feedback></div>}{saveState!=='idle'&&<div className="cloud-overlay"><Card className="auth-panel" role={saveState==='error'?'alert':'status'}><h2>{saveState==='saving'?'Saving changes…':'Changes have not been saved'}</h2>{saveState==='saving'?<p>Keep this tab open until saving finishes.</p>:<Feedback tone="error">{saveError}</Feedback>}{saveState==='error'&&<div className="cloud-actions"><Button onClick={()=>persist(pending.current).catch(()=>{})}>Retry save</Button><Button variant="outline" onClick={()=>exportPending(pending.current)}>Export unsaved backup</Button></div>}</Card></div>}</>;
}
