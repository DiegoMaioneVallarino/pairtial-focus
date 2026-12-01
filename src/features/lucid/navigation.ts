export const creativeSpaces = [
 {id:'studio',path:'/',label:'Studio',description:'Tu centro creativo'},
 {id:'projects',path:'/projects',label:'Projects',description:'Tus aplicaciones'},
 {id:'playground',path:'/playground',label:'Playground',description:'Experimenta y prueba'},
 {id:'gallery',path:'/gallery',label:'Gallery',description:'Explora tus builds'},
 {id:'library',path:'/library',label:'Library',description:'Recursos reutilizables'},
] as const;
export const developerSpaces = [
 {label:'Contexto',tab:'docs'}, {label:'Requisitos',tab:'requirements'}, {label:'Capacidades',tab:'capabilities'}, {label:'Cobertura',tab:'coverage'}, {label:'Archivos',tab:'files'}, {label:'Pruebas',tab:'tests'}, {label:'Git y evidencias',tab:'git'}, {label:'Eventos',tab:'events'}, {label:'Sense',tab:'sense'}, {label:'Tareas del proyecto',tab:'tasks'},
] as const;
export function projectDestination(id:string,tab:string){return `/projects/${encodeURIComponent(id)}?tab=${encodeURIComponent(tab)}`;}
