import test from 'node:test';
import assert from 'node:assert/strict';
import {launchSpec} from '../services/local-bridge/launch.mjs';
test('macOS sends the generated file as a literal argument to local Apple Events',()=>{
 const file='/tmp/space " and $()/command.jsx';
 const spec=launchSpec(file,{platform:'darwin',env:{AE_APP:'/Applications/AE.app'}});
 assert.equal(spec.executable,'/usr/bin/osascript');
 assert.deepEqual(spec.args.slice(-2),[file,'/Applications/AE.app']);
 assert.ok(spec.args[1].includes('«event miscdosc» scriptText'));
 assert.ok(!spec.args[1].includes(file));
});
test('Windows retains AfterFX -r dispatch and override',()=>{
 assert.deepEqual(launchSpec('C:\\test.jsx',{platform:'win32',env:{AE_EXE:'C:\\AE.exe'}}),{executable:'C:\\AE.exe',args:['-r','C:\\test.jsx']});
});
test('unsupported platforms fail closed',()=>assert.throws(()=>launchSpec('/tmp/x',{platform:'linux',env:{}}),/supports macOS and Windows/));
