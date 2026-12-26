import fs from 'node:fs';
import { journalPlan } from './lib/journalSourceHistory.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || args.some(x => !['--check', '--write'].includes(x))) {
  throw new Error('Usage: node scripts/apply-journal-sources.mjs [--check|--write]');
}
// Build and verify every postimage before touching any file.
const changes = journalPlan().filter(({ before, after }) => !before.equals(after));
if (changes.length && args[0] !== '--write') throw new Error('Unapplied journal sources: ' + changes.map(c => c.file));
for (const { file, before, after } of changes) {
  const target = new URL('../' + file, import.meta.url);
  if (!fs.readFileSync(target).equals(before)) throw new Error('Concurrent edit: ' + file);
  fs.writeFileSync(target, after);
  if (!fs.readFileSync(target).equals(after)) throw new Error('Failed journal write: ' + file);
}
console.log('Journal audit verified. Files updated:', changes.length);
