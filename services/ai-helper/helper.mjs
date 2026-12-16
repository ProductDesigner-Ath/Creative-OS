// Creative OS helper: takes AI requests from Creative OS and answers them with Claude Code or Codex,
// signed in to your own Claude or ChatGPT plan. Run: npm run ai-helper (see README.md).
import {spawn} from 'node:child_process';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const win=process.platform==='win32';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// Several turns become one prompt; each turn is labelled with its role.
export function claudeBlocks(messages){
 const one=messages.length===1;
 return messages.flatMap(m=>[...(one?[]:[{type:'text',text:`[${m.role}]`}]),...(typeof m.content==='string'?[{type:'text',text:m.content}]:m.content)]);
}
export function claudeArgs({system,schema},model){
 return ['-p','--input-format','stream-json','--output-format','stream-json','--verbose','--system-prompt',system,'--json-schema',JSON.stringify(schema),
  '--tools','','--strict-mcp-config','--no-session-persistence',...(model?['--model',model]:[])];
}
export function claudeResult(stdout){
 const result=stdout.split('\n').map(l=>{try{return JSON.parse(l);}catch{return null;}}).filter(e=>e?.type==='result').pop();
 if(!result)throw Error('Claude Code returned no result.');
 if(result.is_error||result.structured_output===undefined)throw Error(String(result.result||result.subtype||'Claude Code failed.').slice(0,300));
 return result.structured_output;
}

function run(bin,args,{input,cwd,timeoutMs}){
 return new Promise((resolve,reject)=>{
  const child=spawn(bin,args,{cwd,windowsHide:true,stdio:['pipe','pipe','pipe']});let out='',err='';
  const timer=setTimeout(()=>child.kill(),timeoutMs);
  child.stdout.on('data',d=>out+=d);child.stderr.on('data',d=>err+=d);
  child.on('error',e=>{clearTimeout(timer);reject(Error(e.code==='ENOENT'?`${bin} is not installed or not on PATH.`:e.message));});
  child.on('close',code=>{clearTimeout(timer);code===0?resolve(out):reject(Error((err||out).trim().slice(-300)||`${bin} exited with ${code}.`));});
  child.stdin.end(input);
 });
}

async function askClaude(request,cfg,cwd){
 const input=JSON.stringify({type:'user',message:{role:'user',content:claudeBlocks(request.messages)}})+'\n';
 return claudeResult(await run(cfg.claudeBin,claudeArgs(request,cfg.model),{input,cwd,timeoutMs:cfg.timeoutMs}));
}

async function askCodex(request,cfg,cwd){
 const images=[],text=[`Instructions:\n${request.system}`];
 for(const m of request.messages){
  text.push(`[${m.role}]`);
  for(const b of typeof m.content==='string'?[{type:'text',text:m.content}]:m.content){
   if(b.type==='text')text.push(b.text);
   else if(b.type==='image'){const file=join(cwd,`image-${images.length}.${b.source.media_type.split('/')[1]}`);await writeFile(file,Buffer.from(b.source.data,'base64'));images.push('-i',file);}
   else text.push('[An attached document was left out: ChatGPT through Codex cannot read it.]');
  }
 }
 const schemaFile=join(cwd,'schema.json'),outFile=join(cwd,'out.json');await writeFile(schemaFile,JSON.stringify(request.schema));
 await run(cfg.codexBin,['exec','--skip-git-repo-check','--ephemeral','--sandbox','read-only','--output-schema',schemaFile,'-o',outFile,...(cfg.model?['-m',cfg.model]:[]),...images,'-'],{input:text.join('\n\n'),cwd,timeoutMs:cfg.timeoutMs});
 return JSON.parse(await readFile(outFile,'utf8'));
}

export async function answer(request,cfg){
 const cwd=await mkdtemp(join(tmpdir(),'creative-os-ai-'));
 try{return await ((request.engine||cfg.engine)==='codex'?askCodex:askClaude)(request,cfg,cwd);}finally{await rm(cwd,{recursive:true,force:true});}
}

export function config(env=process.env){
 const url=(env.CREATIVE_OS_URL||'').replace(/\/+$/,''),token=env.AI_HELPER_TOKEN||'',engine=env.AI_ENGINE||'claude';// engine is only the default: each request names claude or codex
 if(!/^https?:\/\//.test(url)||token.length<32||!['claude','codex'].includes(engine))throw Error('Set CREATIVE_OS_URL, AI_HELPER_TOKEN (32+ characters, the same as on Vercel) and AI_ENGINE=claude or codex.');
 return {url,token,engine,model:env.AI_MODEL||'',timeoutMs:140000,claudeBin:env.CLAUDE_BIN||(win?'claude.exe':'claude'),codexBin:env.CODEX_BIN||(win?'codex.exe':'codex')};
}

async function call(cfg,action,body){
 const r=await fetch(`${cfg.url}/api/helper/${action}`,{method:'POST',headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify(body||{}),signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error(`Creative OS answered ${r.status} on ${action}${r.status===401?': AI_HELPER_TOKEN does not match the server.':'.'}`);
 return r.json();
}

export async function main(cfg=config()){
 console.log(`Creative OS helper: answering ${cfg.url} with Claude Code (Claude plan) and Codex (ChatGPT plan). Press Ctrl+C to stop.`);
 let wait=2000;
 for(;;){
  try{
   const {job}=await call(cfg,'claim');wait=2000;
   if(!job){await sleep(2000);continue;}
   const started=Date.now();
   try{await call(cfg,'complete',{id:job.id,result:await answer(job.request,cfg)});console.log(`Answered a request in ${Math.round((Date.now()-started)/1000)}s.`);}
   catch(e){console.error('Request failed:',e.message);await call(cfg,'complete',{id:job.id,error:e.message});}
  }catch(e){console.error(e.message);await sleep(wait);wait=Math.min(wait*2,60000);}
 }
}

if(import.meta.url===pathToFileURL(process.argv[1]||'').href)main().catch(e=>{console.error(e.message);process.exit(1);});
