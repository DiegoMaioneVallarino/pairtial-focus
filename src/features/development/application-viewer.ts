import type {CommandJob} from './local-agent';
import {previewUrls} from './user-test';
export function runningApplication(jobs:CommandJob[],handle:string){return jobs.find(j=>j.rootId===handle.replace(/^agent:/,'')&&j.commandId==='user-test'&&j.state==='running');}
export function applicationUrls(job?:CommandJob){return job?.state==='running'&&job.commandId==='user-test'?previewUrls(job.output):[];}
export function fullViewport(rect:{x:number;y:number;width:number;height:number},width:number,height:number,visible:boolean){return visible&&rect.width>0&&rect.height>0&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width&&rect.y+rect.height<=height?rect:{x:0,y:0,width:0,height:0};}
