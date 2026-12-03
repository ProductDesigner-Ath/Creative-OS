import {verifyFigma,verifyBlender,installedDesktop,afterEffectsRunning} from './desktop.mjs';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir} from './dispatch.mjs';
import {createBridge} from './server.mjs';
import {command} from './client.mjs';
import {launchSpec} from './launch.mjs';

let starting;
async function ensureBridge(install) {
  const file=join(stateDir,'token');
  if(install){
    await mkdir(stateDir,{recursive:true});
    try { await writeFile(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600}); }
    catch(error){ if(error.code!=='EEXIST') throw error; }
  }
  const token=(await readFile(file,'utf8')).trim();
  if(!/^[a-f0-9]{64}$/.test(token)) throw Error('Invalid local bridge token.');
  const health=()=>fetch('http://127.0.0.1:47831/health',{
    headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(3000)
  });
  let response;
  try { response=await health(); }
  catch(error){
    if(!install || error.cause?.code!=='ECONNREFUSED') throw error;
    const server=createBridge({token});
    await new Promise((resolve,reject)=>{
      server.once('error',reject);
      server.listen(47831,'127.0.0.1',resolve);
    });
    response=await health();
  }
  if(!response.ok || (await response.json()).service!=='creative-os') throw Error('Check the bridge token and port 47831.');
}

async function verifyAfterEffects(){
  const spec=launchSpec('');
  const mac=process.platform==='darwin';
  try { await access(mac?spec.args.at(-1):spec.executable); }
  catch { return {state:'Manual step',detail:'Install After Effects or set '+(mac?'AE_APP to the .app':'AE_EXE to AfterFX.exe')+' before starting the companion. Then retry Install Bridge.'}; }
  const id=randomUUID();
  const reply=await command('project.listCompositions',{},id);
  if(reply.requestId===id && reply.success && !reply.replayed && Array.isArray(reply.result?.compositions) && reply.result.compositionCount===reply.result.compositions.length){
    return {state:'Connected',detail:'After Effects returned '+reply.result.compositionCount+' compositions.'};
  }
  return {state:'Manual step',detail:(reply.error?.message||'No matching response.')+' Open After Effects, dismiss dialogs and enable “Allow Scripts to Write Files and Access Network” in Scripting & Expressions.'+(mac?' Allow Automation access to After Effects in System Settings → Privacy & Security.':'')+' Then test again.'};
}

async function installed(app){
  try {
    await access(join(stateDir,'token'));
    if(app!=='after-effects') return installedDesktop(app);
    const spec=launchSpec('');
    await access(process.platform==='darwin'?spec.args.at(-1):spec.executable);
    return true;
  } catch { return false; }
}

const checks=new Map();
export async function verifyDesktop(app,action){
  if(checks.has(app)) return checks.get(app);
  const pending=check(app,action).finally(()=>checks.delete(app));
  checks.set(app,pending);
  return pending;
}

async function check(app,action){
  const ready=await installed(app);
  if(action==='status' && !ready) return {installed:false,state:'Needs setup'};
  try {
    const result=await probe(app,action==='install' || ready);
    return {...result,installed:await installed(app)};
  } catch(error){
    return {state:'Failed',installed:await installed(app),detail:error.message};
  }
}

async function probe(app,install){
  try {
    starting??=ensureBridge(install).finally(()=>{starting=undefined;});
    await starting;
  } catch(error){
    return {state:'Failed',detail:'Bridge unavailable. Retry Install Bridge. '+error.message};
  }
  if(app==='figma') return verifyFigma();
  if(app==='blender') return verifyBlender();
  if(app==='after-effects'){
    if(!await afterEffectsRunning()) return {state:'Disconnected',detail:'Open After Effects and select Test connection.'};
    return verifyAfterEffects();
  }
  throw Error('Unknown adapter');
}
