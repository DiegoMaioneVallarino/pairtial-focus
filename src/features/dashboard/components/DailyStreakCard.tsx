import { Flame, Check } from 'lucide-react';
import { useLedgerEntries } from '../../ledger/ledger';
import { useDevelopmentStore } from '../../development/development.store';
import { useProjectsStore } from '../../projects/projects.store';
import {getWeekDates} from '../../calendar/calendar.utils';
import {useEffect,useState} from 'react';
import {developmentStreak} from '../development-progress';
import { PearlArt } from '../../pearl/PearlArt';
export function DailyStreakCard({projectId}:{projectId?:string}={}){const entries=useLedgerEntries();const work=useDevelopmentStore(s=>s.projects);const projects=useProjectsStore(s=>s.projects);const [,setNow]=useState(()=>Date.now());useEffect(()=>{const id=window.setInterval(()=>setNow(Date.now()),60000);return()=>window.clearInterval(id);},[]);const now=new Date();const {dates,count}=developmentStreak(entries,projects,work,projectId,now);return <section className="sf-card pf-streak"><PearlArt color="#ffad75" landscape="streak"/><header className="pf-panel-heading"><h3><Flame size={19}/> Racha de desarrollo</h3></header><strong className="pf-streak-value">{count} días</strong><p>Consecutivos con actividad</p><div className="pf-streak-days pt-pearl-streak">{getWeekDates(now).map((d,i)=><div key={d} className="pt-pearl-day"><small>{['L','M','X','J','V','S','D'][i]}</small><span className={`pt-pearl-day-button ${dates.has(d)?'done':''}`} title={d}>{dates.has(d)&&<Check size={13}/>}</span></div>)}</div></section>}
