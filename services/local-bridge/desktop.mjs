import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';

const manual=detail=>({state:'Manual step',detail});
const run=promisify(execFile);

function figmaModules(){
  if(process.env.FIGMA_RUNTIME) return join(process.env.FIGMA_RUNTIME,'node_modules');
  const config=join(homedir(),'.codex','config.toml');
  if(existsSync(config)){
    const section=readFileSync(config,'utf8').split('[mcp_servers.figma-console]')[1]?.split(/\n\[/)[0];
    const entry=section?.match(/args\s*=\s*\[\s*"([^"]+\/figma-console-mcp\/dist\/local.js)"/)?.[1];
    if(entry && existsSync(entry)) return dirname(dirname(dirname(entry)));
  }
  return join(homedir(),'.figma-console-mcp','node_modules');
}

let connecting;
async function startFigma(modules){
  const sdk=join(modules,'@modelcontextprotocol/sdk/dist/esm/client');
  const {Client}=await import(pathToFileURL(join(sdk,'index.js')));
  const {StdioClientTransport}=await import(pathToFileURL(join(sdk,'stdio.js')));
  const client=new Client({name:'creative-os',version:'1.0.0'});
  client.onclose=()=>{connecting=undefined;};
  await client.connect(new StdioClientTransport({
    command:process.execPath,args:[join(modules,'figma-console-mcp/dist/local.js')],
    env:{FIGMA_WS_HOST:'127.0.0.1',FIGMA_WS_PORT:'9223'},stderr:'ignore'
  }));
  return client;
}

export async function verifyFigma(){
  const modules=figmaModules();
  const plugin=join(homedir(),'Figma-Plugins','figma-desktop-bridge','manifest.json');
  const manifest=existsSync(plugin)?plugin:join(modules,'figma-console-mcp/figma-desktop-bridge/manifest.json');
  if(!existsSync(join(modules,'figma-console-mcp/dist/local.js')) || !existsSync(join(modules,'@modelcontextprotocol/sdk'))){
    return manual('Set FIGMA_RUNTIME to the folder containing the MCP node_modules or run npm install --prefix .figma-console-mcp figma-console-mcp@1.40.9 @modelcontextprotocol/sdk@1.30.0 in your home directory. Then retry Install Bridge.');
  }
  connecting??=startFigma(modules).catch(error=>{connecting=undefined;throw error;});
  const client=await connecting;
  const reply=await client.callTool({name:'figma_get_status',arguments:{probe:true}});
  if(reply.isError) throw Error('Figma MCP status failed. Restart the companion and retry.');
  const status=JSON.parse(reply.content[0].text);
  if(status.setup?.probeResult?.success===true){
    return {state:'Connected',detail:'Figma Desktop Bridge returned file information.'};
  }
  return manual('Open a design file in Figma Desktop. Under Plugins → Development, run Figma Desktop Bridge. If missing, choose Import plugin from manifest and select '+manifest+'. Keep the plugin open, wait three seconds and select Test connection.');
}

function blenderPath(){
  const paths=[process.env.BLENDER_EXE,'/Applications/Blender.app/Contents/MacOS/Blender',
    join(homedir(),'Applications/Blender.app/Contents/MacOS/Blender')];
  if(process.platform==='win32'){
    const root=join(process.env.ProgramFiles || 'C:\\Program Files','Blender Foundation');
    if(existsSync(root)) for(const dir of readdirSync(root).sort().reverse()) paths.push(join(root,dir,'blender.exe'));
  }
  return paths.find(file=>file && existsSync(file)) || 'blender';
}

export async function installedDesktop(app){
  if(app==='figma'){
    const modules=figmaModules();
    return existsSync(join(modules,'figma-console-mcp/dist/local.js')) && existsSync(join(modules,'@modelcontextprotocol/sdk'));
  }
  if(blenderPath()!=='blender') return true;
  try {
    await run(process.platform==='win32'?'where':'which',['blender']);
    return true;
  } catch { return false; }
}

export async function afterEffectsRunning(){
  try {
    if(process.platform==='darwin'){
      await run('/usr/bin/pgrep',['-x','After Effects']);
      return true;
    }
    const {stdout}=await run('tasklist',['/FI','IMAGENAME eq AfterFX.exe']);
    return /AfterFX\.exe/i.test(stdout);
  } catch { return false; }
}

export async function verifyBlender(){
  const executable=blenderPath();
  try {
    const {stdout}=await run(executable,['--background','--factory-startup','--disable-autoexec','--python-expr',
      'import bpy; print("CREATIVE_BLENDER_VERSION=" + bpy.app.version_string)'],{timeout:25000});
    const version=stdout.match(/^CREATIVE_BLENDER_VERSION=(\d+\.\d+[^\r\n]*)/m);
    if(!version) throw Error('Blender did not return its Python API version.');
    return {state:'Connected',detail:'Blender '+version[1]+' responded in a separate background process.'};
  } catch(error){
    if(error.code!=='ENOENT') throw error;
    return manual('Install Blender or set BLENDER_EXE to the full executable path and restart the companion. On macOS use Blender.app/Contents/MacOS/Blender. Then retry Install Bridge.');
  }
}
