import type { Workspace, Delivery } from './development.store';
import { contextCount, isContextReady } from './context-setup';
import { hasBaseline } from './workspace-policy';
export const workspaceTabs = ['overview','versions','docs','files','tests','tasks','git'] as const;
export type WorkspaceTab = typeof workspaceTabs[number];
export function readWorkspaceTab(value: string | null): WorkspaceTab {
 return workspaceTabs.find(tab=>tab===value)??'overview';
}
export function resolveDelivery(deliveries: readonly Delivery[], id?: string|null): Delivery|undefined {
 return deliveries.find(d=>d.id===id)??deliveries[deliveries.length-1];
}
export function deliveryState(d:Delivery): 'received'|'applied'|'failed'|'verified' {
 if(!d.appliedAt)return 'received';
 if(d.checks.some(c=>c.status==='failed'))return 'failed';
 return d.verifiedAt?'verified':'applied';
}
export function workspaceSummary(w: Workspace) {
 const latest=resolveDelivery(w.deliveries);
 const applied=[...w.deliveries].reverse().find(d=>!!d.appliedAt);
 const verified=[...w.deliveries].reverse().find(d=>deliveryState(d)==='verified');
 const pending=w.deliveries.find(d=>!d.appliedAt);
 const checks=latest?.checks??[];
 const contextBlocked=!!w.setup&&!isContextReady(w);
 const next:WorkspaceTab=contextBlocked?'docs':!hasBaseline(w)?'files':pending?'versions':latest&&deliveryState(latest)!=='verified'?'tests':'versions';
 return {latest,applied,verified,pending,checks,contextBlocked,next,documents:contextCount(w),baseline:hasBaseline(w),passed:checks.filter(c=>c.status==='passed').length,failed:checks.filter(c=>c.status==='failed').length};
}
