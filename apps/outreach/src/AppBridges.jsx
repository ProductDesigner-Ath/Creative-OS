import React,{useEffect,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';

import {Badge} from '@/components/ui/badge';

const apps=[
  ['after-effects','After Effects'],
  ['illustrator','Illustrator','The Windows COM adapter and setup script are missing from this checkout.'],
  ['figma','Figma'],
  ['blender','Blender'],
  ['photoshop','Photoshop','No Photoshop scripting adapter is included.'],
  ['indesign','InDesign','No InDesign COM adapter is included.'],
  ['premiere','Premiere Pro','No timeline adapter is included.']
];
const local=['127.0.0.1:47832','localhost:47832'].includes(location.host);
const target=new URLSearchParams(location.search).get('app');

const base=local?'':'http://127.0.0.1:47832';
const supported=apps.filter(([, ,missing])=>!missing);

export function useBridges(){
  const [session,setSession]=useState(null);
  const [results,setResults]=useState({});
  const [offline,setOffline]=useState(false);

  async function check(id,action,auth){
    const update=value=>setResults(old=>({...old,[id]:{...old[id],...value}}));
    update({state:action==='install'?'Installing':'Checking',detail:'Checking the bridge and waiting for the app…'});
    try {
      const response=await fetch(base+'/bridge/'+id+'/'+action,{
        method:'POST',headers:{Authorization:'Bearer '+auth.session},signal:AbortSignal.timeout(45000)
      });
      if(!response.ok) throw Error();
      const result=await response.json();
      update({detail:undefined,...result});
    } catch {
      update({state:'Disconnected',detail:'Check the local companion and try again.'});
    }
  }

  useEffect(()=>{
    let active=true;
    async function refresh(){
      try {
        const response=await fetch(base+'/bridge/session',{headers:{'X-Creative-OS':'setup'},signal:AbortSignal.timeout(5000)});
        const auth=await response.json();
        if(!active || !auth.session) return;
        setOffline(false);
        setSession(auth);
        await Promise.all(supported.map(([id])=>check(id,'status',auth)));
      } catch {
        if(active){setOffline(true);setSession(null);setResults({});}
      }
    }
    refresh();
    window.addEventListener('focus',refresh);
    return ()=>{active=false;window.removeEventListener('focus',refresh);};
  },[]);
  function run(id,action){
    if(!local && action==='install'){
      window.open(base+'/?view=bridges&app='+id+'#'+id,'_blank','noopener,noreferrer');
      return;
    }
    return check(id,action,session);
  }
  return {session,results,offline,run};
}

export default function AppBridges({bridges}){
  const {session,results,offline,run}=bridges;
  const unsupported=session && !['darwin','win32'].includes(session.platform);
  return <Card className="panel studio-panel">
    <div className="section-head"><div><h2>Application bridges</h2>
      <p>Open your desktop app first. Installation checks the connection without editing your files.</p>
      {offline && <p>Local companion offline. Start npm run outreach and return to this window.</p>}
      {!local && !session && <p>With Node 22+ in your local Creative OS checkout, run <code>npm run outreach:install</code>, <code>npm run outreach:build</code>, then <code>npm run outreach</code>. Keep the terminal open. Confirm installation and view results in the local window.</p>}
    </div>
</div>
    <div className="bridge-list" aria-live="polite">{apps.map(([id,name,missing])=>{
      const reason=missing || (id==='after-effects' && unsupported?'Requires macOS or Windows.':null);
      const result=results[id];
      const busy=['Checking','Installing'].includes(result?.state);
      const hint={
        'after-effects':'Uses built-in scripting on macOS and Windows.',
        figma:'Uses Figma Desktop Bridge with a design file open.',
        blender:'Checks the Blender Python API in a separate background process.'
      };
      return <div id={id} className="studio-status" key={id}>
        <span aria-hidden="true">{target===id?'→':''}</span>
        <div><strong>{name}</strong><p>{reason || result?.detail || (result?.state==='Manual step'?'Open the local App bridges page for setup instructions.':hint[id])}</p>
          {!reason && <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            {result?.installed?<Badge variant="secondary">Installed</Badge>:<Button size="sm" aria-label={'Install Bridge for '+name} disabled={busy || (local && !session)} onClick={()=>run(id,'install')}>Install Bridge</Button>}
            {session && <Button variant="outline" size="sm" aria-label={'Test connection for '+name} disabled={busy} onClick={()=>run(id,'test')}>Test connection</Button>}
          </div>}
        </div>
        <Badge variant="secondary" className={'badge '+(result?.state==='Connected'?'green':'neutral')}>{reason?'Unavailable':result?.state || (offline?'Offline':'Checking')}</Badge>
      </div>;
    })}</div>
  </Card>;
}
