import type {Delivery} from './development.store';
import {toLocalDateKey} from '../calendar/calendar.utils';
export type CalendarKind='received'|'applied'|'verified'|'published';
export type BuildCalendarEvent={deliveryId:string;version:string;intention:string;kind:CalendarKind;at:string;day:string};
export function buildCalendarEvents(deliveries:readonly Delivery[]):BuildCalendarEvent[]{
 const events:BuildCalendarEvent[]=[];const seen=new Set<string>();
 for(const d of deliveries){const add=(kind:CalendarKind,at?:string|null)=>{if(!at||!Number.isFinite(Date.parse(at)))return;const key=JSON.stringify([d.id,kind,new Date(at).toISOString()]);if(seen.has(key))return;seen.add(key);events.push({deliveryId:d.id,version:d.version,intention:d.intention,kind,at,day:toLocalDateKey(new Date(at))});};
 add('received',d.createdAt);add('applied',d.appliedAt);add('verified',d.verifiedAt);add('published',d.commitWorkflow?.receipt?.publication?.verifiedAt);add('published',d.chainGitReceipt?.publication?.verifiedAt);}
 return events.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.deliveryId.localeCompare(b.deliveryId));
}
export function monthCells(year:number,month:number){const offset=(new Date(year,month,1).getDay()+6)%7;const days=new Date(year,month+1,0).getDate();return Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const date=new Date(year,month,1+i-offset);return {day:toLocalDateKey(date),number:date.getDate(),outside:date.getMonth()!==month};});}
