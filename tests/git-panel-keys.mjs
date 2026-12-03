import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
test('Git panels use independent stable keys for the same repository',()=>{
 const source=readFileSync('src/features/development/GitIntegration.tsx','utf8');
 for(const [name,prefix] of [['GitSetup','setup'],['GitRemote','remote'],['GitOperations','operations']]){
  assert.equal((source.match(new RegExp(`<${name}\\b`,'g'))??[]).length,1);
  assert.ok(source.includes('<'+name+' key={`'+prefix+':${handle}`}'));
 }
});
