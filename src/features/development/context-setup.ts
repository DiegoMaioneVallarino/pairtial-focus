import { manualContent } from './context-format';
export const contextDocuments = [
  { key: 'specification', name: 'Especificaciones técnicas', file: 'TECHNICAL_SPECIFICATION.md', description: 'Qué debe construir el programa y cómo debe comportarse.' },
  { key: 'architecture', name: 'Arquitectura', file: 'ARCHITECTURE.md', description: 'Carpetas, rutas, módulos y responsabilidades.' },
  { key: 'master', name: 'Manual maestro', file: 'DEVELOPMENT_PROGRESS.md', description: 'Ruta de desarrollo, implementaciones y pruebas.' },
] as const;
export type ContextKey = typeof contextDocuments[number]['key'];
export type ContextTexts = Record<ContextKey, string>;
export interface ProjectSetup {
  origin: 'new' | 'existing';
  kind: 'web' | 'mobile' | 'desktop' | 'library' | 'game' | 'other';
  technologies: string[];
  reviewedAt: string | null;
  managed?: boolean;
}
export const emptyContext = (): ContextTexts => ({ specification: '', architecture: '', master: '' });
export const MAX_CONTEXT_BYTES = 256 * 1024;
export function hasDocument(text: string): boolean {
  return !!text.trim() && !text.includes('<!-- PENDIENTE -->') && contextWithinLimit(text);
}
export function contextCount(texts: ContextTexts): number {
  return contextDocuments.filter(d => hasDocument(texts[d.key])).length;
}
export function isContextReady(texts: ContextTexts & { setup?: ProjectSetup }): boolean {
  return contextCount(texts) === 3 && !!texts.setup?.reviewedAt;
}
export function contextTemplate(key: ContextKey, name: string): string {
  const heading = name.trim().replace(/[\r\n]/g, ' ') || 'Proyecto';
  const sections: Record<ContextKey, string[]> = {
    specification: ['Propósito y alcance', 'Características y requisitos', 'Tecnologías y restricciones', 'Criterios de aceptación'],
    architecture: ['Árbol de carpetas y archivos', 'Rutas y puntos de entrada', 'Responsabilidades y dependencias', 'Convenciones'],
    master: ['Estado inicial y evidencias disponibles', 'Ruta de desarrollo y versiones previstas', 'Implementaciones realizadas', 'Pruebas y pendientes'],
  };
  return `# ${heading} — ${contextDocuments.find(d => d.key === key)!.name}\n\n` + sections[key].map(s => `## ${s}\n<!-- PENDIENTE -->\n`).join('\n');
}
export function normalizeTechnologies(value: string): string[] {
  return [...new Set(value.split(',').map(t => t.trim()).filter(Boolean))].slice(0, 30);
}
export async function readContextFile(file: File): Promise<string> {
  if (!/\.(md|markdown|txt)$/i.test(file.name)) throw new Error('Selecciona un archivo Markdown o TXT.');
  if (file.size > 4 * 1024 * 1024) throw new Error('El archivo de entrada supera 4 MiB.');
  const text = await file.text();
  if (!text.trim() || text.includes('\0')) throw new Error('El documento está vacío o no es texto válido.');
  const manual = manualContent(text.replace(/^\uFEFF/, ''));
  if (!contextWithinLimit(manual)) throw new Error('El contenido editable supera 256 KB.');
  if (!manual.trim()) throw new Error('El documento no contiene texto editable.');
  return manual;
}
export function contextWithinLimit(text: string): boolean {
  return new TextEncoder().encode(text).length <= MAX_CONTEXT_BYTES;
}
