import {Check} from './Intelligence.jsx';
import Feedback from './Feedback.jsx';
import React,{useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {Badge} from '@/components/ui/badge';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Mail,ShieldCheck} from 'lucide-react';
import {MAILBOXES} from '../model.mjs';

const results={token_invalid_client:'Google rejected the OAuth client credentials. Check that GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET come from the same Web client, then redeploy.',token_invalid_grant:'Google rejected the authorization code or PKCE proof. Start a fresh connection and complete it promptly.',token_redirect_uri_mismatch:'Google rejected the callback address. Register the exact production /api/gmail/callback URL for this Web client.',token_exchange_failed:'The server could not exchange Google authorization. The deployment owner can inspect the safe gmail_oauth_failed diagnostic in Vercel.',identity_failed:'The server could not verify the Google account identity. Contact the deployment owner.',storage_failed:'Google authorization succeeded, but encrypted token storage failed. Check the Gmail migration and server database access.',state_failed:'The connection state could not be read from the database. Start again or contact the deployment owner.',connected:'Gmail connected. Open Email workspace to review a saved draft.',cancelled:'Google connection was cancelled.',wrong_account:'Choose the outreach Google account shown on the mailbox card.',expired:'The connection attempt expired. Try connecting again.',invalid_state:'The connection could not be verified. Start again from this browser.',consent_required:'Google did not provide offline access. Try connecting again and approve the requested access.',permission_required:'Sending permission was not granted. Connect again to approve it.',failed:'The connection failed. Check the Google callback, Gmail API and server settings, then try again.'};
export default function Mailboxes({client}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(!!client),[busy,setBusy]=useState(''),[error,setError]=useState(''),[setup,setSetup]=useState(false),[disconnect,setDisconnect]=useState(null),[replyConsent,setReplyConsent]=useState(null);
 const [resultCode]=useState(()=>new URLSearchParams(location.search).get('gmail'));
 const message=results[resultCode]||'';
 const messageTone=resultCode==='connected'?'success':['cancelled','wrong_account','expired'].includes(resultCode)?'warning':'error';
 async function request(action,email,readReplies=false){
  const {data,error:authError}=await client.auth.getSession();
  if(authError||!data.session)throw new Error('Sign in again to manage Gmail.');
  const response=await fetch('/api/gmail/'+action,{method:action==='status'?'GET':'POST',headers:{Authorization:'Bearer '+data.session.access_token,...(action==='status'?{}:{'Content-Type':'application/json'})},...(action==='status'?{}:{body:JSON.stringify({email,readReplies})})});
  let body;try{body=await response.json();}catch{throw new Error('Gmail API is unavailable. Use the deployed Vercel app.');}
  if(!response.ok){setSetup(!!body.setupRequired);throw new Error(body.error||'Could not complete the Gmail action.');}
  return body;
 }
 async function load(){setLoading(true);setError('');try{setRows((await request('status')).connections);setSetup(false);}catch(e){setError(e.message);}finally{setLoading(false);}}
 useEffect(()=>{if(client)load();const u=new URL(location.href);if(u.searchParams.has('gmail')){u.searchParams.delete('gmail');history.replaceState(null,'',u.pathname+u.search+u.hash);}},[client]);
 async function act(action,email,readReplies=false){setBusy(email);setError('');try{const result=await request(action,email,readReplies);if(action==='start'){const u=new URL(result.url);if(u.origin!=='https://accounts.google.com')throw new Error('Invalid Google connection address.');location.assign(u.href);return;}setDisconnect(null);await load();}catch(e){setError(e.message);}finally{setBusy('');}}
 return <>
  {message&&<Feedback tone={messageTone}>{message}</Feedback>}
  {error&&!replyConsent&&!disconnect&&<Feedback tone="error" action={<Button variant="outline" disabled={loading||!!busy} onClick={load}>Retry</Button>}>{error}{setup&&' The deployment owner must finish the server environment and database setup.'}</Feedback>}
  {!client&&<Feedback tone="info">Sign in to the hosted Creative OS workspace to connect Gmail. Local preview does not connect accounts.</Feedback>}
  <Card className="panel settings-panel"><h2>Domain authentication</h2><small>Checks published SPF and DMARC records. DKIM and inbox placement require separate verification.</small><Check client={client} action="domain-health"/></Card>
  <div className="mailbox-grid">{MAILBOXES.map(email=>{const row=rows.find(r=>r.email===email);return <Card className="panel mailbox-card" key={email}>
   <span className="mail-icon"><Mail/></span><h2>{email.split('@')[1]}</h2><p>{email}</p>
   <div className="mail-detail"><span>Google authorization</span><Badge variant="secondary" className={row?'badge green':'badge neutral'}>{loading?'Checking…':row?'Connected':'Not connected'}</Badge></div>
   <div className="mail-detail"><span>Connection checked</span><span className="muted">{row?.checked_at?new Date(row.checked_at).toLocaleString():'Not checked'}</span></div>
   <div className="mail-detail"><span>Reply-check access</span><span>{row?.replyAccess?'Granted':'Not granted'}</span></div><div className="mail-detail"><span>Automatic sending</span><span className="muted">Managed in Email workspace</span></div>
   <div className="actions">{row?<><Button variant="outline" disabled={!!busy||loading} onClick={()=>act('check',email)}>{busy===email?'Working…':'Check connection'}</Button>{!row.replyAccess&&<Button variant="outline" disabled={!!busy||loading} onClick={()=>setReplyConsent(email)}>Enable reply checks</Button>}<Button variant="ghost" disabled={!!busy||loading} onClick={()=>setDisconnect(email)}>Disconnect</Button></>:<Button disabled={!client||loading||!!busy||setup} onClick={()=>act('start',email)}>{busy===email?'Opening Google…':'Connect Gmail'}</Button>}</div>
  </Card>})}</div>
  <Feedback tone="info"><strong>satavue.com stays excluded.</strong> Connect each outreach mailbox with its own Google login. Aliases do not create independent mailboxes.</Feedback>
  <Card className="panel settings-panel"><h2>What this connection allows</h2><p>Google will ask for your email identity and permission to send mail. Tokens are encrypted on the server. Manual sending is managed in Email workspace and requires a separate review. Reply checks are optional and request separate read-only permission. Scheduled sending requires them. No artificial warm-up conversations run. Connecting does not check SPF, DKIM, DMARC or inbox placement.</p><p>To remove Google’s authorization completely, also remove Creative OS in your Google Account’s third-party connections.</p></Card>
  <Dialog open={!!disconnect} onOpenChange={v=>{if(!v&&!busy)setDisconnect(null);}}><DialogContent><DialogHeader><DialogTitle>Disconnect Gmail?</DialogTitle><DialogDescription>This deletes Creative OS’s saved access for {disconnect}. Your emails and leads stay in place. Google’s authorization remains until you remove it in your Google Account.</DialogDescription></DialogHeader>{error&&<Feedback tone="error">{error}</Feedback>}<div className="actions"><Button variant="outline" disabled={!!busy} onClick={()=>setDisconnect(null)}>Cancel</Button><Button disabled={!!busy} onClick={()=>act('disconnect',disconnect)}>{busy?'Disconnecting…':'Disconnect mailbox'}</Button></div></DialogContent></Dialog>
 <Dialog open={!!replyConsent} onOpenChange={v=>{if(!v&&!busy)setReplyConsent(null);}}><DialogContent><DialogHeader><DialogTitle>Allow reply checks?</DialogTitle><DialogDescription>Google will request read-only access to {replyConsent}. The scheduler checks for replies and delivery reports for queued recipients before sending. Message bodies are not stored by these checks. You can decline at Google. Existing send-only access stays until a successful reconnection.</DialogDescription></DialogHeader>{error&&<Feedback tone="error">{error}</Feedback>}<div className="actions"><Button variant="outline" onClick={()=>setReplyConsent(null)}>Cancel</Button><Button disabled={!!busy} onClick={()=>act('start',replyConsent,true)}>Continue to Google</Button></div></DialogContent></Dialog>
 </>;
}
