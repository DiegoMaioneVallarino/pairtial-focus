import type {Goal,GoalStage} from './goals.types';
import type {Project} from '../projects/projects.types';
import type {Delivery,Workspace} from '../development/development.store';
import {versionKey} from '../development/version-history';

export type RoadmapBinding={projectId:string;version:string};
export type RoadmapWorkspace=Pick<Workspace,'deliveries'>;
export function uniqueGoalProject(goalId:string,projects:readonly Pick<Project,'id'|'goalId'>[]){const owners=projects.filter(p=>p.goalId===goalId);return owners.length===1?owners[0].id:undefined;}
const validDate=(value?:string|null):value is string=>!!value&&Number.isFinite(Date.parse(value));
/** Historical approval, not a fresh filesystem or runtime audit. */
export function approvedAt(d:Delivery):string|undefined{
 if(!validDate(d.appliedAt)||d.abandonedAt||d.checks.some(c=>c.status==='failed'))return;
 if(validDate(d.verifiedAt)&&Date.parse(d.verifiedAt)>=Date.parse(d.appliedAt)&&d.checks.length>0&&d.checks.every(c=>c.status==='passed'&&c.evidence.trim()))return d.verifiedAt;
 const job=d.automaticTests?.at(-1),session=d.userTests?.at(-1);
 if(!job||!session||job.state!=='passed'||!job.complete||!job.inventoryMatched||!job.summary?.success||job.summary.total<=0||job.summary.passed!==job.summary.total||session.state!=='approved'||!validDate(session.finishedAt)||session.jobId!==job.jobId||!job.inventoryFingerprint||session.fingerprint!==job.inventoryFingerprint)return;
 const receipt=d.releases?.find(r=>r.jobId===job.jobId&&r.sessionId===session.id&&r.fingerprint===session.fingerprint&&r.version===d.version&&r.total>0&&r.passed===r.total&&validDate(r.closedAt)&&Date.parse(r.closedAt)>=Date.parse(session.finishedAt!)&&!(d.testPlan?.runs??[]).some(run=>Date.parse(run.recordedAt)>Date.parse(r.closedAt)));
 return receipt?.closedAt;
}
export function roadmapDelivery(binding:RoadmapBinding,w?:RoadmapWorkspace){return w?.deliveries.filter(d=>versionKey(d.version)===versionKey(binding.version)&&validDate(d.appliedAt)).reverse().sort((a,b)=>Date.parse(b.appliedAt!)-Date.parse(a.appliedAt!)).at(0);}
export function resolveRoadmapStages(goal:Goal,projects:readonly Pick<Project,'id'|'goalId'>[],workspaces:Readonly<Record<string,RoadmapWorkspace>>):GoalStage[]{
 const owner=uniqueGoalProject(goal.id,projects);let blocked=false;const used=new Set<string>();
 return goal.stages.map(s=>{
  let completedAt=s.status==='completed'?s.completedAt:undefined;
  let completed=s.status==='completed';
  if(s.deliveryBinding){const b=s.deliveryBinding;const key=versionKey(b.version);const d=owner===b.projectId&&!used.has(key)?roadmapDelivery(b,workspaces[b.projectId]):undefined;used.add(key);completedAt=d?approvedAt(d):undefined;completed=!!completedAt;}
  const status=blocked?'locked':completed?'completed':'available';
  if(status!=='completed')blocked=true;
  return {...s,status,completedAt:status==='completed'?completedAt:undefined};
 });
}
export function validateRoadmapBinding(goal:Goal,projects:readonly Pick<Project,'id'|'goalId'>[],binding:RoadmapBinding,stageId?:string):RoadmapBinding{
 const version=binding.version.trim().normalize('NFC');
 if(uniqueGoalProject(goal.id,projects)!==binding.projectId)throw Error('El objetivo debe pertenecer exclusivamente a este proyecto.');
 if(!version||version.length>100||/[\u0000-\u001f\u007f]/.test(version))throw Error('Introduce una versión válida (máximo 100 caracteres).');
 if(goal.stages.some(s=>s.id!==stageId&&s.deliveryBinding&&versionKey(s.deliveryBinding.version)===versionKey(version)))throw Error('Esta versión ya está vinculada a otro hito.');
 return {projectId:binding.projectId,version};
}
