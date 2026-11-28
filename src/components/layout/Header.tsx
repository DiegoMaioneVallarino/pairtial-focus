import { DemoControl } from '../../features/pearl/DemoControl';
import { useState } from 'react';
import { Bell,Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useProjectsStore } from '../../features/projects/projects.store';
import './Header.css';
export function Header(){const [query,setQuery]=useState('');const projects=useProjectsStore(s=>s.projects);return <header className="sf-header pf-header"><div className="sf-header-greeting"><small>{new Date().toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'long'})}</small><h1>Buen enfoque<span>.</span></h1><p>Continúa construyendo tu progreso.</p></div><div className="sf-header-actions"><DemoControl/><div className="pf-header-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar proyecto…" aria-label="Buscar proyecto"/>{query.trim()&&<div className="pf-search-results">{projects.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).slice(0,6).map(p=><Link key={p.id} to={`/projects/${p.id}`} onClick={()=>setQuery('')}>{p.name}</Link>)}{!projects.some(p=>p.name.toLowerCase().includes(query.toLowerCase()))&&<p>Sin resultados</p>}</div>}</div><Link className="sf-header-icon" aria-label="Recordatorios y agenda" to="/calendar"><Bell size={19}/></Link><div className="sf-avatar" title="Perfil local">PF</div></div></header>}
