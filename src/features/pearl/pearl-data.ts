import { getWeekDates,toLocalDateKey } from '../calendar/calendar.utils';
export interface GitCommit { hash:string; date:string; subject:string }
/** Accept git log --format="%H|%aI|%s"; reject malformed records, deduplicate by hash. */
export function parseGitLog(text:string):GitCommit[]{
 const commits=new Map<string,GitCommit>();
 for(const line of text.split(/\r?\n/).filter(x=>x.trim())){
  const [hash,date,...subject]=line.split('|');
  if(!/^[0-9a-f]{40,64}$/i.test(hash)||!date||!Number.isFinite(Date.parse(date))||!subject.length) throw new Error('Formato de Git inválido. Usa git log --format="%H|%aI|%s"');
  commits.set(hash,{hash,date:new Date(date).toISOString(),subject:subject.join('|')});
 } return [...commits.values()].sort((a,b)=>b.date.localeCompare(a.date));
}
export function inCurrentWeek(date:string,now=new Date()){return getWeekDates(now).includes(toLocalDateKey(new Date(date)));}
