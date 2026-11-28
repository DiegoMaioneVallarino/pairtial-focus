export const GENERATED_START = '<!-- PAIRTIAL:GENERATED:BEGIN -->';
export const GENERATED_END = '<!-- PAIRTIAL:GENERATED:END -->';

export function manualContent(text: string): string {
  const start = text.indexOf(GENERATED_START), end = text.indexOf(GENERATED_END);
  if (start < 0 && end < 0) return text;
  if (start < 0 || end < start || text.indexOf(GENERATED_START, start + GENERATED_START.length) >= 0 || text.indexOf(GENERATED_END, end + GENERATED_END.length) >= 0) throw new Error('Sección generada incompleta o duplicada. Revisa el documento.');
  const head = text.slice(0, start).replace(/(?:\r?\n){2}$/, '');
  const tail = text.slice(end + GENERATED_END.length).replace(/^\r?\n/, '');
  return head + (tail.trim() ? '\n\n' + tail : '');
}
export function generatedSection(title: string, body: string): string {
  // Escape reserved delimiters appearing in delivery notes or paths.
  const clean = body.split(GENERATED_START).join( '[PAIRTIAL:GENERATED:BEGIN]').split(GENERATED_END).join( '[PAIRTIAL:GENERATED:END]');
  return `\n\n${GENERATED_START}\n## ${title}\n\n${clean}\n${GENERATED_END}\n`;
}
