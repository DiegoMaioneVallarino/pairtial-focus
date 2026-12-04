/** Visual catalog. Session-only drafting is supported; durable persistence arrives later. */
export const dnaDocuments = [
 {id:'features',title:'N-Feature List',file:'n-feature-list.md',question:'¿Qué debe hacer?',description:'Funciones, capacidades y criterios de aceptación.',topics:['Características y subfunciones','Comportamientos esperados','Criterios de aceptación'],tone:'#9578c5'},
 {id:'architecture',title:'Architecture',file:'arch.md',question:'¿Cómo debe construirse?',description:'Arquitectura, stack y principios funcionales.',topics:['Stack y lenguajes','Responsabilidades y comunicación','Paradigmas e idiomas de interfaz'],tone:'#7598c7'},
 {id:'visual',title:'Visual Alignments',file:'visual-alignments.md',question:'¿Cómo debe sentirse?',description:'Identidad visual, interacción y sensación kinestésica.',topics:['Materiales y geometría','Gestos y respuesta','Restricciones visuales aprobadas'],tone:'#bb85b3'},
 {id:'files',title:'File List',file:'file-list.md',question:'¿Dónde vive cada pieza?',description:'Árbol de archivos y responsabilidades previstas.',topics:['Rutas y carpetas','Responsabilidades de archivos','Estructura diseñada frente a real'],tone:'#b99a65'},
 {id:'roadmap',title:'Build Roadmap',file:'build-roadmap.md',question:'¿En qué orden avanza?',description:'Capítulos, builds y dependencias del desarrollo.',topics:['Capítulos de implementación','Dependencias','Objetivos por build'],tone:'#cf946d'},
 {id:'checklist',title:'Checklist Log',file:'checklist-log.md',question:'¿Qué hemos comprobado?',description:'Cumplimiento, evidencias y contratos por build.',topics:['Features y lineamientos comprobados','Archivos y capítulos completados','Evidencias y aceptación humana'],tone:'#78a994'},
] as const;
export type DnaDocumentId=typeof dnaDocuments[number]['id'];
export function readDnaDocument(value:string|null){return dnaDocuments.find(d=>d.id===value);}
