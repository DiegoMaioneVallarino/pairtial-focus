import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const files=(await readdir(new URL('./',import.meta.url))).filter(f=>/\.(cjs|mjs)$/.test(f)&&!f.endsWith('-browser.cjs')&&f!=='run-suites.mjs').sort();
let passed=0,failed=0;
for(const f of files){const r=spawnSync(process.execPath,[path.join('tests',f)],{stdio:'inherit',timeout:180000});if(r.status===0)passed++;else {failed++;console.error('FAIL SUITE',f,r.error?.message??r.status);}}
console.log(`Suites: ${passed}/${files.length} passed, ${failed} failed`);if(failed)process.exitCode=1;
