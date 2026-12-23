import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {applySugiNoteSuccessor,projectSugi,notesBeforeSugi} from '../scripts/lib/sugi1987.mjs';
import {buildInsectPath} from '../src/utils/insectSlug.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/sugi2-cossus1-original-2026-12-23.json');
const f=JSON.parse(raw);
const notes=toObjects(parseCsv(read('../normalized_data/general_notes.csv'))).map(({__recordIndex,...r})=>r);
const insects=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(({__recordIndex,...r})=>r);
test('two original Sugi OCR successors are exact content-only rows and preserve historical sealed replay',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'87eb867b59d76258fc5866daf5893da4c6fc79d67095b7bbecaaeef2d252e327');
 assert.equal(read('../normalized_data/general_notes.csv'),read('../public/general_notes.csv'));
 assert.equal(f.noteChanges.length,2);
 const latest=projectSugi().notes;
 for(const c of f.noteChanges){
  assert.deepEqual({...c.before,content:c.after.content},c.after,c.id);
  assert.deepEqual(notes.find(r=>r.record_id===c.id),c.after);
  assert.deepEqual(applySugiNoteSuccessor(c.before),c.after);
  assert.deepEqual(latest.get(c.id),c.after);
  assert.throws(()=>applySugiNoteSuccessor(c.after));
  for(const [field,value] of Object.entries(c.after)){
   const altered=new Map(latest);altered.set(c.id,{...c.after,[field]:value+'__tampered__'});assert.throws(()=>notesBeforeSugi(altered));
  }
  const reversion=new Map(latest);reversion.set(c.id,c.before);assert.throws(()=>notesBeforeSugi(reversion));
 }
});
test('Cossus insularis exact original authority punctuation correction preserves species identity, route, and technical old meta redirect',()=>{
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 const c=f.insectChange;
 assert.deepEqual({...c.before,scientific_name:c.after.scientific_name},c.after);
 assert.deepEqual(insects.find(r=>r.insect_id===c.id),c.after);
 assert.notDeepEqual(c.before,c.after);
 assert.equal(c.after.author,'(Staudinger)');
 assert.equal(c.after.scientific_name,'Cossus insularis (Staudinger, 1892)');
 assert.equal(slugifyScientificLabel(c.before.scientific_name),c.oldMetaSlug);
 assert.equal(slugifyScientificLabel(c.after.scientific_name),c.newMetaSlug);
 assert.equal(getPreviousInsectMetaSlug(c.id),c.oldMetaSlug);
 assert.deepEqual(getPreviousInsectRouteNames(c.id),[]);
 assert.equal(insects.filter(r=>r.family==='Cossidae'&&slugifyScientificLabel(r.scientific_name)===c.newMetaSlug).length,1);
 const b=convertNormalizedDataToStandardFormat([c.before],[],[]).moths[0],a=convertNormalizedDataToStandardFormat([c.after],[],[]).moths[0];
 for(const locale of ['ja','en'])assert.equal(buildInsectPath(b,locale),buildInsectPath(a,locale));
});
