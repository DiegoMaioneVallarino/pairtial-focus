import type {CommandJob} from './local-agent';
import {previewUrls} from './user-test';
export function runningApplication(jobs:CommandJob[],handle:string){return jobs.find(j=>j.rootId===handle.replace(/^agent:/,'')&&['user-test','native-dev','native-install','native-terminal'].includes(j.commandId)&&j.state==='running');}
export function applicationUrls(job?:CommandJob){if(job?.state!=='running'||!['user-test','native-dev'].includes(job.commandId)||job.stopReason)return [];if(job.mode==='server')return job.readiness==='ready'&&Number.isInteger(job.serverPort)&&job.serverPort!>=1024&&job.serverPort!<=65535?[`http://127.0.0.1:${job.serverPort}/`]:[];return previewUrls(job.output);}
export function fullViewport(rect:{x:number;y:number;width:number;height:number},width:number,height:number,visible:boolean){return visible&&rect.width>0&&rect.height>0&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=height?rect:{x:0,y:0,width:0,height:0};}
