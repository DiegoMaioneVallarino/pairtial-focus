import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {dependencyInventory,runCheck} from '../scripts/build-health.mjs';
const dir=mkdtempSync(path.join(tmpdir(),'glass-health-'));
try{
 const put=(p,v)=>writeFileSync(path.join(dir,p),JSON.stringify(v));
 put('package.json',{dependencies:{a:'^1.0.0',b:'2',c:'3',d:'4'}});put('package-lock.json',{packages:{'node_modules/a':{version:'1.2.0'},'node_modules/b':{version:'2.0.0'},'node_modules/c':{version:'3.0.0'}}});
 for(const [n,v] of [['a','1.2.0'],['b','1.0.0']]){mkdirSync(path.join(dir,'node_modules',n),{recursive:true});put('node_modules/'+n+'/package.json',{version:v});}
 assert.deepEqual(dependencyInventory(dir).map(d=>d.state),['matches-lock','mismatch','missing','unlocked']);
 assert.equal(runCheck('ok',process.execPath,['-e','process.exit(0)'],dir).state,'passed');
 assert.equal(runCheck('fail',process.execPath,['-e','process.exit(7)'],dir).exitCode,7);
 assert.equal(runCheck('timeout',process.execPath,['-e','setTimeout(()=>{},5000)'],dir,100).state,'failed');
 console.log('PASS lock inventory, exit status and timeout');
}finally{rmSync(dir,{recursive:true,force:true});}
