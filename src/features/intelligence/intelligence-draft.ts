// Visual foundation only: no network, secret fields, storage or provider SDKs.
export const providers = [
  {id:'openai',name:'OpenAI',description:'Modelos de lenguaje y visión',mark:'O'},
  {id:'anthropic',name:'Anthropic',description:'Comprensión y razonamiento',mark:'A'},
  {id:'gemini',name:'Gemini',description:'Modelos multimodales',mark:'G'},
  {id:'deepseek',name:'DeepSeek',description:'Modelos de razonamiento',mark:'D'},
  {id:'local',name:'Modelos locales',description:'Servidor de inferencia local',mark:'L'},
  {id:'custom',name:'API personalizada',description:'Proveedor configurable',mark:'+'},
] as const;
export type ProviderId=typeof providers[number]['id'];
export const operations=[
  {id:'dna',name:'Comprensión del ADN',description:'Interpretar las especificaciones'},
  {id:'build',name:'Análisis de builds',description:'Comprender las implementaciones'},
  {id:'visual',name:'Verificación visual',description:'Contrastar capturas y diseño'},
  {id:'contract',name:'Generación de contratos',description:'Organizar afirmaciones y evidencias'},
  {id:'commit',name:'Generación de commits',description:'Describir los cambios registrados'},
] as const;
export type OperationId=typeof operations[number]['id'];
export type ModelChoice={provider:ProviderId;model:string};
export type IntelligenceDraft={defaultModel:ModelChoice|null;overrides:Partial<Record<OperationId,ModelChoice>>};
export const emptyDraft=():IntelligenceDraft=>({defaultModel:null,overrides:{}});
export function modelChoice(provider:ProviderId,model:string):ModelChoice|null{
  const name=model.trim();
  if(!providers.some(p=>p.id===provider)||!name||name.length>120||!/^[a-zA-Z0-9][a-zA-Z0-9._:/@-]*$/.test(name)||/^(sk-|AIza|Bearer)/i.test(name))return null;
  return {provider,model:name};
}
export function assignModel(draft:IntelligenceDraft,target:OperationId|'default',choice:ModelChoice|null):IntelligenceDraft{
  if(target==='default')return {...draft,defaultModel:choice};
  if(!operations.some(o=>o.id===target))return draft;
  const overrides={...draft.overrides};if(choice)overrides[target]=choice;else delete overrides[target];return {...draft,overrides};
}
export function effectiveModel(draft:IntelligenceDraft,operation:OperationId){return draft.overrides[operation]??draft.defaultModel;}
