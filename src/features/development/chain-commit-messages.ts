/** Import commit descriptions only; never execute contents. */
export function parseCommitMessages(text:string,rows:readonly {version:string;snapshotId:string}[]):Record<string,string>{
 if(text.length>200000)throw Error('Archivo demasiado grande.');
 const data:unknown=JSON.parse(text);if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Se esperaba un objeto JSON por versión.');
 const entries=new Map(Object.entries(data));const result:Record<string,string>=Object.create(null);
 for(const row of rows){const value=entries.get(row.version);if(typeof value!=='string'||!value.trim()||value.length>1000||/[\x00-\x08\x0b-\x1f\x7f]/.test(value))throw Error('Mensaje inválido o ausente: '+row.version);result[row.snapshotId]=value.trim();entries.delete(row.version);}
 if(entries.size)throw Error('El archivo contiene versiones ajenas a esta cadena.');return result;
}
